import "server-only";
import { type Action, actions } from "@/lib/actions";
import type { FinishedAd } from "@/lib/cloudinary/ads";
import type { Position } from "@/lib/studio/limits";
import type { RetryAdsInput } from "@/lib/studio/schemas";
import { db, type Tx } from "@/prisma/db";
import { isSample } from "./images";
import { charge, refund, Refused, saveOnce, type SaveProblem } from "./ledger";

/*
 * The attempts to make an ad. The table is the to do list for the jobs and the record of
 * every credit.
 *
 * A status only moves forward: queued, running, then succeeded or failed. Every move names
 * the status it expects, so when two workers try, one changes a row and the other none.
 */

type NewAds = {
  action: Action;
  chatId: string;
  messageId: string;
  /** The product photo, or the ad that is edited. */
  sourceAssetId: string;
  requestId: string;
  positions: number[];
};

/** Charges for new ads and adds them to the to do list, in the caller's transaction. */
export async function addAds(
  tx: Tx,
  userId: string,
  { action, positions, requestId, ...links }: NewAds,
): Promise<string[]> {
  const { cost } = actions[action];
  const chargedMonth = await charge(tx, userId, positions.length * cost);
  const ads = await tx.orm.public.Generation.createAll(
    positions.map((position) => ({
      ...links,
      userId,
      position,
      action,
      status: "queued" as const,
      cost,
      chargedMonth,
      idempotencyKey: `${requestId}:${position}`,
    })),
  );
  return ads.map(({ id }) => id);
}

/**
 * Makes new ads in the places of failed ones, all from one message, with the same action and
 * from the same picture. The failed ones stay as history. When a place was retried already, here or in another tab, nothing is added.
 */
export async function retryAds(
  userId: string,
  { requestId, adIds }: RetryAdsInput,
): Promise<{ adIds: string[] } | SaveProblem> {
  return saveOnce(
    userId,
    async (tx) => {
      const { Chat, Generation } = tx.orm.public;
      const failed = await Generation.where({ userId, status: "failed" })
        .where((attempt) => attempt.id.in(adIds))
        .include("source")
        .all();
      const [first] = failed;
      const { action, chatId, messageId, source } = first ?? {};
      const sameSet = failed.every((attempt) => attempt.messageId === messageId);
      const complete = sameSet && failed.length === new Set(adIds).size;
      if (!complete || !isAction(action) || !chatId || !messageId || !source) {
        throw new Refused({ problem: "no ad" });
      }
      // Locked, so the chat can't be deleted halfway. It doesn't move up the sidebar.
      const chat = await Chat.where({ id: chatId, userId, deletedAt: null })
        .forNoKeyUpdate()
        .first();
      if (!chat) throw new Refused({ problem: "no ad" });
      if (isSample(source.publicId)) throw new Refused({ problem: "no photo" });

      const positions = failed.flatMap(({ position }) => position ?? []);
      return {
        adIds: await addAds(tx, userId, {
          action,
          chatId,
          messageId,
          sourceAssetId: source.id,
          requestId,
          positions,
        }),
      };
    },
    async () => ({ adIds: [] }),
  );
}

/** Fills and upscales are other forms of an ad, and these jobs don't make them. */
function isAction(action: string | undefined): action is Action {
  return action !== undefined && action in actions;
}

/** queued → running. Null if another worker has it, or it isn't waiting any more. */
export async function claimAd(userId: string, id: string) {
  const { Generation } = db.orm.public;
  const ad = await Generation.where({ id, userId, status: "queued" })
    .include("message")
    .include("source")
    .first();
  // An attempt's action, words and picture never change, so only the status can be old here.
  if (!ad || !isAction(ad.action)) return null;
  const startedAt = new Date();
  const claimed = await Generation.where({ id, userId, status: "queued" }).updateAndCount({
    status: "running",
    model: actions[ad.action].label,
    startedAt,
  });
  if (!claimed) return null;
  if (!ad.message || !ad.source) throw new Error(`Ad ${id} has no message or picture`);
  return {
    startedAt,
    action: ad.action,
    position: ad.position as Position,
    words: ad.message.prompt,
    source: { publicId: ad.source.publicId, cloudinaryId: ad.source.cloudinaryId },
  };
}

/** Remembers Cloudinary's name for the task, to look it up with their support. */
export async function noteTask(userId: string, id: string, providerTaskId: string) {
  await db.orm.public.Generation.where({ id, userId, status: "running" }).updateAndCount({
    providerTaskId,
  });
}

/** running → succeeded, together with its picture. False if it was finished already. */
export async function completeAd(
  userId: string,
  id: string,
  picture: FinishedAd,
): Promise<boolean> {
  return db.transaction(async (tx) => {
    const { Asset, Generation } = tx.orm.public;
    const [ad] = await Generation.where({ id, userId, status: "running" }).updateAll({
      status: "succeeded",
      finishedAt: new Date(),
    });
    if (!ad?.chatId || !ad.sourceAssetId) return false;
    const source = await Asset.where({ id: ad.sourceAssetId, userId }).first();
    await Asset.create({
      ...picture,
      userId,
      chatId: ad.chatId,
      kind: "generated",
      parentId: ad.sourceAssetId,
      // A new version keeps the headline. A photo has none.
      headline: source?.headline ?? null,
      generationId: id,
    });
    return true;
  });
}

/** running → failed, together with its refund. False if it was finished already. */
export async function failAd(
  userId: string,
  id: string,
  failureReason: "refused" | "timeout" | "service_error",
): Promise<boolean> {
  return db.transaction(async (tx) => {
    const [ad] = await tx.orm.public.Generation.where({
      id,
      userId,
      status: "running",
    }).updateAll({ status: "failed", failureReason, finishedAt: new Date() });
    if (!ad) return false;
    await refund(tx, userId, ad.chargedMonth, ad.cost);
    return true;
  });
}

/** When a job should have started, and when it should have finished, with time to spare. */
const START_LATE_MS = 30_000;
const FINISH_LATE_MS = 105_000;

/** A message's ads that no worker is making any more, because the server stopped. */
export async function abandonedAds(userId: string, messageId: string) {
  const unfinished = await db.orm.public.Generation.where({ userId, messageId })
    .where((attempt) => attempt.status.in(["queued", "running"]))
    .include("source")
    .all();
  const now = Date.now();
  // The samples have unfinished ads on purpose.
  const real = unfinished.filter(({ source }) => source && !isSample(source.publicId));
  return {
    waiting: real
      .filter((ad) => ad.status === "queued" && +ad.createdAt < now - START_LATE_MS)
      .map(({ id }) => id),
    running: real
      .filter((ad) => ad.status === "running" && +(ad.startedAt ?? 0) < now - FINISH_LATE_MS)
      .map(({ id }) => id),
  };
}

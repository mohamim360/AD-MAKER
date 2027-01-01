import "server-only";
import type { Caller } from "@/lib/auth";
import { type Action, actions, type JobAction, jobs } from "@/lib/actions";
import type { FinishedAd } from "@/lib/cloudinary/ads";
import type { RetryAdsInput } from "@/lib/studio/schemas";
import { db, type Tx } from "@/prisma/db";
import { isSample } from "./images";
import { charge, monthOf, refund, Refused, saveOnce, type SaveProblem } from "./ledger";
import { visibleChats } from "./visible";

/*
 * The attempts to make an ad. The table is the to do list for the jobs and the record of
 * every credit.
 *
 * A status only moves forward: queued, running, then succeeded or failed. Every move names
 * the status it expects, so when two workers try, one changes a row and the other none.
 *
 * Jobs have no session, so their functions take the `workspaceId` that the save used. That
 * space pays and is refunded. An attempt's `userId` is only who asked for it.
 */

type NewAds = {
  action: JobAction;
  chatId: string;
  messageId: string;
  /** The product photo, or the ad that is edited or filled. */
  sourceAssetId: string;
  requestId: string;
  /** The places in the message's set. A fill has none, because it is part of an ad. */
  positions: (number | null)[];
};

/**
 * Adds new ads to the to do list and charges for them, in the caller's transaction. A repeat
 * stops at the ads, so it is known as one even when no credits are left.
 */
export async function addAds(
  tx: Tx,
  caller: Caller,
  { action, positions, requestId, ...links }: NewAds,
): Promise<string[]> {
  const { userId, workspaceId } = caller;
  const { cost } = jobs[action];
  const chargedMonth = monthOf(new Date());
  const ads = await tx.orm.public.Generation.createAll(
    positions.map((position) => ({
      ...links,
      userId,
      workspaceId,
      position,
      action,
      status: "queued" as const,
      cost,
      chargedMonth,
      idempotencyKey: position === null ? requestId : `${requestId}:${position}`,
    })),
  );
  await charge(tx, caller, chargedMonth, positions.length * cost);
  return ads.map(({ id }) => id);
}

/**
 * Makes new ads in the places of failed ones, all from one message, with the same action and
 * from the same picture. The failed ones stay as history. When a place was retried already,
 * here or in another tab, nothing is added.
 */
export async function retryAds(
  caller: Caller,
  { requestId, adIds }: RetryAdsInput,
): Promise<{ adIds: string[] } | SaveProblem> {
  const { workspaceId } = caller;
  return saveOnce(
    caller.userId,
    async (tx) => {
      const { Generation } = tx.orm.public;
      const failed = await Generation.where({ workspaceId, status: "failed" })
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
      const chat = await visibleChats(tx.orm, caller)
        .where({ id: chatId })
        .forNoKeyUpdate()
        .first();
      if (!chat) throw new Refused({ problem: "no ad" });
      if (isSample(source.publicId)) throw new Refused({ problem: "no photo" });

      const positions = failed.flatMap(({ position }) => position ?? []);
      return {
        adIds: await addAds(tx, caller, {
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

/** Makes a new ad. A failed fill isn't one, so it is asked for again with `fillSides`. */
function isAction(action: string | undefined): action is Action {
  return action !== undefined && action in actions;
}

function isJob(action: string): action is JobAction {
  return action in jobs;
}

/** queued → running. Null if another worker has it, or it isn't waiting any more. */
export async function claimAd(workspaceId: string, id: string) {
  const { Generation } = db.orm.public;
  const ad = await Generation.where({ id, workspaceId, status: "queued" })
    .include("message")
    .include("source")
    .first();
  // An attempt's action, words and picture never change, so only the status can be old here.
  if (!ad || !isJob(ad.action)) return null;
  const startedAt = new Date();
  const claimed = await Generation.where({
    id,
    workspaceId,
    status: "queued",
  }).updateAndCount({ status: "running", model: jobs[ad.action].label, startedAt });
  if (!claimed) return null;
  if (!ad.message || !ad.source) throw new Error(`Ad ${id} has no message or picture`);
  return {
    startedAt,
    action: ad.action,
    position: ad.position,
    words: ad.message.prompt,
    source: { publicId: ad.source.publicId, cloudinaryId: ad.source.cloudinaryId },
  };
}

/** Remembers Cloudinary's name for the task, to look it up with their support. */
export async function noteTask(workspaceId: string, id: string, providerTaskId: string) {
  await db.orm.public.Generation.where({
    id,
    workspaceId,
    status: "running",
  }).updateAndCount({ providerTaskId });
}

/** running → succeeded, together with its picture. False if it was finished already. */
export async function completeAd(
  workspaceId: string,
  id: string,
  picture: FinishedAd,
): Promise<boolean> {
  return db.transaction(async (tx) => {
    const { Asset, Generation } = tx.orm.public;
    const [ad] = await Generation.where({ id, workspaceId, status: "running" }).updateAll({
      status: "succeeded",
      finishedAt: new Date(),
    });
    if (!ad?.chatId || !ad.sourceAssetId) return false;
    const source = await Asset.where({ id: ad.sourceAssetId, workspaceId }).first();
    const isVersion = ad.position !== null;
    await Asset.create({
      ...picture,
      userId: ad.userId,
      workspaceId,
      chatId: ad.chatId,
      kind: "generated",
      parentId: ad.sourceAssetId,
      // A new version keeps the headline. A photo has none, and a fill shows the one of its ad.
      headline: isVersion ? (source?.headline ?? null) : null,
      headlineTone: isVersion ? (source?.headlineTone ?? null) : null,
      generationId: id,
    });
    return true;
  });
}

/** running → failed, together with its refund. False if it was finished already. */
export async function failAd(
  workspaceId: string,
  id: string,
  failureReason: "refused" | "timeout" | "service_error",
): Promise<boolean> {
  return db.transaction(async (tx) => {
    const [ad] = await tx.orm.public.Generation.where({
      id,
      workspaceId,
      status: "running",
    }).updateAll({ status: "failed", failureReason, finishedAt: new Date() });
    if (!ad) return false;
    await refund(tx, workspaceId, ad.chargedMonth, ad.cost);
    return true;
  });
}

/**
 * Ends the ads that are still waiting, in a space or in one of its chats, and gives their
 * credits back. Each credit goes to the month that paid, always in the same order, so two
 * deletes in one team can't wait for each other.
 */
export async function stopWaiting(tx: Tx, workspaceId: string, chatId?: string) {
  const waiting = tx.orm.public.Generation.where({ workspaceId, status: "queued" });
  const stopped = await (chatId ? waiting.where({ chatId }) : waiting).updateAll({
    status: "failed",
    failureReason: "chat_deleted",
    finishedAt: new Date(),
  });
  const refunds = new Map<string, number>();
  for (const { chargedMonth, cost } of stopped) {
    refunds.set(chargedMonth, (refunds.get(chargedMonth) ?? 0) + cost);
  }
  for (const [month, cost] of [...refunds].sort(([a], [b]) => a.localeCompare(b))) {
    await refund(tx, workspaceId, month, cost);
  }
}

/** When a job should have started, and when it should have finished, with time to spare. */
const START_LATE_MS = 30_000;
const FINISH_LATE_MS = 105_000;

/** A message's ads that no worker is making any more, because the server stopped. */
export async function abandonedAds(workspaceId: string, messageId: string) {
  const unfinished = await db.orm.public.Generation.where({ workspaceId, messageId })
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

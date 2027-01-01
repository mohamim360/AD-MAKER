import "server-only";
import { connection } from "next/server";
import { cache } from "react";
import type { Caller } from "@/lib/auth";
import type { Picture } from "@/lib/cloudinary/ad-urls";
import type { ConfirmedPhoto } from "@/lib/cloudinary/photos";
import { fileNameOf } from "@/lib/studio/file-name";
import type { Headline } from "@/lib/studio/headline";
import { isTool } from "@/lib/studio/limits";
import type {
  EditAdInput,
  FillSidesInput,
  GenerateAdsInput,
  SelectAdInput,
  StartChatInput,
} from "@/lib/studio/schemas";
import { db, type Tx } from "@/prisma/db";
import { addAds } from "./generations";
import { adImages, isSample, photoUrl, sourceUrl } from "./images";
import { monthOf, nextMonth, refund, Refused, saveOnce, type SaveProblem } from "./ledger";
import type { Account, Ad, AdFormat, Chat, ChatSummary, Message } from "./types";
import { shownSince, visibleChats } from "./visible";

/*
 * Every read and write the studio makes. The tables and their rules are in
 * `docs/data-model.md`.
 *
 * - The caller comes first. Chats belong to their `workspaceId`, which also pays, and data
 *   from anywhere else looks the same as missing data. Their `userId` is who did it.
 * - So do chats that are older than the plan shows. See `visible.ts`.
 * - A message is one row and two bubbles: the user's words, and a reply that is
 *   worked out from the ads and never saved.
 * - An ad's id is its attempt's id, because it needs one before its picture exists.
 *
 * The reads wait for `connection()`, because Next.js may otherwise render them
 * ahead of the visit.
 */

/** The chats the open space shows. Every read of chats starts here. */
const chatsOf = (caller: Caller) => visibleChats(db.orm, caller);

/** The open space's messages, with everything their two bubbles show. */
function messagesOf({ workspaceId }: Caller) {
  return db.orm.public.Message.where({ workspaceId })
    .include("chat")
    .include("photo")
    .include("generations", (attempts) =>
      attempts
        .orderBy((attempt) => attempt.createdAt.asc())
        .include("source")
        .include("result"),
    );
}

type MessageRow = NonNullable<Awaited<ReturnType<ReturnType<typeof messagesOf>["first"]>>>;
type Attempt = MessageRow["generations"][number];

/** One ad per place: its newest attempt. Fills have no place, because they are part of an ad. */
function placesOf(attempts: Attempt[]) {
  const places = new Map<number, Attempt>();
  for (const attempt of attempts) {
    if (attempt.position !== null) places.set(attempt.position, attempt);
  }
  return [...places].sort(([a], [b]) => a - b).map(([, attempt]) => attempt);
}

function headlineOf({ headline, headlineTone }: NonNullable<Attempt["result"]>): Headline | null {
  return headline && headlineTone ? { text: headline, tone: headlineTone } : null;
}

function toAd(attempt: Attempt, row: MessageRow): Ad {
  const { id, status, action, position, failureReason, source, result } = attempt;
  // The newest one, because a failed fill can be asked for again.
  const fill = row.generations.findLast(
    (other) => other.action === "fill" && other.sourceAssetId === result?.id,
  );
  const headline = result && headlineOf(result);
  const nameOf = (format: AdFormat) =>
    fileNameOf({
      headline: headline?.text ?? null,
      chatTitle: row.chat.title,
      place: action === "generate" ? position : null,
      format,
    });
  return {
    id,
    // Null for a new ad, because no attempt made the product photo.
    parentId: source?.generationId ?? null,
    status,
    refused: failureReason === "refused",
    images: result && adImages(result, { fill: fill?.result ?? null, headline, nameOf }),
    headline,
    fill: fill?.status ?? null,
  };
}

function replyText(isEdit: boolean, ads: Ad[]) {
  const done = ads.filter((ad) => ad.status === "succeeded").length;
  const failed = ads.filter((ad) => ad.status === "failed").length;
  if (done + failed < ads.length) {
    return isEdit ? "Working on your edit." : `Making ${ads.length} ads.`;
  }
  if (isEdit) return done ? "Here’s your edit." : "That edit didn’t work.";
  if (!done) return "None of these worked. Try again.";
  const made = done === 1 ? "Here’s 1 ad concept." : `Here are ${done} ad concepts.`;
  return failed ? `${made} ${failed} didn’t work.` : made;
}

/** The studio's answer, or null when the message started no ads. */
function toReply(row: MessageRow): Message | null {
  const attempts = placesOf(row.generations);
  if (!attempts.length) return null;
  const ads = attempts.map((attempt) => toAd(attempt, row));
  return {
    id: row.id,
    author: "assistant",
    senderId: null,
    text: replyText(attempts[0].action !== "generate", ads),
    photoUrl: null,
    edit: null,
    createdAt: row.createdAt.toISOString(),
    ads,
  };
}

/** What the user asked to change, and a picture of the version they started from. */
function toEdit([first]: Attempt[]): Message["edit"] {
  if (!first?.source || !isTool(first.action)) return null;
  return { tool: first.action, sourceUrl: sourceUrl(first.source) };
}

function toBubbles(row: MessageRow): Message[] {
  const prompt: Message = {
    id: `${row.id}-prompt`,
    author: "user",
    senderId: row.userId,
    text: row.prompt,
    photoUrl: row.photo && photoUrl(row.photo.publicId),
    edit: toEdit(row.generations),
    createdAt: row.createdAt.toISOString(),
    ads: [],
  };
  const reply = toReply(row);
  return reply ? [prompt, reply] : [prompt];
}

/** Asked once per page, because the header and the page both need it. */
const usedThisMonth = cache(async (workspaceId: string) => {
  const month = monthOf(new Date());
  return (await db.orm.public.Usage.where({ workspaceId, month }).first())?.used ?? 0;
});

/** The open space's plan, and what is left of its month. */
export async function getAccount(caller: Caller): Promise<Account> {
  await connection();
  const { userId, workspaceId, isAdmin, allowed } = caller;
  const { plan, generations: limit, variations: maxVariations } = allowed;
  // After a cheaper plan starts, more can be used than it allows.
  const left = plan ? Math.max(0, limit - (await usedThisMonth(workspaceId))) : 0;
  return {
    plan,
    limit,
    left,
    renewsOn: nextMonth(new Date()),
    maxVariations,
    canBuy: isAdmin || workspaceId === userId,
  };
}

/** Newest first. */
export async function listChats(caller: Caller): Promise<ChatSummary[]> {
  await connection();
  const chats = await chatsOf(caller)
    .orderBy((chat) => chat.lastMessageAt.desc())
    .include("assets", (assets) =>
      assets
        .where({ kind: "upload" })
        .orderBy((asset) => asset.createdAt.desc())
        .limit(1),
    )
    .all();
  return chats.map(({ id, title, userId, lastMessageAt, assets: [photo] }) => ({
    id,
    title,
    thumbnailUrl: photo ? photoUrl(photo.publicId) : null,
    updatedAt: lastMessageAt.toISOString(),
    canDelete: caller.isAdmin || userId === caller.userId,
  }));
}

/** How many chats are older than the open space's plan shows. */
export async function countHiddenChats(caller: Caller): Promise<number> {
  await connection();
  const since = shownSince(caller);
  if (!since) return 0;
  const { workspaceId } = caller;
  const { hidden } = await db.orm.public.Chat.where({ workspaceId, deletedAt: null })
    .where((chat) => chat.lastMessageAt.lt(since))
    .aggregate((aggregate) => ({ hidden: aggregate.count() }));
  return hidden;
}

export async function getChat(caller: Caller, chatId: string): Promise<Chat | null> {
  await connection();
  const chat = await chatsOf(caller).where({ id: chatId }).include("selectedAsset").first();
  if (!chat) return null;
  const messages = await messagesOf(caller)
    .where({ chatId })
    .orderBy((message) => message.createdAt.asc())
    .all();
  return {
    id: chat.id,
    workspaceId: chat.workspaceId,
    title: chat.title,
    variations: chat.variations,
    selectedAdId: chat.selectedAsset?.generationId ?? null,
    messages: messages.flatMap(toBubbles),
    attempts: messages.reduce((sum, { generations }) => sum + generations.length, 0),
  };
}

/** `Chat.attempts` alone, to see if anything is new. Null when the chat is gone. */
export async function countAttempts(caller: Caller, chatId: string): Promise<number | null> {
  await connection();
  const chat = await chatsOf(caller)
    .where({ id: chatId })
    .select("id")
    .include("generations", (attempts) => attempts.count())
    .first();
  return chat && chat.generations;
}

/** The studio's reply to one message, which is the bubble that changes while ads are made. */
export async function getMessage(
  caller: Caller,
  messageId: string,
): Promise<Message | null> {
  await connection();
  const row = await messagesOf(caller).where({ id: messageId }).first();
  const since = shownSince(caller);
  if (!row || row.chat.deletedAt || (since && row.chat.lastMessageAt < since)) return null;
  return toReply(row);
}

/** `adIds` are the new ads to make. A repeat of an earlier request has none. */
type Saved = { chatId: string; adIds: string[] };

const TITLE_MAX = 40;

/** The start of the prompt, cut between two words where possible. */
function titleOf(prompt: string) {
  const letters = [...prompt.replace(/\s+/g, " ")];
  if (letters.length <= TITLE_MAX) return letters.join("");
  const start = letters.slice(0, TITLE_MAX).join("");
  const space = start.lastIndexOf(" ");
  return `${space > TITLE_MAX / 2 ? start.slice(0, space) : start}…`;
}

/** What a repeated send made the first time. */
async function earlierSend(
  { userId, workspaceId }: Caller,
  requestId: string,
): Promise<Saved | SaveProblem> {
  // The photo is saved before the message, so a repeat can fail on either of them.
  const message = await db.orm.public.Message.where({ userId, workspaceId, requestId }).first();
  return message ? { chatId: message.chatId, adIds: [] } : { problem: "photo used" };
}

/** The photo that new ads start from: the one just sent, or the chat's newest. */
async function sourceOf(
  tx: Tx,
  { userId, workspaceId }: Caller,
  chatId: string,
  photo: ConfirmedPhoto | null,
) {
  const { Asset } = tx.orm.public;
  if (photo) return Asset.create({ ...photo, userId, workspaceId, chatId, kind: "upload" });
  const newest = await Asset.where({ workspaceId, chatId, kind: "upload" })
    .orderBy((asset) => asset.createdAt.desc())
    .first();
  // A sample's picture isn't in Cloudinary, so nothing can be made from it.
  if (!newest || isSample(newest.publicId)) throw new Refused({ problem: "no photo" });
  return newest;
}

type Send = { chatId: string; prompt: string; requestId: string; variations: number };

/** Saves a photo, the message it came with, and the ads to make. */
async function addToChat(
  tx: Tx,
  caller: Caller,
  { chatId, prompt, requestId, variations }: Send,
  photo: ConfirmedPhoto | null,
): Promise<Saved> {
  const source = await sourceOf(tx, caller, chatId, photo);
  const message = await tx.orm.public.Message.create({
    userId: caller.userId,
    workspaceId: caller.workspaceId,
    chatId,
    prompt,
    requestId,
    photoAssetId: photo && source.id,
  });
  // A chat made with more variations still works when the plan allows fewer.
  const count = Math.min(variations, caller.allowed.variations);
  const adIds = await addAds(tx, caller, {
    action: "generate",
    chatId,
    messageId: message.id,
    sourceAssetId: source.id,
    requestId,
    positions: Array.from({ length: count }, (_, index) => index + 1),
  });
  return { chatId, adIds };
}

/** A new chat with its first message. The photo must come from `confirmPhoto`. */
export async function startChat(
  caller: Caller,
  { requestId, prompt, variations }: Omit<StartChatInput, "photoId" | "workspaceId">,
  photo: ConfirmedPhoto,
): Promise<Saved | SaveProblem> {
  return saveOnce(
    caller.userId,
    async (tx) => {
      const { id: chatId } = await tx.orm.public.Chat.create({
        userId: caller.userId,
        workspaceId: caller.workspaceId,
        title: titleOf(prompt),
        variations,
      });
      return addToChat(tx, caller, { chatId, prompt, requestId, variations }, photo);
    },
    () => earlierSend(caller, requestId),
  );
}

/**
 * Moves a chat to the top of the list and locks it. No ad is open afterwards, so the studio
 * shows the newest ones, which are about to be made.
 */
async function touchChat(tx: Tx, caller: Caller, chatId: string) {
  const [chat] = await visibleChats(tx.orm, caller)
    .where({ id: chatId })
    .updateAll({ lastMessageAt: new Date(), selectedAssetId: null });
  if (!chat) throw new Refused({ problem: "no chat" });
  return chat;
}

/** One more message in a chat, with a new photo or without. */
export async function addMessage(
  caller: Caller,
  { chatId, prompt, requestId }: Omit<GenerateAdsInput, "photoId">,
  photo: ConfirmedPhoto | null,
): Promise<Saved | SaveProblem> {
  return saveOnce(
    caller.userId,
    async (tx) => {
      const { variations } = await touchChat(tx, caller, chatId);
      return addToChat(tx, caller, { chatId, prompt, requestId, variations }, photo);
    },
    () => earlierSend(caller, requestId),
  );
}

/** A finished ad of one chat. Fills and upscales are other forms of an ad, so they don't count. */
async function finishedAd(
  orm: Tx["orm"],
  { workspaceId }: Caller,
  chatId: string,
  adId: string,
) {
  const asset = await orm.public.Asset.where({ workspaceId, chatId, generationId: adId })
    .include("generation")
    .first();
  return asset?.generation?.position == null ? null : asset;
}

/** Asks for a new version of a finished ad. The ad itself never changes. */
export async function editAd(
  caller: Caller,
  { chatId, adId, tool, prompt, requestId }: EditAdInput,
): Promise<Saved | SaveProblem> {
  return saveOnce(
    caller.userId,
    async (tx) => {
      await touchChat(tx, caller, chatId);
      const source = await finishedAd(tx.orm, caller, chatId, adId);
      if (!source) throw new Refused({ problem: "no ad" });
      if (isSample(source.publicId)) throw new Refused({ problem: "sample ad" });
      const message = await tx.orm.public.Message.create({
        userId: caller.userId,
        workspaceId: caller.workspaceId,
        chatId,
        prompt,
        requestId,
      });
      const adIds = await addAds(tx, caller, {
        action: tool,
        chatId,
        messageId: message.id,
        sourceAssetId: source.id,
        requestId,
        positions: [1],
      });
      return { chatId, adIds };
    },
    () => earlierSend(caller, requestId),
  );
}

/**
 * Asks for the 16:9 of a finished ad. It belongs to the ad, so there is no new message and
 * the chat stays where it is in the sidebar. When the ad has one already, or a teammate just
 * asked for it, the database refuses the second row, and its charge with it.
 */
export async function fillSides(
  caller: Caller,
  { chatId, adId, requestId }: FillSidesInput,
): Promise<Saved | SaveProblem> {
  return saveOnce(
    caller.userId,
    async (tx) => {
      // Locked, so the chat can't be deleted halfway.
      const chat = await visibleChats(tx.orm, caller)
        .where({ id: chatId })
        .forNoKeyUpdate()
        .first();
      if (!chat) throw new Refused({ problem: "no chat" });
      const source = await finishedAd(tx.orm, caller, chatId, adId);
      if (!source?.generation?.messageId) throw new Refused({ problem: "no ad" });
      if (isSample(source.publicId)) throw new Refused({ problem: "sample ad" });
      const adIds = await addAds(tx, caller, {
        action: "fill",
        chatId,
        messageId: source.generation.messageId,
        sourceAssetId: source.id,
        requestId,
        positions: [null],
      });
      return { chatId, adIds };
    },
    async () => ({ chatId, adIds: [] }),
  );
}

/** The picture a headline is drawn on. */
export async function pictureOf(
  caller: Caller,
  { chatId, adId }: SelectAdInput,
): Promise<{ picture: Picture } | SaveProblem> {
  const chat = await chatsOf(caller).where({ id: chatId }).select("id").first();
  const asset = chat && (await finishedAd(db.orm, caller, chatId, adId));
  if (!asset) return { problem: "no ad" };
  if (isSample(asset.publicId)) return { problem: "sample ad" };
  const { publicId, width, height } = asset;
  return { picture: { publicId, width, height } };
}

/**
 * Changes the words on a finished ad, or takes them away with null. The picture stays as it
 * is, because they are drawn on top. False if the ad is missing.
 */
export async function setHeadline(
  caller: Caller,
  { chatId, adId }: SelectAdInput,
  headline: Headline | null,
): Promise<boolean> {
  const { workspaceId } = caller;
  const asset = await finishedAd(db.orm, caller, chatId, adId);
  if (!asset || isSample(asset.publicId)) return false;
  const changed = await db.orm.public.Asset.where({ id: asset.id, workspaceId }).updateAndCount({
    headline: headline?.text ?? null,
    headlineTone: headline?.tone ?? null,
  });
  return changed === 1;
}

/** Remembers which finished ad is open. False if it is missing or not finished. */
export async function selectAd(caller: Caller, input: SelectAdInput): Promise<boolean> {
  const { chatId, adId } = input;
  const asset = await finishedAd(db.orm, caller, chatId, adId);
  if (!asset) return false;
  const opened = await chatsOf(caller)
    .where({ id: chatId })
    .updateAndCount({ selectedAssetId: asset.id });
  return opened === 1;
}

/**
 * Hides a chat and gives back the credits of its waiting ads. Only the person who started it
 * and the team's admins may. False if it is missing or not theirs to delete. Running ads
 * finish first. The files and rows are for the cleanup job.
 */
export async function deleteChat(
  { userId, workspaceId, isAdmin }: Caller,
  chatId: string,
): Promise<boolean> {
  return db.transaction(async (tx) => {
    const { Chat, Generation } = tx.orm.public;
    const now = new Date();
    const chat = Chat.where({ id: chatId, workspaceId, deletedAt: null });
    const marked = await (isAdmin ? chat : chat.where({ userId })).updateAndCount({
      deletedAt: now,
    });
    if (!marked) return false;

    const stopped = await Generation.where({
      chatId,
      workspaceId,
      status: "queued",
    }).updateAll({ status: "failed", failureReason: "chat_deleted", finishedAt: now });
    // Each credit goes back to the month that paid. Always in the same order, so two deletes
    // in one team can't wait for each other.
    const refunds = new Map<string, number>();
    for (const { chargedMonth, cost } of stopped) {
      refunds.set(chargedMonth, (refunds.get(chargedMonth) ?? 0) + cost);
    }
    for (const [month, cost] of [...refunds].sort(([a], [b]) => a.localeCompare(b))) {
      await refund(tx, workspaceId, month, cost);
    }
    return true;
  });
}

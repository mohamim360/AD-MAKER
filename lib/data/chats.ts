import "server-only";
import { connection } from "next/server";
import type { SelectAdInput } from "@/lib/studio/schemas";
import { db } from "@/prisma/db";
import { adImages, photoUrl } from "./images";
import type { Account, Ad, Chat, ChatSummary, Message } from "./types";

/*
 * Every read and write the studio makes. The tables and their rules are in
 * `docs/data-model.md`.
 *
 * - `userId` comes first, and someone else's data looks the same as missing data.
 * - A message is one row and two bubbles: the user's words, and a reply that is
 *   worked out from the ads and never saved.
 * - An ad's id is its attempt's id, because it needs one before its picture exists.
 *
 * The reads wait for `connection()`, because Next.js may otherwise render them
 * ahead of the visit.
 */

/** The Pro numbers, for everyone, until the billing plan reads them from the user's plan. */
const UNTIL_BILLING = { credits: 200, maxVariations: 4 };

/** The first day of a month in UTC, the way `Usage.month` is saved. */
function monthOf(date: Date) {
  return `${date.toISOString().slice(0, 7)}-01`;
}

/** A user's chats that are not deleted. Every query about chats starts here. */
function chatsOf(userId: string) {
  return db.orm.public.Chat.where({ userId, deletedAt: null });
}

/** A user's messages, with everything their two bubbles show. */
function messagesOf(userId: string) {
  return db.orm.public.Message.where({ userId })
    .include("photo")
    .include("generations", (attempts) =>
      attempts.orderBy((attempt) => attempt.createdAt.asc()).include("result"),
    );
}

type MessageRow = NonNullable<Awaited<ReturnType<ReturnType<typeof messagesOf>["first"]>>>;
type Attempt = MessageRow["generations"][number];

/** One ad per place: its newest attempt. Fills and upscales have no place, so they are left out. */
function placesOf(attempts: Attempt[]) {
  const places = new Map<number, Attempt>();
  for (const attempt of attempts) {
    if (attempt.position !== null) places.set(attempt.position, attempt);
  }
  return [...places].sort(([a], [b]) => a - b).map(([, attempt]) => attempt);
}

function toAd({ id, status, result }: Attempt): Ad {
  return { id, status, images: result && adImages(result.publicId) };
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
  const ads = attempts.map(toAd);
  return {
    id: row.id,
    author: "assistant",
    text: replyText(attempts[0].action !== "generate", ads),
    photoUrl: null,
    createdAt: row.createdAt.toISOString(),
    ads,
  };
}

function toBubbles(row: MessageRow): Message[] {
  const prompt: Message = {
    id: `${row.id}-prompt`,
    author: "user",
    text: row.prompt,
    photoUrl: row.photo && photoUrl(row.photo.publicId),
    createdAt: row.createdAt.toISOString(),
    ads: [],
  };
  const reply = toReply(row);
  return reply ? [prompt, reply] : [prompt];
}

export async function getAccount(userId: string): Promise<Account> {
  await connection();
  const usage = await db.orm.public.Usage.where({
    userId,
    month: monthOf(new Date()),
  }).first();
  return {
    credits: Math.max(0, UNTIL_BILLING.credits - (usage?.used ?? 0)),
    maxVariations: UNTIL_BILLING.maxVariations,
  };
}

/** Newest first. */
export async function listChats(userId: string): Promise<ChatSummary[]> {
  await connection();
  const chats = await chatsOf(userId)
    .orderBy((chat) => chat.lastMessageAt.desc())
    .include("assets", (assets) =>
      assets
        .where({ kind: "upload" })
        .orderBy((asset) => asset.createdAt.desc())
        .limit(1),
    )
    .all();
  return chats.map(({ id, title, lastMessageAt, assets: [photo] }) => ({
    id,
    title,
    thumbnailUrl: photo ? photoUrl(photo.publicId) : null,
    updatedAt: lastMessageAt.toISOString(),
  }));
}

export async function getChat(userId: string, chatId: string): Promise<Chat | null> {
  await connection();
  const chat = await chatsOf(userId).where({ id: chatId }).include("selectedAsset").first();
  if (!chat) return null;
  const messages = await messagesOf(userId)
    .where({ chatId })
    .orderBy((message) => message.createdAt.asc())
    .all();
  return {
    id: chat.id,
    title: chat.title,
    variations: chat.variations,
    selectedAdId: chat.selectedAsset?.generationId ?? null,
    messages: messages.flatMap(toBubbles),
  };
}

/** The studio's reply to one message, which is the bubble that changes while ads are made. */
export async function getMessage(
  userId: string,
  messageId: string,
): Promise<Message | null> {
  await connection();
  const row = await messagesOf(userId)
    .where({ id: messageId })
    .where((message) => message.chat.some((chat) => chat.deletedAt.isNull()))
    .first();
  return row && toReply(row);
}

/** Remembers which finished ad is open. False if it is missing or not finished. */
export async function selectAd(userId: string, input: SelectAdInput): Promise<boolean> {
  const { chatId, adId } = input;
  const asset = await db.orm.public.Asset.where({ userId, chatId, generationId: adId })
    .include("generation")
    .first();
  // Fills and upscales have no place. They are other forms of an ad, and never open on their own.
  if (!asset || asset.generation?.position == null) return false;
  const opened = await chatsOf(userId)
    .where({ id: chatId })
    .updateAndCount({ selectedAssetId: asset.id });
  return opened === 1;
}

/**
 * Hides a chat and gives back the credits of its waiting ads. False if it is missing.
 * Running ads finish first. The files and rows are for the cleanup job.
 */
export async function deleteChat(userId: string, chatId: string): Promise<boolean> {
  return db.transaction(async (tx) => {
    const { Chat, Generation, Usage } = tx.orm.public;
    const now = new Date();
    const marked = await Chat.where({ id: chatId, userId, deletedAt: null }).updateAndCount({
      deletedAt: now,
    });
    if (!marked) return false;

    const stopped = await Generation.where({ chatId, userId, status: "queued" }).updateAll({
      status: "failed",
      failureReason: "chat_deleted",
      finishedAt: now,
    });
    const refunds = new Map<string, number>();
    for (const { chargedMonth, cost } of stopped) {
      refunds.set(chargedMonth, (refunds.get(chargedMonth) ?? 0) + cost);
    }
    for (const [month, refund] of refunds) {
      await Usage.where({ userId, month }).updateAndCount((usage, { fns }) => ({
        used: fns.add(usage.used, -refund),
      }));
    }
    return true;
  });
}

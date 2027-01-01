import "server-only";
import { adPublicId } from "@/lib/cloudinary/ads";
import { db } from "@/prisma/db";
import { stopWaiting } from "./generations";
import { isSample } from "./images";

/*
 * Deleting for good. A delete first marks a chat or a person, which hides it and stops
 * everything new, and the rest can then run again until it is finished. The order is in
 * `docs/data-model.md`: files go before rows, because the rows are the only list of the files.
 *
 * Nothing here has a session. The spaces come from the caller's session or from Clerk's own
 * list of their teams, and never from the browser.
 */

/** The marked chats of a space. */
const marked = (workspaceId: string) =>
  db.orm.public.Chat.where({ workspaceId }).where((chat) => chat.deletedAt.isNotNull());

/** A running ad is finished long before this, so an older one belongs to a stopped server. */
const LATE_MS = 105_000;

/** Ads in marked chats that a stopped server left running. */
export async function leftRunning(workspaceId: string): Promise<string[]> {
  const ads = await db.orm.public.Generation.where({ workspaceId, status: "running" })
    .where((ad) => ad.startedAt.lt(new Date(Date.now() - LATE_MS)))
    .where((ad) => ad.chat.some((chat) => chat.deletedAt.isNotNull()))
    .select("id")
    .all();
  return ads.map(({ id }) => id);
}

export type Leftovers = {
  chatIds: string[];
  /** Photos and finished ads. */
  pictures: string[];
  /** Where ads that failed may still have a picture that came too late. */
  late: string[];
};

/** The next marked chats to remove, without those that still have an ad in the making. */
export async function nextLeftovers(workspaceId: string, limit: number): Promise<Leftovers> {
  const chats = await marked(workspaceId)
    .where((chat) => chat.generations.none((ad) => ad.status.in(["queued", "running"])))
    .orderBy((chat) => chat.id.asc())
    .limit(limit)
    .select("id")
    .include("assets", (assets) => assets.select("publicId"))
    .include("generations", (ads) =>
      ads.where({ status: "failed" }).where((ad) => ad.startedAt.isNotNull()).select("id"),
    )
    .all();
  return {
    chatIds: chats.map(({ id }) => id),
    pictures: chats
      .flatMap(({ assets }) => assets.map(({ publicId }) => publicId))
      .filter((publicId) => !isSample(publicId)),
    late: chats.flatMap(({ generations }) => generations.map(({ id }) => adPublicId(id))),
  };
}

/**
 * Removes the rows of marked chats, once their files are gone. Every attempt stays as a
 * receipt, because its credits stay used.
 */
export async function removeChats(workspaceId: string, chatIds: string[]) {
  await db.transaction(async (tx) => {
    const { Asset, Chat, Generation, Message } = tx.orm.public;
    // Locked in one order, so two cleanups at once can't wait for each other.
    const chats = await Chat.where({ workspaceId })
      .where((chat) => chat.id.in(chatIds))
      .where((chat) => chat.deletedAt.isNotNull())
      .orderBy((chat) => chat.id.asc())
      .forUpdate()
      .all();
    const ids = chats.map(({ id }) => id);
    if (!ids.length) return;

    await Chat.where({ workspaceId })
      .where((chat) => chat.id.in(ids))
      .updateAndCount({ selectedAssetId: null });
    // The database refuses this for an unfinished ad, and then nothing is removed.
    await Generation.where({ workspaceId })
      .where((ad) => ad.chatId.in(ids))
      .updateAndCount({ chatId: null, messageId: null, sourceAssetId: null, providerTaskId: null });
    await Message.where({ workspaceId }).where((row) => row.chatId.in(ids)).deleteAndCount();
    await Asset.where({ workspaceId }).where((row) => row.chatId.in(ids)).deleteAndCount();
    await Chat.where({ workspaceId }).where((chat) => chat.id.in(ids)).deleteAndCount();
  });
}

/** True while a space still has a marked chat. */
export async function hasLeftovers(workspaceId: string): Promise<boolean> {
  return (await marked(workspaceId).select("id").first()) !== null;
}

/** Cloudinary can't stop an ad, and a picture that comes after the cleanup would stay. */
const SETTLED_AFTER_MS = 600_000;

/** Thrown to undo the mark. */
class Busy extends Error {}

/**
 * Marks a person, and every chat of the given spaces, and gives back the credits of waiting
 * ads. From then on this person can't save anything. False, with nothing changed, while an ad
 * is being made. A repeat keeps the first date and refunds nothing.
 */
export async function markPerson(userId: string, spaces: string[]): Promise<boolean> {
  const now = new Date();
  try {
    await db.transaction(async (tx) => {
      const { Chat, Generation, User } = tx.orm.public;
      // The row that every send of this person locks first, so none can slip in between.
      await User.upsert({ create: { id: userId, deletedAt: now }, update: { id: userId } });
      await User.where({ id: userId, deletedAt: null }).updateAndCount({ deletedAt: now });
      await Chat.where((chat) => chat.workspaceId.in(spaces))
        .where({ deletedAt: null })
        .updateAndCount({ deletedAt: now });
      for (const workspaceId of [...spaces].sort()) await stopWaiting(tx, workspaceId);

      // After the waiting ones, because a job may have started one of them just now.
      const recent = await Generation.where((ad) => ad.workspaceId.in(spaces))
        .where((ad) => ad.startedAt.gt(new Date(now.getTime() - SETTLED_AFTER_MS)))
        .select("status", "failureReason")
        .all();
      const isOpen = recent.some(
        ({ status, failureReason }) => status === "running" || failureReason === "timeout",
      );
      if (isOpen) throw new Busy();
    });
    return true;
  } catch (problem) {
    if (problem instanceof Busy) return false;
    throw problem;
  }
}

/** True once a person asked to delete their account. */
export async function isLeaving(userId: string): Promise<boolean> {
  const user = await db.orm.public.User.where({ id: userId }).first();
  return Boolean(user?.deletedAt);
}

/** The same as `late` above, for ads whose chats were deleted earlier. */
export async function latePictures(spaces: string[]): Promise<string[]> {
  const failed = await db.orm.public.Generation.where((ad) => ad.workspaceId.in(spaces))
    .where({ status: "failed" })
    .where((ad) => ad.startedAt.isNotNull())
    .select("id")
    .all();
  return failed.map(({ id }) => adPublicId(id));
}

const MANY = 500;

/** Which of these files no row names. The others belong to a team's chats. */
export async function unnamed(publicIds: string[]): Promise<string[]> {
  const named = new Set<string>();
  for (let start = 0; start < publicIds.length; start += MANY) {
    const rows = await db.orm.public.Asset.where((asset) =>
      asset.publicId.in(publicIds.slice(start, start + MANY)),
    )
      .select("publicId")
      .all();
    for (const { publicId } of rows) named.add(publicId);
  }
  return publicIds.filter((publicId) => !named.has(publicId));
}

/** Forgets what the given spaces spent. Only once their chats are gone. */
export async function removeCredits(spaces: string[]) {
  await db.transaction(async (tx) => {
    const { Generation, Usage } = tx.orm.public;
    await Generation.where((ad) => ad.workspaceId.in(spaces)).deleteAndCount();
    await Usage.where((row) => row.workspaceId.in(spaces)).deleteAndCount();
  });
}

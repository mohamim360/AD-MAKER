/*
 * What `check:credits` and `check:teams` share: test rows, one line per check, the audit of
 * every credit, and the cleanup.
 */
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import type { Caller } from "@/lib/auth";
import { getChat } from "@/lib/data/chats";
import { claimAd, completeAd } from "@/lib/data/generations";
import { monthOf } from "@/lib/data/ledger";
import { db } from "@/prisma/db";

const { Asset, Chat, Generation, Message, Usage, User } = db.orm.public;

// The reads wait for a visit to a page, and a script has none.
const nextServer = createRequire(import.meta.url)("next/server");
nextServer.connection = async () => {};

export const run = `check_${randomUUID().slice(0, 8)}`;
export const month = monthOf(new Date());
const users: string[] = [];

export function newUser() {
  const user = `${run}_${users.length + 1}`;
  users.push(user);
  return user;
}

export const photoOf = (user: string) => ({
  publicId: `users/${user}/uploads/${randomUUID()}`,
  cloudinaryId: "check",
  fingerprint: "check",
  width: 512,
  height: 512,
  format: "jpg",
});

export const pictureOf = (id: string) => ({
  publicId: `generations/${id}`,
  cloudinaryId: "check",
  width: 1024,
  height: 1280,
  format: "png",
});

/** What a save made, or a loud failure. */
export function made<Saved extends object>(
  answer: Saved,
): Exclude<Saved, { problem: unknown }> {
  if ("problem" in answer) throw new Error(`Refused: ${answer.problem}`);
  return answer as Exclude<Saved, { problem: unknown }>;
}

export const problemOf = (answer: object) =>
  "problem" in answer ? String(answer.problem) : "allowed";

/** What a job does with an ad, without Cloudinary. */
export async function finish(workspaceId: string, id: string) {
  await claimAd(workspaceId, id);
  await completeAd(workspaceId, id, pictureOf(id));
}

export async function used(user: string, when = month) {
  return (await Usage.where({ userId: user, month: when }).first())?.used ?? 0;
}

export const adsOf = (user: string) => Generation.where({ userId: user }).all();

/** The ads of a chat, the way the studio shows them. */
export async function shownAds(caller: Caller, chatId: string) {
  return (await getChat(caller, chatId))?.messages.flatMap(({ ads }) => ads) ?? [];
}

export type Check = [name: string, prove: () => Promise<[boolean, string]>];
type Result = { name: string; passed: boolean; found: string };

async function check([name, prove]: Check): Promise<Result> {
  try {
    const [passed, found] = await prove();
    return { name, passed, found };
  } catch (problem) {
    return { name, passed: false, found: problem instanceof Error ? problem.message : "failed" };
  }
}

/** Every user's credits are the cost of their ads that didn't fail, month by month. */
async function audit(): Promise<[boolean, string]> {
  const wrong: string[] = [];
  for (const user of users) {
    const expected = new Map<string, number>();
    for (const ad of await adsOf(user)) {
      const cost = ad.status === "failed" ? 0 : ad.cost;
      expected.set(ad.chargedMonth, (expected.get(ad.chargedMonth) ?? 0) + cost);
    }
    for (const row of await Usage.where({ userId: user }).all()) {
      if (row.used !== (expected.get(row.month) ?? 0)) wrong.push(user);
    }
  }
  return [!wrong.length, wrong.length ? `wrong for ${wrong.join(", ")}` : `${users.length} users add up`];
}

/**
 * The order from `docs/data-model.md`, because these rows point at each other. Each step is
 * for all users at once, because teammates' rows point at each other too.
 */
async function cleanUp() {
  if (!users.length) return;
  const generations = () => Generation.where((row) => row.userId.in(users));
  const assets = () => Asset.where((row) => row.userId.in(users));
  const chats = () => Chat.where((row) => row.userId.in(users));

  await generations()
    .where((ad) => ad.status.in(["queued", "running"]))
    .updateAndCount({ status: "failed", failureReason: "chat_deleted" });
  await chats().updateAndCount({ selectedAssetId: null });
  await generations().updateAndCount({ chatId: null, messageId: null, sourceAssetId: null });
  await Message.where((row) => row.userId.in(users)).deleteAndCount();
  // Newest first, because a version points at the one it came from.
  const versions = await assets()
    .where({ kind: "generated" })
    .orderBy((asset) => asset.createdAt.desc())
    .all();
  for (const { id } of versions) await Asset.where({ id }).deleteAndCount();
  await assets().deleteAndCount();
  await chats().deleteAndCount();
  await generations().deleteAndCount();
  await Usage.where((row) => row.userId.in(users)).deleteAndCount();
  await User.where((row) => row.id.in(users)).deleteAndCount();
}

async function main(checks: Check[]) {
  const host = URL.parse(process.env.DATABASE_URL ?? "")?.hostname;
  if (host !== "localhost" && host !== "127.0.0.1") {
    throw new Error("This writes test rows. Point DATABASE_URL at a database on this computer.");
  }
  let results: Result[] = [];
  try {
    results = await Promise.all(checks.map(check));
    results.push(await check(["Every credit used belongs to an ad that didn't fail", audit]));
  } finally {
    await cleanUp();
  }
  for (const { name, passed, found } of results) {
    console.log(`${passed ? "✅" : "❌"} ${name} (${found})`);
  }
  const failed = results.filter(({ passed }) => !passed).length;
  console.log(`\n${results.length - failed} of ${results.length} passed.`);
  if (failed) process.exitCode = 1;
}

/** Runs the checks together, prints a line for each, and removes every row they made. */
export function runChecks(checks: Check[]) {
  main(checks)
    .catch((problem) => {
      console.error(problem instanceof Error ? problem.message : problem);
      process.exitCode = 1;
    })
    .finally(() => db.close());
}

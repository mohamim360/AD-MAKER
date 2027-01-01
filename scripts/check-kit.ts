/*
 * What `check:credits`, `check:teams` and `check:delete` share: test rows, one line per check, the audit of
 * every credit, and the cleanup.
 */
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { createCheckAuthorization } from "@clerk/shared/authorization";
import type { Caller } from "@/lib/auth";
import { getChat } from "@/lib/data/chats";
import { claimAd, completeAd } from "@/lib/data/generations";
import { monthOf } from "@/lib/data/ledger";
import { allowedFor } from "@/lib/entitlements";
import { db } from "@/prisma/db";

const { Asset, Chat, Generation, Message, Usage, User } = db.orm.public;

// The reads wait for a visit to a page, and a script has none.
const nextServer = createRequire(import.meta.url)("next/server");
nextServer.connection = async () => {};

export const run = `check_${randomUUID().slice(0, 8)}`;
export const month = monthOf(new Date());
const users: string[] = [];
const teams: string[] = [];

export function newUser() {
  const user = `${run}_${users.length + 1}`;
  users.push(user);
  return user;
}

export function newTeam() {
  const team = `org_${run}_${teams.length + 1}`;
  teams.push(team);
  return team;
}

/** What Clerk writes into a session on each plan: the plan, and its features. */
export const CLAIMS = {
  free: ["u:free_user", ""],
  pro: ["u:pro", "u:four_variations,u:full_history"],
  "no plan": ["o:free_org", ""],
  team: ["o:team", "o:four_variations,o:full_history"],
} as const;

/** What a session allows, read by the same code of Clerk that reads a real one. */
export function allowedBy([plans, features]: readonly [string, string], orgId: string | null) {
  const has = createCheckAuthorization({
    userId: "user_check",
    orgId,
    orgRole: orgId && "org:member",
    orgPermissions: [],
    factorVerificationAge: null,
    plans,
    features,
  });
  return allowedFor({ orgId, has });
}

/** Someone with no team open, on Pro unless it says Free. */
export const personal = (userId: string, plan: "free" | "pro" = "pro"): Caller => ({
  userId,
  workspaceId: userId,
  isAdmin: false,
  allowed: allowedBy(CLAIMS[plan], null),
});

/** Someone with a team open that pays, unless it has no plan. */
export const member = (
  userId: string,
  team: string,
  plan: "no plan" | "team" = "team",
): Caller => ({
  userId,
  workspaceId: team,
  isAdmin: false,
  allowed: allowedBy(CLAIMS[plan], team),
});

export const admin = (...person: Parameters<typeof member>): Caller => ({
  ...member(...person),
  isAdmin: true,
});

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

/** The credits a space has spent in a month. */
export async function used(workspaceId: string, when = month) {
  return (await Usage.where({ workspaceId, month: when }).first())?.used ?? 0;
}

/**
 * Pretends that a space has only some credits left while something runs. The numbers in the
 * answer are before they are put right again, for the audit at the end.
 */
export async function withOnly<Answer>(
  left: number,
  { workspaceId, allowed }: Caller,
  act: () => Promise<Answer>,
): Promise<{ answer: Answer; total: number }> {
  const space = { workspaceId, month };
  const before = await used(workspaceId);
  const pretended = allowed.generations - left;
  await Usage.where(space).updateAndCount({ used: pretended });
  const answer = await act();
  const total = await used(workspaceId);
  await Usage.where(space).updateAndCount({ used: before + total - pretended });
  return { answer, total };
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

/** Every space's credits are the cost of its ads that didn't fail, month by month. */
async function audit(): Promise<[boolean, string]> {
  const spaces = [...users, ...teams];
  const wrong: string[] = [];
  for (const workspaceId of spaces) {
    // What was charged, minus what the ads cost. It must be 0 in every month.
    const rest = new Map<string, number>();
    const add = (when: string, cost: number) => rest.set(when, (rest.get(when) ?? 0) + cost);
    for (const row of await Usage.where({ workspaceId }).all()) add(row.month, row.used);
    for (const ad of await Generation.where({ workspaceId }).all()) {
      if (ad.status !== "failed") add(ad.chargedMonth, -ad.cost);
    }
    if ([...rest.values()].some(Boolean)) wrong.push(workspaceId);
  }
  return [!wrong.length, wrong.length ? `wrong for ${wrong.join(", ")}` : `${spaces.length} spaces add up`];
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
  await Usage.where((row) => row.workspaceId.in([...users, ...teams])).deleteAndCount();
  await User.where((row) => row.id.in(users)).deleteAndCount();
}

async function main(checks: Check[], alone: Check[]) {
  const host = URL.parse(process.env.DATABASE_URL ?? "")?.hostname;
  if (host !== "localhost" && host !== "127.0.0.1") {
    throw new Error("This writes test rows. Point DATABASE_URL at a database on this computer.");
  }
  let results: Result[] = [];
  try {
    results = await Promise.all(checks.map(check));
    for (const one of alone) results.push(await check(one));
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

/**
 * Runs the checks together, prints a line for each, and removes every row they made. The ones
 * in `alone` change something for the whole process, so they run one by one at the end.
 */
export function runChecks(checks: Check[], alone: Check[] = []) {
  main(checks, alone)
    .catch((problem) => {
      console.error(problem instanceof Error ? problem.message : problem);
      process.exitCode = 1;
    })
    .finally(() => db.close());
}

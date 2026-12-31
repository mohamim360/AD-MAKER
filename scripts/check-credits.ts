/*
 * Proves that double clicks, retries, races and crashes never charge too much or too little.
 *
 *   DATABASE_URL=postgres://… npm run check:credits
 *
 * It writes test rows, so it only runs on a database on this computer, made from the
 * committed migrations. It never calls Cloudinary, and deletes the rows it made.
 */
import "dotenv/config";
import { randomUUID } from "node:crypto";
import { addMessage, deleteChat, startChat } from "@/lib/data/chats";
import {
  abandonedAds,
  claimAd,
  completeAd,
  failAd,
  retryAds,
} from "@/lib/data/generations";
import { monthOf, UNTIL_BILLING } from "@/lib/data/ledger";
import { db } from "@/prisma/db";

const { Asset, Chat, Generation, Message, Usage, User } = db.orm.public;

const run = `check_${randomUUID().slice(0, 8)}`;
const users: string[] = [];
const month = monthOf(new Date());

function newUser() {
  const user = `${run}_${users.length + 1}`;
  users.push(user);
  return user;
}

const photoOf = (user: string) => ({
  publicId: `users/${user}/uploads/${randomUUID()}`,
  cloudinaryId: "check",
  fingerprint: "check",
  width: 512,
  height: 512,
  format: "jpg",
});

const pictureOf = (id: string) => ({
  publicId: `generations/${id}`,
  cloudinaryId: "check",
  width: 1024,
  height: 1280,
  format: "png",
});

/** What a save made, or a loud failure. */
function made<Saved extends object>(answer: Saved): Exclude<Saved, { problem: unknown }> {
  if ("problem" in answer) throw new Error(`Refused: ${answer.problem}`);
  return answer as Exclude<Saved, { problem: unknown }>;
}

async function newChat(user = newUser()) {
  const send = { requestId: randomUUID(), prompt: "An ad", variations: 2 as const };
  return { user, ...made(await startChat(user, send, photoOf(user))) };
}

/** A chat whose first ad failed and whose second is finished. */
async function halfFailed() {
  const chat = await newChat();
  const [failed, finished] = chat.adIds;
  await Promise.all(chat.adIds.map((id) => claimAd(chat.user, id)));
  await failAd(chat.user, failed, "service_error");
  await completeAd(chat.user, finished, pictureOf(finished));
  return { ...chat, failed, finished };
}

async function used(user: string, when = month) {
  return (await Usage.where({ userId: user, month: when }).first())?.used ?? 0;
}

const adsOf = (user: string) => Generation.where({ userId: user }).all();

type Result = { name: string; passed: boolean; found: string };

async function check(name: string, prove: () => Promise<[boolean, string]>): Promise<Result> {
  try {
    const [passed, found] = await prove();
    return { name, passed, found };
  } catch (problem) {
    return { name, passed: false, found: problem instanceof Error ? problem.message : "failed" };
  }
}

const checks: [string, () => Promise<[boolean, string]>][] = [
  ["A send makes 2 waiting ads and takes 2 credits", async () => {
    const { user } = await newChat();
    const ads = await adsOf(user);
    const waiting = ads.filter(({ status }) => status === "queued").length;
    return [waiting === 2 && (await used(user)) === 2, `${waiting} waiting, ${await used(user)} used`];
  }],
  ["A double click on a new chat makes one chat", async () => {
    const user = newUser();
    const send = { requestId: randomUUID(), prompt: "An ad", variations: 2 as const };
    const photo = photoOf(user);
    const answers = await Promise.all([1, 2, 3].map(() => startChat(user, send, photo)));
    const chats = new Set(answers.map((answer) => made(answer).chatId)).size;
    const started = answers.flatMap((answer) => made(answer).adIds).length;
    return [chats === 1 && started === 2 && (await used(user)) === 2, `${chats} chat, ${started} ads started, ${await used(user)} used`];
  }],
  ["10 sends at once with 6 credits left make 3 sets", async () => {
    const { user, chatId } = await newChat();
    await Usage.where({ userId: user, month }).updateAndCount({ used: UNTIL_BILLING.credits - 6 });
    const answers = await Promise.all(
      Array.from({ length: 10 }, () =>
        addMessage(user, { chatId, prompt: "More", requestId: randomUUID() }, null),
      ),
    );
    const refused = answers.filter((answer) => "problem" in answer && answer.problem === "no credits");
    const messages = (await Message.where({ userId: user }).all()).length - 1;
    const total = await used(user);
    // The test set the number by hand, so the last check must see the real one.
    await Usage.where({ userId: user, month }).updateAndCount({ used: 8 });
    return [refused.length === 7 && messages === 3 && total === UNTIL_BILLING.credits, `${messages} saved, ${refused.length} refused, ${total} used`];
  }],
  ["A user without enough credits is told how many are left", async () => {
    const { user, chatId } = await newChat();
    await Usage.where({ userId: user, month }).updateAndCount({ used: UNTIL_BILLING.credits - 1 });
    const answer = await addMessage(user, { chatId, prompt: "More", requestId: randomUUID() }, null);
    await Usage.where({ userId: user, month }).updateAndCount({ used: 2 });
    const right = "problem" in answer && answer.problem === "no credits" && answer.left === 1 && answer.needed === 2;
    return [right, JSON.stringify(answer)];
  }],
  ["A failed ad gives its credit back once", async () => {
    const { user, adIds: [id] } = await newChat();
    await claimAd(user, id);
    const failed = await Promise.all([1, 2, 3].map(() => failAd(user, id, "timeout")));
    return [failed.filter(Boolean).length === 1 && (await used(user)) === 1, `${await used(user)} used`];
  }],
  ["The refund goes to the month that paid", async () => {
    const { user, adIds: [id] } = await newChat();
    await Generation.where({ id, userId: user }).updateAndCount({ chargedMonth: "2020-01-01" });
    await Usage.where({ userId: user, month }).updateAndCount({ used: 1 });
    await Usage.create({ userId: user, month: "2020-01-01", used: 1 });
    await claimAd(user, id);
    await failAd(user, id, "timeout");
    const [then, now] = [await used(user, "2020-01-01"), await used(user)];
    return [then === 0 && now === 1, `${then} then, ${now} now`];
  }],
  ["An ad claimed five times at once runs once", async () => {
    const { user, adIds: [id] } = await newChat();
    const claims = await Promise.all([1, 2, 3, 4, 5].map(() => claimAd(user, id)));
    const won = claims.filter(Boolean).length;
    return [won === 1, `${won} worker`];
  }],
  ["An ad finished twice has one picture and can't fail afterwards", async () => {
    const { user, adIds: [id] } = await newChat();
    await claimAd(user, id);
    await Promise.all([1, 2].map(() => completeAd(user, id, pictureOf(id))));
    const failed = await failAd(user, id, "timeout");
    const pictures = (await Asset.where({ userId: user, generationId: id }).all()).length;
    return [!failed && pictures === 1 && (await used(user)) === 2, `${pictures} picture, ${await used(user)} used`];
  }],
  ["Finishing and failing at the same moment ends in one of them", async () => {
    const { user, adIds: [id] } = await newChat();
    await claimAd(user, id);
    const [completed, failed] = await Promise.all([
      completeAd(user, id, pictureOf(id)),
      failAd(user, id, "timeout"),
    ]);
    const expected = completed ? 2 : 1;
    return [completed !== failed && (await used(user)) === expected, completed ? "finished" : "failed"];
  }],
  ["Try again keeps the finished ad and adds one in the failed place", async () => {
    const { user, failed, finished } = await halfFailed();
    const { adIds } = made(await retryAds(user, { requestId: randomUUID(), adIds: [failed] }));
    const ads = await adsOf(user);
    const place = (id: string) => ads.find((ad) => ad.id === id)?.position;
    const kept = ads.find((ad) => ad.id === finished)?.status === "succeeded";
    return [adIds.length === 1 && place(adIds[0]) === place(failed) && kept && (await used(user)) === 2, `${ads.length} attempts, ${await used(user)} used`];
  }],
  ["Three tabs retrying one ad make and charge one", async () => {
    const { user, failed } = await halfFailed();
    const answers = await Promise.all(
      [1, 2, 3].map(() => retryAds(user, { requestId: randomUUID(), adIds: [failed] })),
    );
    const started = answers.flatMap((answer) => made(answer).adIds).length;
    return [started === 1 && (await used(user)) === 2, `${started} started, ${await used(user)} used`];
  }],
  ["A finished, unknown or repeated ad can't be retried", async () => {
    const { user, failed, finished } = await halfFailed();
    const tries = [[finished], [randomUUID()], [failed, finished], [failed, failed, finished]];
    const answers = await Promise.all(
      tries.map((adIds) => retryAds(user, { requestId: randomUUID(), adIds })),
    );
    const refused = answers.filter((answer) => "problem" in answer && answer.problem === "no ad").length;
    return [refused === tries.length && (await used(user)) === 1, `${refused} of ${tries.length} refused`];
  }],
  ["Another user can't retry, claim, finish or fail it, or send to its chat", async () => {
    const { user, chatId, failed, adIds } = await halfFailed();
    const other = (await newChat()).user;
    const [retried, sent, ...worked] = await Promise.all([
      retryAds(other, { requestId: randomUUID(), adIds: [failed] }),
      addMessage(other, { chatId, prompt: "Mine now", requestId: randomUUID() }, null),
      claimAd(other, adIds[0]),
      completeAd(other, adIds[0], pictureOf(randomUUID())),
      failAd(other, adIds[0], "timeout"),
    ]);
    const refused = "problem" in retried && retried.problem === "no ad" && "problem" in sent && sent.problem === "no chat";
    return [refused && !worked.some(Boolean) && (await used(user)) === 1 && (await used(other)) === 2, refused ? "refused" : "allowed"];
  }],
  ["Deleting a chat while its ads are claimed refunds only the waiting ones", async () => {
    const { user, chatId, adIds } = await newChat();
    const [, ...claims] = await Promise.all([
      deleteChat(user, chatId),
      ...adIds.map((id) => claimAd(user, id)),
    ]);
    const running = claims.filter(Boolean).length;
    return [(await used(user)) === running, `${running} running, ${await used(user)} used`];
  }],
  ["A sample's stock picture starts nothing", async () => {
    const { user, chatId } = await newChat();
    await Asset.where({ userId: user }).updateAndCount({ publicId: `samples/${randomUUID()}/products/x` });
    const answer = await addMessage(user, { chatId, prompt: "More", requestId: randomUUID() }, null);
    return ["problem" in answer && answer.problem === "no photo" && (await used(user)) === 2, JSON.stringify(answer)];
  }],
  ["Only ads that a stopped server left behind are rescued", async () => {
    const { user, chatId, adIds: [waits, runs] } = await newChat();
    const [{ messageId }] = await adsOf(user);
    const rescue = () => abandonedAds(user, messageId ?? "");
    await claimAd(user, runs);
    const fresh = await rescue();
    const old = new Date(Date.now() - 200_000);
    await Generation.where({ id: waits, userId: user }).updateAndCount({ createdAt: old });
    await Generation.where({ id: runs, userId: user }).updateAndCount({ startedAt: old });
    const late = await rescue();
    await Asset.where({ userId: user, chatId }).updateAndCount({ publicId: `samples/${randomUUID()}/products/x` });
    const sample = await rescue();
    const count = (found: typeof fresh) => `${found.waiting.length}+${found.running.length}`;
    return [count(fresh) === "0+0" && count(late) === "1+1" && count(sample) === "0+0", `fresh ${count(fresh)}, late ${count(late)}, sample ${count(sample)}`];
  }],
];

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

/** The order from `docs/data-model.md`, because these rows point at each other. */
async function cleanUp() {
  for (const userId of users) {
    await Generation.where({ userId })
      .where((ad) => ad.status.in(["queued", "running"]))
      .updateAndCount({ status: "failed", failureReason: "chat_deleted" });
    await Chat.where({ userId }).updateAndCount({ selectedAssetId: null });
    await Generation.where({ userId }).updateAndCount({ chatId: null, messageId: null, sourceAssetId: null });
    await Message.where({ userId }).deleteAndCount();
    await Asset.where({ userId, kind: "generated" }).deleteAndCount();
    await Asset.where({ userId }).deleteAndCount();
    await Chat.where({ userId }).deleteAndCount();
    await Generation.where({ userId }).deleteAndCount();
    await Usage.where({ userId }).deleteAndCount();
    await User.where({ id: userId }).deleteAndCount();
  }
}

async function main() {
  const host = URL.parse(process.env.DATABASE_URL ?? "")?.hostname;
  if (host !== "localhost" && host !== "127.0.0.1") {
    throw new Error("This writes test rows. Point DATABASE_URL at a database on this computer.");
  }
  let results: Result[] = [];
  try {
    results = await Promise.all(checks.map(([name, prove]) => check(name, prove)));
    results.push(await check("Every credit used belongs to an ad that didn't fail", audit));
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

main()
  .catch((problem) => {
    console.error(problem instanceof Error ? problem.message : problem);
    process.exitCode = 1;
  })
  .finally(() => db.close());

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
import { setTimeout } from "node:timers/promises";
import {
  addMessage,
  countAttempts,
  countHiddenChats,
  deleteChat,
  editAd,
  fillSides,
  getChat,
  getMessage,
  listChats,
  pictureOf as pictureToDrawOn,
  selectAd,
  setHeadline,
  startChat,
} from "@/lib/data/chats";
import {
  abandonedAds,
  claimAd,
  completeAd,
  failAd,
  retryAds,
} from "@/lib/data/generations";
import { allowedFor } from "@/lib/entitlements";
import { PLANS } from "@/lib/plans";
import { TOOLS } from "@/lib/studio/limits";
import { db } from "@/prisma/db";
import {
  adsOf,
  allowedBy,
  type Check,
  CLAIMS,
  finish,
  made,
  month,
  newUser,
  personal as me,
  photoOf,
  pictureOf,
  problemOf,
  runChecks,
  shownAds,
  used,
  withOnly,
} from "./check-kit";

const { Asset, Chat, Generation, Message, Usage } = db.orm.public;

async function newChat(user = newUser()) {
  const send = { requestId: randomUUID(), prompt: "An ad", variations: 2 as const };
  return { user, ...made(await startChat(me(user), send, photoOf(user))) };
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

/** A chat with one finished ad to edit, and the words for one edit of it. */
async function finishedAd() {
  const { user, chatId, adIds: [id] } = await newChat();
  await finish(user, id);
  const edit = (adId = id, tool: (typeof TOOLS)[number] = "edit") => ({
    requestId: randomUUID(),
    chatId,
    adId,
    tool,
    prompt: "Warmer light",
  });
  const fill = (adId = id) => ({ requestId: randomUUID(), chatId, adId });
  return { user, chatId, id, edit, fill };
}

const pictureRow = (user: string, id: string) =>
  Asset.where({ userId: user, generationId: id }).first();

const checks: Check[] = [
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
    const answers = await Promise.all([1, 2, 3].map(() => startChat(me(user), send, photo)));
    const chats = new Set(answers.map((answer) => made(answer).chatId)).size;
    const started = answers.flatMap((answer) => made(answer).adIds).length;
    return [chats === 1 && started === 2 && (await used(user)) === 2, `${chats} chat, ${started} ads started, ${await used(user)} used`];
  }],
  ["10 sends at once with 6 credits left make 3 sets", async () => {
    const { user, chatId } = await newChat();
    const { answer: answers, total } = await withOnly(6, me(user), () =>
      Promise.all(
        Array.from({ length: 10 }, () =>
          addMessage(me(user), { chatId, prompt: "More", requestId: randomUUID() }, null),
        ),
      ),
    );
    const refused = answers.filter((answer) => problemOf(answer) === "no credits");
    const messages = (await Message.where({ userId: user }).all()).length - 1;
    return [refused.length === 7 && messages === 3 && total === PLANS.pro.generations, `${messages} saved, ${refused.length} refused, ${total} used`];
  }],
  ["A user without enough credits is told how many are left", async () => {
    const { user, chatId } = await newChat();
    const { answer } = await withOnly(1, me(user), () =>
      addMessage(me(user), { chatId, prompt: "More", requestId: randomUUID() }, null),
    );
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
    await Usage.where({ workspaceId: user, month }).updateAndCount({ used: 1 });
    await Usage.create({ workspaceId: user, month: "2020-01-01", used: 1 });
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
    const { adIds } = made(await retryAds(me(user), { requestId: randomUUID(), adIds: [failed] }));
    const ads = await adsOf(user);
    const place = (id: string) => ads.find((ad) => ad.id === id)?.position;
    const kept = ads.find((ad) => ad.id === finished)?.status === "succeeded";
    return [adIds.length === 1 && place(adIds[0]) === place(failed) && kept && (await used(user)) === 2, `${ads.length} attempts, ${await used(user)} used`];
  }],
  ["Three tabs retrying one ad make and charge one", async () => {
    const { user, failed } = await halfFailed();
    const answers = await Promise.all(
      [1, 2, 3].map(() => retryAds(me(user), { requestId: randomUUID(), adIds: [failed] })),
    );
    const started = answers.flatMap((answer) => made(answer).adIds).length;
    return [started === 1 && (await used(user)) === 2, `${started} started, ${await used(user)} used`];
  }],
  ["A finished, unknown or repeated ad can't be retried", async () => {
    const { user, failed, finished } = await halfFailed();
    const tries = [[finished], [randomUUID()], [failed, finished], [failed, failed, finished]];
    const answers = await Promise.all(
      tries.map((adIds) => retryAds(me(user), { requestId: randomUUID(), adIds })),
    );
    const refused = answers.filter((answer) => "problem" in answer && answer.problem === "no ad").length;
    return [refused === tries.length && (await used(user)) === 1, `${refused} of ${tries.length} refused`];
  }],
  ["Another user can't retry, claim, finish or fail it, or send to its chat", async () => {
    const { user, chatId, failed, adIds } = await halfFailed();
    const other = (await newChat()).user;
    const [retried, sent, ...worked] = await Promise.all([
      retryAds(me(other), { requestId: randomUUID(), adIds: [failed] }),
      addMessage(me(other), { chatId, prompt: "Mine now", requestId: randomUUID() }, null),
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
      deleteChat(me(user), chatId),
      ...adIds.map((id) => claimAd(user, id)),
    ]);
    const running = claims.filter(Boolean).length;
    return [(await used(user)) === running, `${running} running, ${await used(user)} used`];
  }],
  ["Each tool makes one version for 1 credit, from the ad that was open", async () => {
    const { user, chatId, id, edit } = await finishedAd();
    const source = await pictureRow(user, id);
    await Chat.where({ id: chatId, userId: user }).updateAndCount({ selectedAssetId: source?.id });
    const found: string[] = [];
    for (const tool of TOOLS) {
      const { adIds: [version, ...more] } = made(await editAd(me(user), edit(id, tool)));
      const job = await claimAd(user, version);
      if (!more.length && job?.action === tool && job.source.publicId === source?.publicId) found.push(tool);
    }
    const chat = await Chat.where({ id: chatId, userId: user }).first();
    return [found.length === 3 && chat?.selectedAssetId === null && (await used(user)) === 5, `${found.join(", ")}, ${await used(user)} used`];
  }],
  ["The same edit 5 times at once makes one version", async () => {
    const { user, edit } = await finishedAd();
    const send = edit();
    const answers = await Promise.all([1, 2, 3, 4, 5].map(() => editAd(me(user), send)));
    const started = answers.flatMap((answer) => made(answer).adIds).length;
    return [started === 1 && (await used(user)) === 3, `${started} started, ${await used(user)} used`];
  }],
  ["Versions form a tree, and keep the headline", async () => {
    const { user, id, edit } = await finishedAd();
    await Asset.where({ userId: user, generationId: id }).updateAndCount({
      headline: "Bloom",
      headlineTone: "light",
    });
    const nextVersion = async (from: string) => {
      const { adIds: [version] } = made(await editAd(me(user), edit(from)));
      await finish(user, version);
      return version;
    };
    const second = await nextVersion(id);
    const third = await nextVersion(second);
    // Back to the first one, which starts another branch.
    const branch = await nextVersion(id);
    const rows = await Promise.all([id, second, third, branch].map((ad) => pictureRow(user, ad)));
    const [a, b, c, d] = rows;
    const linked = b?.parentId === a?.id && c?.parentId === b?.id && d?.parentId === a?.id;
    const kept = rows.every((row) => row?.headline === "Bloom" && row.headlineTone === "light");
    return [linked && kept, `${linked ? "linked" : "not linked"}, headline ${kept ? "kept" : "lost"}`];
  }],
  ["Two edits of one ad at once make two versions", async () => {
    const { user, edit } = await finishedAd();
    const answers = await Promise.all([edit(), edit()].map((send) => editAd(me(user), send)));
    const started = answers.flatMap((answer) => made(answer).adIds).length;
    return [started === 2 && (await used(user)) === 4, `${started} started, ${await used(user)} used`];
  }],
  ["A failed edit gives its credit back, and Try again keeps its tool and picture", async () => {
    const { user, id, edit } = await finishedAd();
    const { adIds: [failed] } = made(await editAd(me(user), edit(id, "remove")));
    await claimAd(user, failed);
    await failAd(user, failed, "service_error");
    const after = await used(user);
    const { adIds: [again] } = made(await retryAds(me(user), { requestId: randomUUID(), adIds: [failed] }));
    const job = await claimAd(user, again);
    const same = job?.action === "remove" && job.source.publicId === `generations/${id}` && job.words === "Warmer light";
    return [after === 2 && same && (await used(user)) === 3, `${after} used after the refund, then ${job?.action} for ${await used(user)}`];
  }],
  ["Only a finished ad of this user and this chat can be edited", async () => {
    const { user, id, edit } = await finishedAd();
    const other = await finishedAd();
    const elsewhere = await newChat(user);
    const [waiting] = elsewhere.adIds;
    const answers = await Promise.all([
      editAd(me(other.user), edit()),
      editAd(me(other.user), other.edit(id)),
      editAd(me(user), { ...edit(), chatId: elsewhere.chatId }),
      editAd(me(user), { ...edit(waiting), chatId: elsewhere.chatId }),
      editAd(me(user), edit(randomUUID())),
    ]);
    const found = answers.map((answer) => ("problem" in answer ? answer.problem : "allowed")).join(", ");
    return [found === "no chat, no ad, no ad, no ad, no ad" && (await used(user)) === 4 && (await used(other.user)) === 2, found];
  }],
  ["An edit without credits, or of a sample, saves nothing", async () => {
    const { user, edit } = await finishedAd();
    const { answer: poor } = await withOnly(0, me(user), () => editAd(me(user), edit()));
    await Asset.where({ userId: user, kind: "generated" }).updateAndCount({ publicId: `samples/${randomUUID()}/ads/x` });
    const sample = await editAd(me(user), edit());
    const found = [poor, sample].map((answer) => ("problem" in answer ? answer.problem : "allowed")).join(", ");
    const messages = (await Message.where({ userId: user }).all()).length;
    return [found === "no credits, sample ad" && messages === 1 && (await used(user)) === 2, `${found}, ${messages} message`];
  }],
  ["A sample's stock picture starts nothing", async () => {
    const { user, chatId } = await newChat();
    await Asset.where({ userId: user }).updateAndCount({ publicId: `samples/${randomUUID()}/products/x` });
    const answer = await addMessage(me(user), { chatId, prompt: "More", requestId: randomUUID() }, null);
    return ["problem" in answer && answer.problem === "no photo" && (await used(user)) === 2, JSON.stringify(answer)];
  }],
  ["A fill takes 1 credit, and its picture is the 16:9 of its ad and not another ad", async () => {
    const { user, chatId, id, fill } = await finishedAd();
    const { adIds: [filling] } = made(await fillSides(me(user), fill()));
    const job = await claimAd(user, filling);
    const during = await shownAds(me(user), chatId);
    await completeAd(user, filling, pictureOf(filling));
    const after = await shownAds(me(user), chatId);
    const ad = after.find((one) => one.id === id);
    const right =
      job?.action === "fill" &&
      job.source.publicId === `generations/${id}` &&
      during.length === 2 &&
      after.length === 2 &&
      during.find((one) => one.id === id)?.fill === "running" &&
      ad?.fill === "succeeded" &&
      !!ad.images?.wide?.src.includes(filling);
    return [right && (await used(user)) === 3, `${after.length} ads, 16:9 ${ad?.fill}, ${await used(user)} used`];
  }],
  ["A double click on a fill, or asking for it again later, makes and charges one", async () => {
    const { user, fill } = await finishedAd();
    const send = fill();
    const answers = await Promise.all([send, send, fill(), fill()].map((one) => fillSides(me(user), one)));
    const ids = answers.flatMap((answer) => made(answer).adIds);
    await finish(user, ids[0]);
    const later = made(await fillSides(me(user), fill())).adIds.length;
    const rows = (await adsOf(user)).filter(({ action }) => action === "fill").length;
    return [rows === 1 && later === 0 && (await used(user)) === 3, `${rows} fill, ${await used(user)} used`];
  }],
  ["A failed fill gives its credit back once, and can be asked for again", async () => {
    const { user, chatId, id, fill } = await finishedAd();
    const { adIds: [failed] } = made(await fillSides(me(user), fill()));
    await claimAd(user, failed);
    await Promise.all([1, 2, 3].map(() => failAd(user, failed, "service_error")));
    const after = await used(user);
    const shown = (await shownAds(me(user), chatId)).find((ad) => ad.id === id);
    // Try again on ads must not take it, because its button asks for a fill.
    const retried = problemOf(await retryAds(me(user), { requestId: randomUUID(), adIds: [failed] }));
    const { adIds: [again] } = made(await fillSides(me(user), fill()));
    await finish(user, again);
    const now = (await shownAds(me(user), chatId)).find((ad) => ad.id === id);
    const right = after === 2 && shown?.fill === "failed" && shown.images?.wide === null && retried === "no ad" && now?.fill === "succeeded";
    return [right && (await used(user)) === 3, `${after} used after the refund, then ${now?.fill} for ${await used(user)}`];
  }],
  ["A fill can't be opened, edited or filled, and has no headline of its own", async () => {
    const { user, chatId, id, edit, fill } = await finishedAd();
    await setHeadline(me(user), { chatId, adId: id }, { text: "Bloom", tone: "dark" });
    const { adIds: [wide] } = made(await fillSides(me(user), fill()));
    await finish(user, wide);
    const row = await pictureRow(user, wide);
    const found = [
      String(await selectAd(me(user), { chatId, adId: wide })),
      problemOf(await editAd(me(user), edit(wide))),
      problemOf(await fillSides(me(user), fill(wide))),
      String(await setHeadline(me(user), { chatId, adId: wide }, { text: "Mine", tone: "dark" })),
    ].join(", ");
    const clean = row?.headline === null && row.headlineTone === null;
    return [found === "false, no ad, no ad, false" && clean && (await used(user)) === 3, found];
  }],
  ["Deleting a chat gives back a waiting fill", async () => {
    const { user, chatId, fill } = await finishedAd();
    made(await fillSides(me(user), fill()));
    const before = await used(user);
    // The other ad of the set still waits, so that credit comes back too.
    await deleteChat(me(user), chatId);
    const gone = problemOf(await fillSides(me(user), fill()));
    return [before === 3 && (await used(user)) === 1 && gone === "no chat", `${before} to ${await used(user)}, then ${gone}`];
  }],
  ["A fill without credits saves nothing", async () => {
    const { user, fill } = await finishedAd();
    const { answer } = await withOnly(0, me(user), () => fillSides(me(user), fill()));
    const poor = problemOf(answer);
    const rows = (await adsOf(user)).length;
    return [poor === "no credits" && rows === 2, `${poor}, ${rows} rows`];
  }],
  ["5 different edits at once with 3 credits left make 3 versions", async () => {
    const { user, edit } = await finishedAd();
    const { answer: answers, total } = await withOnly(3, me(user), () =>
      Promise.all([1, 2, 3, 4, 5].map(() => editAd(me(user), edit()))),
    );
    const found = answers.map(problemOf).sort().join(", ");
    return [found === "allowed, allowed, allowed, no credits, no credits" && total === PLANS.pro.generations, `${found}, ${total} used`];
  }],
  ["A repeat with nothing left is still known as a repeat", async () => {
    const { user, failed } = await halfFailed();
    const { edit, fill, user: other } = await finishedAd();
    const [retry, oneEdit, oneFill] = [{ requestId: randomUUID(), adIds: [failed] }, edit(), fill()];
    const twice = async (who: string, left: number, act: () => Promise<object>) => {
      const { answer, total } = await withOnly(left, me(who), () => Promise.all([act(), act(), act()]));
      return answer.every((one) => problemOf(one) === "allowed") && total === PLANS.pro.generations;
    };
    const known = [
      await twice(user, 1, () => retryAds(me(user), retry)),
      await twice(other, 1, () => editAd(me(other), oneEdit)),
      await twice(other, 1, () => fillSides(me(other), oneFill)),
    ];
    return [known.every(Boolean) && (await used(user)) === 2 && (await used(other)) === 4, `${known.filter(Boolean).length} of 3 known`];
  }],
  ["Asking for a 16:9 again while the old one fails never gets stuck", async () => {
    const { user, fill } = await finishedAd();
    // Each round the failure comes a little later, so in some they meet halfway.
    const rounds = 40;
    let refunds = 0;
    for (let round = 0; round < rounds; round++) {
      const [id] = made(await fillSides(me(user), fill())).adIds;
      await claimAd(user, id);
      const [failed, again] = await Promise.all([
        setTimeout(round / 2).then(() => failAd(user, id, "service_error")),
        fillSides(me(user), fill()),
      ]);
      if (failed) refunds++;
      for (const next of made(again).adIds) {
        await claimAd(user, next);
        await failAd(user, next, "service_error");
      }
    }
    return [refunds === rounds && (await used(user)) === 2, `${refunds} of ${rounds} rounds, ${await used(user)} used`];
  }],
  ["Free has its own numbers: 10 credits, and 2 ads even in a chat made with 4", async () => {
    const user = newUser();
    const free = me(user, "free");
    const four = { requestId: randomUUID(), prompt: "An ad", variations: 4 as const };
    const { chatId } = made(await startChat(me(user), four, photoOf(user)));
    const more = () => ({ chatId, prompt: "More", requestId: randomUUID() });
    const sizes: number[] = [];
    // 4 are used, so 3 sets of 2 fit in 10.
    for (let send = 0; send < 4; send++) {
      const answer = await addMessage(free, more(), null);
      sizes.push("adIds" in answer ? answer.adIds.length : 0);
    }
    const again = made(await addMessage(me(user), more(), null)).adIds.length;
    return [sizes.join() === "2,2,2,0" && again === 4 && (await used(user)) === 14, `${sizes.join(", ")} on Free, then ${again} on Pro`];
  }],
  ["On Free a chat of 31 days is hidden everywhere, and Pro shows it again", async () => {
    const { user, chatId, id, edit, fill } = await finishedAd();
    const [free, pro] = [me(user, "free"), me(user)];
    const [{ messageId }] = await adsOf(user);
    const waiting = (await adsOf(user)).find(({ status }) => status === "queued")!.id;
    await claimAd(user, waiting);
    const age = (days: number) =>
      Chat.where({ id: chatId, userId: user }).updateAndCount({
        lastMessageAt: new Date(Date.now() - days * 86_400_000),
      });
    const reads = async (who: typeof free) => [
      (await listChats(who)).length > 0,
      (await getChat(who, chatId)) !== null,
      (await getMessage(who, messageId!)) !== null,
      (await countAttempts(who, chatId)) !== null,
      problemOf(await pictureToDrawOn(who, { chatId, adId: id })) === "allowed",
      await selectAd(who, { chatId, adId: id }),
    ].filter(Boolean).length;

    await age(29);
    const young = [await reads(free), await countHiddenChats(free)].join();
    await age(31);
    const old = [await reads(free), await countHiddenChats(free)].join();
    const before = await used(user);
    const paid = [
      await addMessage(free, { chatId, prompt: "More", requestId: randomUUID() }, null),
      await editAd(free, edit()),
      await fillSides(free, fill()),
    ].map(problemOf).join(", ");
    // The job has no plan, so the ad still fails and pays back. Then it can't be retried here.
    const failed = await failAd(user, waiting, "timeout");
    const retry = () => ({ requestId: randomUUID(), adIds: [waiting] });
    const retried = problemOf(await retryAds(free, retry()));
    const after = await used(user);
    const back = [await reads(pro), await countHiddenChats(pro)].join();
    const works = problemOf(await retryAds(pro, retry()));
    const deleted = await deleteChat(free, chatId);
    const right =
      young === "6,0" && old === "0,1" && paid === "no chat, no chat, no chat" && failed &&
      before === 2 && after === 1 && retried === "no ad" && back === "6,0" && works === "allowed" && deleted;
    return [right, `Free ${old} (${paid}, ${retried}), Pro ${back}, deleted ${deleted}`];
  }],
  ["The open space's plan is read from the session, and nothing else counts", async () => {
    const team = "org_check";
    const plans = (claims: readonly [string, string], orgId: string | null) => {
      const { plan, generations, variations, historyDays } = allowedBy(claims, orgId);
      return [plan, generations, variations, historyDays].join();
    };
    const [free, pro, none, paid] = ["free,10,2,30", "pro,200,4,", ",0,2,30", "team,600,4,"];
    const features = CLAIMS.pro[1];
    const expected: [string, string][] = [
      [plans(CLAIMS.free, null), free],
      [plans(CLAIMS.pro, null), pro],
      [plans(CLAIMS["no plan"], team), none],
      [plans(CLAIMS.team, team), paid],
      // Pro of the person, or a plan of the same name of the other kind, gives a team nothing.
      [plans(CLAIMS.pro, team), none],
      [plans(["u:team", features], team), none],
      [plans(["o:pro", "o:four_variations,o:full_history"], null), free],
      // Missing, unknown and broken answers never give anything away.
      [plans(["", ""], null), free],
      [plans(["", ""], team), none],
      [plans(["u:gold", "u:gold"], null), free],
      [plans(["pro", "four_variations"], null), free],
      [plans(["u:pro", ""], null), "pro,200,2,30"],
    ];
    const wrong = expected.filter(([found, right]) => found !== right);
    const signedOut = allowedFor({ orgId: null, has: () => false }).plan;
    return [!wrong.length && signedOut === "free", wrong.map((pair) => pair.join(" is not ")).join("; ") || `${expected.length} sessions`];
  }],
  ["A headline changes two columns of one ad, is free and can be taken away", async () => {
    const { user, chatId, id } = await finishedAd();
    const before = await pictureRow(user, id);
    const open = async () => (await shownAds(me(user), chatId)).find((ad) => ad.id === id);
    const saved = await setHeadline(me(user), { chatId, adId: id }, { text: "Glow, 100%", tone: "light" });
    const ad = await open();
    const after = await pictureRow(user, id);
    const same = JSON.stringify({ ...after, headline: null, headlineTone: null }) === JSON.stringify(before);
    const drawn = [ad?.images?.portrait, ad?.images?.square].every((image) => image?.src.includes("l_text") && image.fileName.startsWith("glow-100-ad-1"));
    await setHeadline(me(user), { chatId, adId: id }, null);
    const clean = await open();
    const removed = clean?.headline === null && !clean.images?.portrait.src.includes("l_text");
    return [saved && same && drawn && removed && (await used(user)) === 2, `${ad?.headline?.text} in ${ad?.headline?.tone}, then ${clean?.headline}, ${await used(user)} used`];
  }],
  ["A sample, an unfinished ad or someone else's gets no headline and no fill", async () => {
    const { user, chatId, id, fill } = await finishedAd();
    const other = await finishedAd();
    const waiting = (await adsOf(user)).find(({ status }) => status === "queued")!.id;
    const words = { text: "Mine now", tone: "dark" } as const;
    const tryIt = async (who: string, ad: { chatId: string; adId: string }) => [
      problemOf(await fillSides(me(who), { ...ad, requestId: randomUUID() })),
      problemOf(await pictureToDrawOn(me(who), ad)),
      String(await setHeadline(me(who), ad, words)),
    ].join("/");
    const found = [
      await tryIt(other.user, fill()),
      await tryIt(user, fill(waiting)),
      await tryIt(other.user, { chatId: other.chatId, adId: id }),
    ];
    await Asset.where({ userId: user, kind: "generated" }).updateAndCount({ publicId: `samples/${randomUUID()}/ads/x` });
    found.push(await tryIt(user, { chatId, adId: id }));
    const untouched = (await pictureRow(user, id))?.headline === null;
    const spent = (await used(user)) + (await used(other.user));
    const expected = "no chat/no ad/false, no ad/no ad/false, no ad/no ad/false, sample ad/sample ad/false";
    return [found.join(", ") === expected && untouched && spent === 4, found.join(", ")];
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

runChecks(checks);

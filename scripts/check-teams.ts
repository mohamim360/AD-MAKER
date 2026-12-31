/*
 * Proves that work stays in the space it was made in, and that teammates share a chat
 * without paying for each other.
 *
 *   DATABASE_URL=postgres://… npm run check:teams
 *
 * It writes test rows, so it only runs on a database on this computer, made from the
 * committed migrations. It never calls Clerk or Cloudinary, and deletes the rows it made.
 */
import "dotenv/config";
import { randomUUID } from "node:crypto";
import type { Caller } from "@/lib/auth";
import {
  addMessage,
  deleteChat,
  editAd,
  fillSides,
  getChat,
  getMessage,
  listChats,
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
import { db } from "@/prisma/db";
import {
  adsOf,
  type Check,
  finish,
  made,
  newUser,
  photoOf,
  pictureOf,
  problemOf,
  run,
  runChecks,
  shownAds,
  used,
} from "./check-kit";

const { Asset, Chat, Generation, Message } = db.orm.public;

let teams = 0;
const newTeam = () => `org_${run}_${++teams}`;

const personal = (userId: string): Caller => ({ userId, workspaceId: userId, isAdmin: false });
const member = (userId: string, team: string): Caller => ({
  userId,
  workspaceId: team,
  isAdmin: false,
});
const admin = (userId: string, team: string): Caller => ({
  ...member(userId, team),
  isAdmin: true,
});

/** Ada is an admin and Max a member of one team. Eve is outside it. */
function people() {
  const [ada, max, eve, team] = [newUser(), newUser(), newUser(), newTeam()];
  return { ada: admin(ada, team), max: member(max, team), eve: personal(eve), team };
}

const send = (words = "An ad") => ({ requestId: randomUUID(), prompt: words });

async function newChat(caller: Caller) {
  const input = { ...send(), variations: 2 as const };
  const saved = made(await startChat(caller, input, photoOf(caller.userId)));
  const message = await Message.where({ chatId: saved.chatId }).first();
  return { ...saved, messageId: message!.id };
}

/** Ada's chat in the team, with one finished ad and one failed one. */
async function teamChat() {
  const team = people();
  const chat = await newChat(team.ada);
  const [finished, failed] = chat.adIds;
  await finish(team.team, finished);
  await claimAd(team.team, failed);
  await failAd(team.team, failed, "service_error");
  return { ...team, ...chat, finished, failed };
}

/** Everything the app can do with a chat, by its ids. True where it worked. */
async function tryEverything(caller: Caller, chat: Awaited<ReturnType<typeof teamChat>>) {
  const { chatId, messageId, finished, failed } = chat;
  const edit = { ...send("Warmer"), chatId, adId: finished, tool: "edit" as const };
  // One after the other, because each one changes what the next one finds.
  return {
    "list it": (await listChats(caller)).some(({ id }) => id === chatId),
    "open it": (await getChat(caller, chatId)) !== null,
    "ask for a message": (await getMessage(caller, messageId)) !== null,
    "pick an ad": await selectAd(caller, { chatId, adId: finished }),
    send: !("problem" in (await addMessage(caller, { ...send(), chatId }, null))),
    edit: !("problem" in (await editAd(caller, edit))),
    "add a headline": await setHeadline(caller, { chatId, adId: finished }, { text: "Bloom", tone: "dark" }),
    "fill the sides": !(
      "problem" in (await fillSides(caller, { requestId: randomUUID(), chatId, adId: finished }))
    ),
    "try again": !(
      "problem" in (await retryAds(caller, { requestId: randomUUID(), adIds: [failed] }))
    ),
    "delete it": await deleteChat(caller, chatId),
  };
}

const worked = (tries: Record<string, boolean>) =>
  Object.entries(tries).flatMap(([name, did]) => (did ? [name] : []));

/** The SQL state of a refused write, or "saved". */
async function refusal(write: () => Promise<unknown>) {
  try {
    await write();
    return "saved";
  } catch (problem) {
    return (problem as { sqlState?: string }).sqlState ?? "failed";
  }
}

const checks: Check[] = [
  ["A teammate can do everything with a team chat except delete it", async () => {
    const chat = await teamChat();
    const tries = await tryEverything(chat.max, chat);
    const did = worked(tries);
    return [did.length === 9 && !tries["delete it"], `Max can ${did.join(", ")}`];
  }],
  ["From personal, another team or outside, the chat isn't there", async () => {
    const chat = await teamChat();
    const { ada, max, eve } = chat;
    const callers: Record<string, Caller> = {
      "Ada, who started it, in personal": personal(ada.userId),
      "Ada as admin of another team": admin(ada.userId, newTeam()),
      "Max in personal": personal(max.userId),
      Eve: eve,
      "Eve as admin of her own team": admin(eve.userId, newTeam()),
    };
    const leaks: string[] = [];
    for (const [name, caller] of Object.entries(callers)) {
      for (const did of worked(await tryEverything(caller, chat))) leaks.push(`${name}: ${did}`);
    }
    const still = await getChat(ada, chat.chatId);
    const headline = (await shownAds(ada, chat.chatId)).find(({ id }) => id === chat.finished)?.headline;
    const unchanged = still?.messages.length === 2 && headline === null && (await used(ada.userId)) === 1;
    const spent = (await used(max.userId)) + (await used(eve.userId));
    return [!leaks.length && unchanged && spent === 0, leaks.join(", ") || `5 callers, 10 tries each, nothing worked, ${spent} credits taken`];
  }],
  ["Personal chats aren't there while a team is open, not even for an admin", async () => {
    const { ada, max, team } = people();
    const mine = await newChat(personal(max.userId));
    const [finished, failed] = mine.adIds;
    await finish(max.userId, finished);
    await claimAd(max.userId, failed);
    await failAd(max.userId, failed, "service_error");
    const chat = { ...people(), ...mine, finished, failed };
    const did = [...worked(await tryEverything(ada, chat)), ...worked(await tryEverything(member(max.userId, team), chat))];
    const own = worked(await tryEverything(personal(max.userId), chat)).length;
    return [!did.length && own === 10, did.join(", ") || `nothing worked in the team, all ${own} in personal`];
  }],
  ["Everything made in a team belongs to it, and says who made it", async () => {
    const { ada, max, team, chatId, finished } = await teamChat();
    made(await addMessage(max, { ...send(), chatId }, photoOf(max.userId)));
    const { adIds: [version] } = made(await editAd(max, { ...send("Warmer"), chatId, adId: finished, tool: "edit" }));
    await finish(team, version);
    const rows = (await Promise.all([Message, Asset, Generation].map((table) => (table as typeof Message).where({ chatId }).all()))).flat();
    const owned = rows.every((row) => row.workspaceId === team);
    const by = (person: Caller) => rows.filter((row) => row.userId === person.userId).length;
    // Ada: 1 message, 1 photo, 2 attempts, 1 ad. Max: 2 messages, 1 photo, 3 attempts, 1 ad.
    return [owned && by(ada) === 5 && by(max) === 7, `${rows.length} rows in the team, ${by(ada)} by Ada, ${by(max)} by Max`];
  }],
  ["The person who sends pays, and nobody else", async () => {
    const { ada, max, chatId, finished, failed } = await teamChat();
    made(await addMessage(max, { ...send(), chatId }, null));
    made(await editAd(max, { ...send("Warmer"), chatId, adId: finished, tool: "edit" }));
    made(await retryAds(max, { requestId: randomUUID(), adIds: [failed] }));
    const [a, m] = [await used(ada.userId), await used(max.userId)];
    return [a === 1 && m === 4, `Ada ${a}, Max ${m}`];
  }],
  ["A failed ad pays back the person who asked for it", async () => {
    const { ada, max, team, chatId } = await teamChat();
    const { adIds } = made(await addMessage(max, { ...send(), chatId }, null));
    await claimAd(team, adIds[0]);
    await failAd(team, adIds[0], "timeout");
    const [a, m] = [await used(ada.userId), await used(max.userId)];
    return [a === 1 && m === 1, `Ada ${a}, Max ${m}`];
  }],
  ["The starter can delete a team chat, and so can an admin", async () => {
    const { ada, max, team } = people();
    const [byMax, alsoByMax, byAda] = [await newChat(max), await newChat(max), await newChat(ada)];
    const canDelete = Object.fromEntries((await listChats(max)).map((chat) => [chat.id, chat.canDelete]));
    const shown = canDelete[byMax.chatId] && !canDelete[byAda.chatId];
    const results = [
      await deleteChat(max, byAda.chatId),
      await deleteChat(max, byMax.chatId),
      await deleteChat(ada, alsoByMax.chatId),
      // An admin of another team is a stranger here.
      await deleteChat(admin(max.userId, newTeam()), byAda.chatId),
    ];
    const left = (await listChats(ada)).length;
    const audit = (await Generation.where({ workspaceId: team, status: "queued" }).all()).length;
    return [shown === true && results.join() === "false,true,true,false" && left === 1 && audit === 2, `member ${results[0]}, starter ${results[1]}, admin ${results[2]}, other admin ${results[3]}`];
  }],
  ["Deleting a chat pays back everyone with a waiting ad in it", async () => {
    const { ada, max, chatId } = await teamChat();
    made(await addMessage(ada, { ...send(), chatId }, null));
    made(await addMessage(max, { ...send(), chatId }, null));
    const before = [await used(ada.userId), await used(max.userId)];
    await deleteChat(ada, chatId);
    const after = [await used(ada.userId), await used(max.userId)];
    return [before.join() === "3,2" && after.join() === "1,0", `Ada ${before[0]} to ${after[0]}, Max ${before[1]} to ${after[1]}`];
  }],
  ["Two teammates sending at once both get their ads", async () => {
    const { ada, max, chatId } = await teamChat();
    const answers = await Promise.all(
      [ada, max, ada, max].map((who) => addMessage(who, { ...send(), chatId }, null)),
    );
    const saved = answers.map(problemOf).filter((answer) => answer === "allowed").length;
    const messages = (await Message.where({ chatId }).all()).length;
    const [a, m] = [await used(ada.userId), await used(max.userId)];
    return [saved === 4 && messages === 5 && a === 5 && m === 4, `${saved} saved, Ada ${a}, Max ${m}`];
  }],
  ["Two teammates retrying one ad make one, and one of them pays", async () => {
    const { ada, max, failed } = await teamChat();
    const answers = await Promise.all(
      [ada, max, max].map((who) => retryAds(who, { requestId: randomUUID(), adIds: [failed] })),
    );
    const started = answers.flatMap((answer) => made(answer).adIds).length;
    const spent = (await used(ada.userId)) + (await used(max.userId));
    return [started === 1 && spent === 2, `${started} started, ${spent - 1} credit taken`];
  }],
  ["Two teammates asking for one 16:9 make one, one of them pays, and both see it", async () => {
    const { ada, max, team, chatId, finished } = await teamChat();
    const fill = () => ({ requestId: randomUUID(), chatId, adId: finished });
    const answers = await Promise.all([ada, max, ada, max].map((who) => fillSides(who, fill())));
    const ids = answers.flatMap((answer) => made(answer).adIds);
    await finish(team, ids[0]);
    const seen = await Promise.all([ada, max].map(async (who) => {
      const ad = (await shownAds(who, chatId)).find(({ id }) => id === finished);
      return ad?.images?.wide?.src.includes(ids[0]);
    }));
    const spent = (await used(ada.userId)) + (await used(max.userId));
    return [ids.length === 1 && spent === 2 && seen.every(Boolean), `${ids.length} started, ${spent - 1} credit taken, seen by ${seen.filter(Boolean).length}`];
  }],
  ["Chats with each other's waiting ads can be deleted at once", async () => {
    const { ada, max, team } = people();
    const chats = await Promise.all([ada, max, ada, max, ada, max].map(newChat));
    for (const { chatId } of chats) {
      for (const who of [max, ada]) made(await addMessage(who, { ...send(), chatId }, null));
    }
    const deleted = await Promise.all(chats.map(({ chatId }) => deleteChat(ada, chatId)));
    const [a, m] = [await used(ada.userId), await used(max.userId)];
    const waiting = (await Generation.where({ workspaceId: team, status: "queued" }).all()).length;
    return [deleted.every(Boolean) && a === 0 && m === 0 && waiting === 0, `${deleted.filter(Boolean).length} deleted, Ada ${a}, Max ${m}`];
  }],
  ["Sending while an admin deletes the chat never loses a credit", async () => {
    const { ada, max, chatId } = await teamChat();
    const [deleted, ...sent] = await Promise.all([
      deleteChat(ada, chatId),
      ...Array.from({ length: 4 }, () => addMessage(max, { ...send(), chatId }, null)),
    ]);
    const live = (await adsOf(max.userId)).filter((ad) => ad.status !== "failed").length;
    const m = await used(max.userId);
    return [deleted && live === 0 && m === 0, `${sent.map(problemOf).filter((answer) => answer === "no chat").length} of 4 refused, Max ${m}`];
  }],
  ["A job with the wrong space can't touch an ad", async () => {
    const { ada, max, team, chatId, messageId } = await teamChat();
    const { adIds: [waiting, running] } = made(await addMessage(max, { ...send(), chatId }, null));
    await claimAd(team, running);
    const results: unknown[] = [];
    for (const wrong of [ada.userId, max.userId, newTeam()]) {
      results.push(await claimAd(wrong, waiting));
      results.push(await completeAd(wrong, running, pictureOf(running)));
      results.push(await failAd(wrong, running, "timeout"));
      results.push((await abandonedAds(wrong, messageId)).running.length > 0);
    }
    return [!results.some(Boolean) && (await used(max.userId)) === 2, `${results.length} tries, ${results.filter(Boolean).length} worked`];
  }],
  ["A repeat from another space doesn't reveal the first chat", async () => {
    const { ada } = people();
    const input = { ...send(), variations: 2 as const };
    const photo = photoOf(ada.userId);
    const first = made(await startChat(ada, input, photo));
    const again = made(await startChat(ada, input, photo));
    const elsewhere = await startChat(personal(ada.userId), input, photo);
    return [first.chatId === again.chatId && problemOf(elsewhere) === "photo used" && (await used(ada.userId)) === 2, `the same space gets its chat, another gets "${problemOf(elsewhere)}"`];
  }],
  ["The database refuses rows with the wrong space", async () => {
    const { ada, max, team } = people();
    const { chatId } = await newChat(ada);
    const [mine] = [await newChat(personal(max.userId))];
    const row = { userId: max.userId, title: "Wrong", variations: 2 };
    const message = { chatId, userId: max.userId, prompt: "Wrong", requestId: randomUUID() };
    const found = [
      // In Ada's personal space, but made by Max.
      await refusal(() => Chat.create({ ...row, workspaceId: ada.userId })),
      // Not the space of its chat.
      await refusal(() => Message.create({ ...message, workspaceId: max.userId })),
      await refusal(() => Message.create({ ...message, workspaceId: newTeam() })),
      await refusal(() => Asset.create({ ...photoOf(max.userId), chatId, userId: max.userId, workspaceId: max.userId, kind: "upload" })),
      // A chat can't move to another space while it has rows.
      await refusal(() => Chat.where({ id: mine.chatId }).updateAndCount({ workspaceId: team })),
    ].join(", ");
    return [found === "23514, 23503, 23503, 23503, 23503", found];
  }],
];

runChecks(checks);

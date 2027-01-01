/*
 * Proves that work stays in the space it was made in, and that a team shares its chats and
 * one pool of credits, which it can't overspend or use without a plan.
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
import { PLANS } from "@/lib/plans";
import { db } from "@/prisma/db";
import {
  admin,
  adsOf,
  type Check,
  finish,
  made,
  member,
  month,
  newTeam,
  newUser,
  personal,
  photoOf,
  pictureOf,
  problemOf,
  runChecks,
  shownAds,
  used,
  withOnly,
} from "./check-kit";

const { Asset, Chat, Generation, Message, Usage } = db.orm.public;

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
    const { ada, max, eve, team } = chat;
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
    const unchanged = still?.messages.length === 2 && headline === null && (await used(team)) === 1;
    const spaces = Object.values(callers).map(({ workspaceId }) => used(workspaceId));
    const spent = (await Promise.all(spaces)).reduce((sum, one) => sum + one, 0);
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
  ["The team pays for everything in it, whoever sends", async () => {
    const { ada, max, team, chatId, finished, failed } = await teamChat();
    made(await addMessage(max, { ...send(), chatId }, null));
    made(await editAd(max, { ...send("Warmer"), chatId, adId: finished, tool: "edit" }));
    made(await retryAds(ada, { requestId: randomUUID(), adIds: [failed] }));
    made(await fillSides(max, { requestId: randomUUID(), chatId, adId: finished }));
    const own = (await used(ada.userId)) + (await used(max.userId));
    return [(await used(team)) === 6 && own === 0, `team ${await used(team)}, their own ${own}`];
  }],
  ["Spending in personal and in a team never touch each other", async () => {
    const { ada, team } = people();
    const mine = personal(ada.userId);
    const [own, shared] = [await newChat(mine), await newChat(ada)];
    made(await addMessage(mine, { ...send(), chatId: own.chatId }, null));
    await claimAd(team, shared.adIds[0]);
    await failAd(team, shared.adIds[0], "timeout");
    const before = [await used(ada.userId), await used(team)].join();
    // Nothing left in one of them leaves the other as it is.
    const { answer: answers } = await withOnly(0, ada, () =>
      Promise.all([
        addMessage(ada, { ...send(), chatId: shared.chatId }, null),
        addMessage(mine, { ...send(), chatId: own.chatId }, null),
      ]),
    );
    const found = answers.map(problemOf).join(", ");
    const after = [await used(ada.userId), await used(team)].join();
    return [before === "4,1" && found === "no credits, allowed" && after === "6,1", `${before}, then ${after}`];
  }],
  ["5 teammates who send the month's first ads at once share one row", async () => {
    const found: string[] = [];
    // Several rounds, because a race only shows when they really meet.
    for (let round = 0; round < 6; round++) {
      const team = newTeam();
      const answers = await Promise.all(
        Array.from({ length: PLANS.team.people }, async () => {
          const person = member(newUser(), team);
          const input = { ...send(), variations: 2 as const };
          return problemOf(await startChat(person, input, photoOf(person.userId)));
        }),
      );
      const rows = await Usage.where({ workspaceId: team }).all();
      const saved = answers.filter((answer) => answer === "allowed").length;
      found.push(`${saved} sets, ${rows.length} row, ${rows[0]?.used} used`);
    }
    const right = found.every((one) => one === "5 sets, 1 row, 10 used");
    return [right, [...new Set(found)].join("; ")];
  }],
  ["5 teammates who edit at once with 3 credits left get 3 versions", async () => {
    const team = newTeam();
    const chats = await Promise.all(
      Array.from({ length: PLANS.team.people }, async () => {
        const person = member(newUser(), team);
        const chat = await newChat(person);
        await finish(team, chat.adIds[0]);
        return { person, chatId: chat.chatId, adId: chat.adIds[0], tool: "edit" as const };
      }),
    );
    const { answer: answers, total } = await withOnly(3, chats[0].person, () =>
      Promise.all(chats.map(({ person, ...ad }) => editAd(person, { ...send("Warmer"), ...ad }))),
    );
    const found = answers.map(problemOf).sort().join(", ");
    return [found === "allowed, allowed, allowed, no credits, no credits" && total === PLANS.team.generations, `${found}, ${total} used`];
  }],
  ["A failed ad goes back to the pool once, also from an old month and after the plan ended", async () => {
    const { ada, max, team, chatId } = await teamChat();
    const { adIds: [now, then] } = made(await addMessage(max, { ...send(), chatId }, null));
    const old = "2020-01-01";
    await Generation.where({ id: then, workspaceId: team }).updateAndCount({ chargedMonth: old });
    await Usage.where({ workspaceId: team, month }).updateAndCount({ used: 2 });
    await Usage.create({ workspaceId: team, month: old, used: 1 });
    for (const id of [now, then]) {
      await claimAd(team, id);
      await Promise.all([1, 2, 3].map(() => failAd(team, id, "timeout")));
    }
    const after = [await used(team), await used(team, old)].join();
    // The plan is over now, so the place stays empty.
    const again = problemOf(
      await retryAds(member(max.userId, team, "no plan"), { requestId: randomUUID(), adIds: [now] }),
    );
    const own = (await used(ada.userId)) + (await used(max.userId));
    return [after === "1,0" && again === "no plan" && own === 0, `${after} used, then ${again}`];
  }],
  ["Without a plan every paid action is refused and the rest works, for an admin with Pro too", async () => {
    const { ada, max, team, chatId, messageId, finished, failed } = await teamChat();
    const unpaid = { Ada: admin(ada.userId, team, "no plan"), Max: member(max.userId, team, "no plan") };
    const rows = async () =>
      (await Promise.all([Chat, Message, Asset, Generation].map(async (table) =>
        (await (table as typeof Message).where({ workspaceId: team }).all()).length,
      ))).join();
    const before = await rows();
    const open = { chatId, adId: finished };
    const answers: string[] = [];
    const free: boolean[] = [];
    for (const who of Object.values(unpaid)) {
      const requestId = randomUUID();
      const input = { ...send(), variations: 2 as const };
      for (const answer of [
        await startChat(who, input, photoOf(who.userId)),
        await addMessage(who, { ...send(), chatId }, null),
        await addMessage(who, { ...send(), chatId }, photoOf(who.userId)),
        await editAd(who, { ...send("Warmer"), ...open, tool: "edit" }),
        await fillSides(who, { ...open, requestId }),
        await retryAds(who, { requestId, adIds: [failed] }),
      ]) answers.push(problemOf(answer));
      free.push(
        (await listChats(who)).length === 1,
        (await getChat(who, chatId)) !== null,
        (await getMessage(who, messageId)) !== null,
        await selectAd(who, open),
        await setHeadline(who, open, { text: "Bloom", tone: "dark" }),
      );
    }
    const refused = answers.filter((answer) => answer === "no plan").length;
    const same = before === (await rows()) && (await used(team)) === 1;
    return [refused === answers.length && free.every(Boolean) && same, `${refused} of ${answers.length} refused, ${free.filter(Boolean).length} of ${free.length} free ones work`];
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
  ["Deleting a chat gives the pool every waiting ad back", async () => {
    const { ada, max, team, chatId } = await teamChat();
    made(await addMessage(ada, { ...send(), chatId }, null));
    made(await addMessage(max, { ...send(), chatId }, null));
    const before = await used(team);
    await deleteChat(ada, chatId);
    return [before === 5 && (await used(team)) === 1, `${before} to ${await used(team)}`];
  }],
  ["Two teammates sending at once both get their ads", async () => {
    const { ada, max, team, chatId } = await teamChat();
    const answers = await Promise.all(
      [ada, max, ada, max].map((who) => addMessage(who, { ...send(), chatId }, null)),
    );
    const saved = answers.map(problemOf).filter((answer) => answer === "allowed").length;
    const messages = (await Message.where({ chatId }).all()).length;
    return [saved === 4 && messages === 5 && (await used(team)) === 9, `${saved} saved, ${await used(team)} used`];
  }],
  ["Two teammates retrying one ad make one, and it is paid once", async () => {
    const { ada, max, team, failed } = await teamChat();
    const answers = await Promise.all(
      [ada, max, max].map((who) => retryAds(who, { requestId: randomUUID(), adIds: [failed] })),
    );
    const started = answers.flatMap((answer) => made(answer).adIds).length;
    const spent = await used(team);
    return [started === 1 && spent === 2, `${started} started, ${spent - 1} credit taken`];
  }],
  ["Two teammates asking for one 16:9 make one, it is paid once, and both see it", async () => {
    const { ada, max, team, chatId, finished } = await teamChat();
    const fill = () => ({ requestId: randomUUID(), chatId, adId: finished });
    const answers = await Promise.all([ada, max, ada, max].map((who) => fillSides(who, fill())));
    const ids = answers.flatMap((answer) => made(answer).adIds);
    await finish(team, ids[0]);
    const seen = await Promise.all([ada, max].map(async (who) => {
      const ad = (await shownAds(who, chatId)).find(({ id }) => id === finished);
      return ad?.images?.wide?.src.includes(ids[0]);
    }));
    const spent = await used(team);
    return [ids.length === 1 && spent === 2 && seen.every(Boolean), `${ids.length} started, ${spent - 1} credit taken, seen by ${seen.filter(Boolean).length}`];
  }],
  ["Chats with each other's waiting ads can be deleted at once", async () => {
    const { ada, max, team } = people();
    const chats = await Promise.all([ada, max, ada, max, ada, max].map(newChat));
    for (const { chatId } of chats) {
      for (const who of [max, ada]) made(await addMessage(who, { ...send(), chatId }, null));
    }
    const deleted = await Promise.all(chats.map(({ chatId }) => deleteChat(ada, chatId)));
    const spent = await used(team);
    const waiting = (await Generation.where({ workspaceId: team, status: "queued" }).all()).length;
    return [deleted.every(Boolean) && spent === 0 && waiting === 0, `${deleted.filter(Boolean).length} deleted, ${spent} used`];
  }],
  ["Sending while an admin deletes the chat never loses a credit", async () => {
    const { ada, max, team, chatId } = await teamChat();
    const [deleted, ...sent] = await Promise.all([
      deleteChat(ada, chatId),
      ...Array.from({ length: 4 }, () => addMessage(max, { ...send(), chatId }, null)),
    ]);
    const live = (await adsOf(max.userId)).filter((ad) => ad.status !== "failed").length;
    const spent = await used(team);
    return [deleted && live === 0 && spent === 1, `${sent.map(problemOf).filter((answer) => answer === "no chat").length} of 4 refused, ${spent} used`];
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
    return [!results.some(Boolean) && (await used(team)) === 3, `${results.length} tries, ${results.filter(Boolean).length} worked`];
  }],
  ["A repeat from another space doesn't reveal the first chat", async () => {
    const { ada, team } = people();
    const input = { ...send(), variations: 2 as const };
    const photo = photoOf(ada.userId);
    const first = made(await startChat(ada, input, photo));
    const again = made(await startChat(ada, input, photo));
    const elsewhere = await startChat(personal(ada.userId), input, photo);
    return [first.chatId === again.chatId && problemOf(elsewhere) === "photo used" && (await used(team)) === 2 && (await used(ada.userId)) === 0, `the same space gets its chat, another gets "${problemOf(elsewhere)}"`];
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

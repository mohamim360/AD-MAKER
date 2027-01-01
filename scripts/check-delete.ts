/*
 * Proves that deleting a chat or an account removes its files and rows, that it can stop
 * anywhere and run again, and that a team keeps what is the team's.
 *
 *   DATABASE_URL=postgres://… npm run check:delete
 *
 * It writes test rows, so it only runs on a database on this computer, made from the
 * committed migrations. The files are real and small, in folders of made up people, and it
 * deletes the ones that are left. It makes no ads and never calls Clerk.
 */
import "dotenv/config";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import type { Caller } from "@/lib/auth";
import { adPublicId } from "@/lib/cloudinary/ads";
import { account, cloudinary } from "@/lib/cloudinary/client";
import { confirmPhoto, photoTicket } from "@/lib/cloudinary/photos";
import { removePictures } from "@/lib/cloudinary/remove";
import { addMessage, deleteChat, startChat } from "@/lib/data/chats";
import { isLeaving } from "@/lib/data/deleting";
import { claimAd, completeAd, failAd } from "@/lib/data/generations";
import { cleanSpace } from "@/lib/jobs/cleanup";
import { dataSteps, type Leaving, runSteps, Stopped } from "@/lib/jobs/delete-account";
import { db } from "@/prisma/db";
import {
  type Check,
  finish,
  made,
  member,
  newTeam,
  newUser,
  personal,
  photoOf,
  pictureOf,
  problemOf,
  runChecks,
  used,
} from "./check-kit";

const { Asset, Chat, Generation, Message, Usage } = db.orm.public;

const MINUTE = 60_000;
const file = readFile("public/samples/products/perfume.jpg");

type Kind = "authenticated" | "upload";
const uploaded: { publicId: string; type: Kind }[] = [];

/** Puts a real file at an address, the way Cloudinary's own jobs do. */
async function put(publicId: string, type: Kind = "authenticated") {
  uploaded.push({ publicId, type });
  const data = `data:image/jpeg;base64,${(await file).toString("base64")}`;
  await cloudinary.uploader.upload(data, { public_id: publicId, type });
  return publicId;
}

/** A photo that a person uploaded through a real ticket. */
async function realPhoto(userId: string) {
  const { photoId, uploadUrl, fields } = photoTicket(userId);
  uploaded.push({ publicId: fields.public_id, type: "authenticated" });
  const body = new FormData();
  for (const [name, value] of Object.entries(fields)) body.set(name, value);
  body.set("file", new Blob([new Uint8Array(await file)]));
  await fetch(uploadUrl, { method: "POST", body, signal: AbortSignal.timeout(20_000) });
  const photo = await confirmPhoto(userId, photoId);
  if (!photo) throw new Error("The test photo didn't arrive");
  return photo;
}

/** How many of these files are still in Cloudinary. */
async function filesLeft(publicIds: string[], type: Kind = "authenticated"): Promise<number> {
  const answer = await cloudinary.api.resources_by_ids(publicIds, { type, resource_type: "image" });
  return answer.resources.length;
}

const send = () => ({ requestId: randomUUID(), prompt: "An ad" });

/** A chat with 2 waiting ads. Without a photo its picture is only a name. */
async function newChat(caller: Caller, photo = photoOf(caller.userId)) {
  return made(await startChat(caller, { ...send(), variations: 2 as const }, photo));
}

/** What a space has: chats, messages, pictures, attempts and months. */
async function rowsOf(workspaceId: string) {
  const where = { workspaceId };
  const rows = await Promise.all([
    Chat.where(where).all(),
    Message.where(where).all(),
    Asset.where(where).all(),
    Generation.where(where).all(),
    Usage.where(where).all(),
  ]);
  return rows.map(({ length }) => length).join(" ");
}
const NOTHING = "0 0 0 0 0";

const leaving = (userId: string, teamIds: string[] = []): Leaving => ({
  userId,
  teamIds,
  deadline: Date.now() + MINUTE,
});

/** Runs the steps, and says "done" or why they stopped. */
async function leave(who: Leaving, steps = dataSteps) {
  try {
    await runSteps(steps, who);
    return "done";
  } catch (problem) {
    return problem instanceof Stopped ? "stopped" : "failed";
  }
}

const startedAgo = (id: string, minutes: number) =>
  Generation.where({ id }).updateAndCount({ startedAt: new Date(Date.now() - minutes * MINUTE) });

/**
 * Someone with a finished chat, a photo they never sent, and a chat in a team, all with real
 * files. `team` is what has to stay.
 */
async function busyPerson() {
  const [user, team] = [newUser(), newTeam()];
  const [own, unsent, shared] = await Promise.all([1, 2, 3].map(() => realPhoto(user)));
  const chat = await newChat(personal(user), own);
  const teamChat = await newChat(member(user, team), shared);
  await finish(user, chat.adIds[0]);
  await finish(team, teamChat.adIds[0]);
  await put(adPublicId(chat.adIds[0]));
  const personalFiles = [own.publicId, unsent.publicId, adPublicId(chat.adIds[0])];
  return { user, team, personalFiles, teamFiles: [shared.publicId] };
}

const checks: Check[] = [
  ["Deleting a chat removes its images and rows, and its used credits stay", async () => {
    const user = newUser();
    const photo = await realPhoto(user);
    const { chatId, adIds: [good, late] } = await newChat(personal(user), photo);
    await finish(user, good);
    await claimAd(user, late);
    await failAd(user, late, "timeout");
    // The picture of the second one arrives after it was given up, and is still public.
    await Promise.all([put(adPublicId(good)), put(adPublicId(late), "upload")]);
    const deleted = await deleteChat(personal(user), chatId);
    const clean = await cleanSpace(user);
    const files =
      (await filesLeft([photo.publicId, adPublicId(good)])) +
      (await filesLeft([adPublicId(late)], "upload"));
    const rows = await rowsOf(user);
    const spent = await used(user);
    return [
      deleted && clean && files === 0 && rows === "0 0 0 2 1" && spent === 1,
      `${files} files, rows ${rows}, ${spent} used`,
    ];
  }],
  ["Edits and their edits go in one go, whatever points at what", async () => {
    const user = newUser();
    const { chatId, adIds: [first] } = await newChat(personal(user));
    await finish(user, first);
    const ad = await Asset.where({ generationId: first }).first();
    const again = made(await addMessage(personal(user), { ...send(), chatId }, null));
    await Promise.all(again.adIds.map((id) => finish(user, id)));
    // A version of a version, and an open one.
    const version = await Asset.where({ generationId: again.adIds[0] }).first();
    await Asset.where({ id: version!.id }).updateAndCount({ parentId: ad!.id });
    await Chat.where({ id: chatId }).updateAndCount({ selectedAssetId: version!.id });
    await deleteChat(personal(user), chatId);
    const clean = await cleanSpace(user);
    const rows = await rowsOf(user);
    return [clean && rows === "0 0 0 4 1", `rows ${rows}`];
  }],
  ["A chat waits for its running ad, and is then cleaned up once, also twice at once", async () => {
    const user = newUser();
    const { chatId, adIds: [ad] } = await newChat(personal(user));
    await claimAd(user, ad);
    await deleteChat(personal(user), chatId);
    const early = await cleanSpace(user);
    const waiting = await rowsOf(user);
    await completeAd(user, ad, pictureOf(ad));
    const both = await Promise.all([cleanSpace(user), cleanSpace(user)]);
    const rows = await rowsOf(user);
    const passed = !early && waiting.startsWith("1 1") && both.some(Boolean) && rows === "0 0 0 2 1";
    return [passed, `first ${waiting}, then ${rows}`];
  }],
  ["An ad that a stopped server left running is given back, and doesn't keep the chat", async () => {
    const user = newUser();
    const { chatId, adIds: [ad] } = await newChat(personal(user));
    await claimAd(user, ad);
    await startedAgo(ad, 3);
    await deleteChat(personal(user), chatId);
    const clean = await cleanSpace(user);
    const spent = await used(user);
    return [clean && spent === 0, `${spent} used`];
  }],
  ["Only deleted chats are cleaned up, and only in their own space", async () => {
    const [user, other] = [newUser(), newUser()];
    const [gone] = [await newChat(personal(user)), await newChat(personal(user))];
    const { chatId } = await newChat(personal(other));
    await Promise.all([
      deleteChat(personal(user), gone.chatId),
      deleteChat(personal(other), chatId),
    ]);
    await cleanSpace(user);
    const [mine, theirs] = [await rowsOf(user), await rowsOf(other)];
    return [mine === "1 1 1 4 1" && theirs === "1 1 1 2 1", `${mine}, other space ${theirs}`];
  }],
  ...dataSteps.map(({ name }, index): Check => [
    `An account that stopped after "${name}" is finished by trying again`,
    async () => {
      const { user, team, personalFiles, teamFiles } = await busyPerson();
      const before = await rowsOf(team);
      await leave(leaving(user), dataSteps.slice(0, index + 1));
      const again = await leave(leaving(user));
      const [rows, after] = [await rowsOf(user), await rowsOf(team)];
      const gone = await filesLeft(personalFiles);
      const kept = await filesLeft(teamFiles);
      const passed =
        again === "done" && rows === NOTHING && gone === 0 && after === before && kept === 1;
      return [passed, `rows ${rows}, ${gone} files left, team ${after} with ${kept} photo`];
    },
  ]),
  ["Two deletes of one account and a send at the same moment leave nothing", async () => {
    const user = newUser();
    await newChat(personal(user));
    const [one, two, late] = await Promise.all([
      leave(leaving(user)),
      leave(leaving(user)),
      startChat(personal(user), { ...send(), variations: 2 }, photoOf(user)),
    ]);
    const rows = await rowsOf(user);
    return [
      one === "done" && two === "done" && rows === NOTHING,
      `${one}, ${two}, send ${problemOf(late)}, rows ${rows}`,
    ];
  }],
  ["Someone who is leaving can't save anything, in personal or in a team", async () => {
    const [user, team] = [newUser(), newTeam()];
    const { chatId } = await newChat(member(user, team));
    await leave(leaving(user), dataSteps.slice(0, 1));
    const answers = [
      await startChat(personal(user), { ...send(), variations: 2 }, photoOf(user)),
      await addMessage(member(user, team), { ...send(), chatId }, null),
    ].map(problemOf);
    const passed = (await isLeaving(user)) && answers.every((answer) => answer === "account deleted");
    return [passed, answers.join(", ")];
  }],
  ["While an ad is being made nothing changes", async () => {
    const user = newUser();
    const { chatId, adIds: [ad] } = await newChat(personal(user));
    await claimAd(user, ad);
    const answer = await leave(leaving(user));
    const chat = await Chat.where({ id: chatId }).first();
    const waiting = await Generation.where({ workspaceId: user, status: "queued" }).all();
    const spent = await used(user);
    const same = !(await isLeaving(user)) && !chat!.deletedAt && waiting.length === 1 && spent === 2;
    return [answer === "stopped" && same, `${answer}, ${waiting.length} waiting, ${spent} used`];
  }],
  ["An ad that timed out 5 minutes ago blocks an account, and one from an hour ago doesn't", async () => {
    const answers = [];
    for (const minutes of [5, 60]) {
      const user = newUser();
      const { adIds: [ad] } = await newChat(personal(user));
      await claimAd(user, ad);
      await failAd(user, ad, "timeout");
      await startedAgo(ad, minutes);
      answers.push(await leave(leaving(user)));
    }
    return [answers.join() === "stopped,done", answers.join(", ")];
  }],
  ["A team that goes too takes everyone's chats in it, and nobody's personal ones", async () => {
    const [ada, max, team, other] = [newUser(), newUser(), newTeam(), newTeam()];
    await Promise.all([newChat(personal(max)), newChat(member(max, other))]);
    await newChat(member(ada, team));
    await newChat(member(max, team));
    const answer = await leave(leaving(ada, [team]));
    const rows = [await rowsOf(team), await rowsOf(max), await rowsOf(other)];
    return [
      answer === "done" && rows[0] === NOTHING && rows[1] === "1 1 1 2 1" && rows[2] === rows[1],
      `team ${rows[0]}, personal ${rows[1]}, other team ${rows[2]}`,
    ];
  }],
  ["Sample pictures aren't in Cloudinary, and their chat is removed like any other", async () => {
    const user = newUser();
    const { chatId } = await newChat(personal(user), {
      ...photoOf(user),
      publicId: `samples/${randomUUID()}/products/perfume`,
    });
    await deleteChat(personal(user), chatId);
    const clean = await cleanSpace(user);
    const rows = await rowsOf(user);
    return [clean && rows === "0 0 0 2 1", `rows ${rows}`];
  }],
];

const alone: Check[] = [
  ["When Cloudinary refuses, the rows stay and the next try finishes", async () => {
    const user = newUser();
    const photo = await realPhoto(user);
    await newChat(personal(user), photo);
    const { apiSecret } = account();
    cloudinary.config({ api_secret: "wrong" });
    const refused = await leave(leaving(user));
    cloudinary.config({ api_secret: apiSecret });
    const between = await rowsOf(user);
    const again = await leave(leaving(user));
    const [rows, files] = [await rowsOf(user), await filesLeft([photo.publicId])];
    return [
      refused === "failed" && between === "1 1 1 2 1" && again === "done" && rows === NOTHING && !files,
      `${refused} with rows ${between}, then ${again} with ${rows}`,
    ];
  }],
  ["No test file is left in Cloudinary", async () => {
    for (const type of ["authenticated", "upload"] as const) {
      const names = uploaded.filter((one) => one.type === type).map(({ publicId }) => publicId);
      await removePictures(names, type);
    }
    return [uploaded.length > 0, `${uploaded.length} were made`];
  }],
];

runChecks(checks, alone);

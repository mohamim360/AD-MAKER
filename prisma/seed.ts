/*
 * Adds the five sample chats to one account, one for each state an ad can be in.
 *
 *   npx tsx prisma/seed.ts <Clerk user id>
 *
 * For development only. Running it again changes nothing, because every id is worked
 * out from the user's id.
 */
import "dotenv/config";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { db, type Tx } from "./db";

type Status = "queued" | "running" | "succeeded" | "failed";

type SampleMessage = { prompt: string; at: Date; withPhoto?: boolean; ads?: Status[] };

type SampleChat = {
  /** Also the name of its pictures in `public/samples`. */
  product: string;
  title: string;
  variations: number;
  /** The place of the ad that is open. */
  open?: number;
  messages: SampleMessage[];
};

const framings = ["full", "close", "low"];

/** Today at 10:24, or a little while ago if it is still early. */
function thisMorning() {
  const now = Date.now();
  const morning = new Date(now).setHours(10, 24, 0, 0);
  return new Date(morning < now ? morning : now - 5 * 60_000);
}

const today = thisMorning();
const aMinuteLater = new Date(today.getTime() + 60_000);
const october = (day: number) => new Date(2026, 9, day, 15, 10);

const samples: SampleChat[] = [
  {
    product: "perfume",
    title: "Perfume Campaign",
    variations: 3,
    open: 1,
    messages: [
      {
        prompt: "Create a luxury perfume campaign for our new fragrance.",
        at: today,
        withPhoto: true,
      },
      {
        prompt:
          "Luxurious, modern, minimal. Use soft light, flower elements, and an elegant headline.",
        at: aMinuteLater,
        ads: ["succeeded", "succeeded", "succeeded"],
      },
    ],
  },
  {
    product: "sneaker",
    title: "Sneaker Launch",
    variations: 3,
    messages: [
      {
        prompt: "Launch ad for our new running shoe. Fast, bright, city at dawn.",
        at: october(26),
        withPhoto: true,
        ads: ["running", "running", "queued"],
      },
    ],
  },
  {
    product: "headphones",
    title: "Headphone Ad",
    variations: 2,
    messages: [
      {
        prompt: "Studio shot of our headphones on brushed steel.",
        at: october(25),
        withPhoto: true,
        ads: ["failed", "failed"],
      },
    ],
  },
  {
    product: "skincare",
    title: "Skincare Product",
    variations: 3,
    messages: [
      {
        prompt: "Calm, clean ad for our night cream. Stone and water.",
        at: october(24),
        withPhoto: true,
        ads: ["queued", "queued", "queued"],
      },
    ],
  },
  {
    product: "coffee",
    title: "Coffee Brand",
    variations: 2,
    messages: [
      { prompt: "We need an ad for our travel mug.", at: october(22), withPhoto: true },
    ],
  },
];

/** The same UUID every time for the same user and name. */
function idFor(userId: string, name: string) {
  const hex = createHash("sha256").update(`${userId}/${name}`).digest("hex");
  const parts = [hex.slice(0, 8), hex.slice(8, 12), `4${hex.slice(13, 16)}`];
  return [...parts, `a${hex.slice(17, 20)}`, hex.slice(20, 32)].join("-");
}

/** Cloudinary's fingerprint is the file's MD5, so the samples use the same. */
async function fingerprintOf(product: string) {
  const file = await readFile(`public/samples/products/${product}.jpg`);
  return createHash("md5").update(file).digest("hex");
}

/** What an attempt has besides its status. */
function progressOf(status: Status, at: Date) {
  if (status === "queued") return {};
  const started = { model: "sample", startedAt: at };
  if (status === "running") return started;
  const finished = { ...started, finishedAt: new Date(at.getTime() + 30_000) };
  return status === "failed"
    ? { ...finished, failureReason: "service_error" as const }
    : finished;
}

/** True when a sample is there, or was. A deleted chat leaves its attempts as receipts. */
async function wasAdded(tx: Tx, userId: string, { product, messages }: SampleChat) {
  const { Chat, Generation } = tx.orm.public;
  if (await Chat.where({ id: idFor(userId, `${product}/chat`), userId }).first()) return true;
  const place = messages.findIndex(({ ads }) => ads?.length) + 1;
  const firstAttempt = idFor(userId, `${product}/attempt-${place}-1`);
  return (await Generation.where({ id: firstAttempt }).first()) !== null;
}

async function addChat(tx: Tx, userId: string, sample: SampleChat) {
  const { Asset, Chat, Generation, Message, Usage } = tx.orm.public;
  const { product, title, variations, open, messages } = sample;
  const id = (name: string) => idFor(userId, `${product}/${name}`);
  const chatId = id("chat");
  const photoId = id("photo");
  const createdAt = messages[0].at;

  await Chat.create({
    id: chatId,
    userId,
    workspaceId: userId,
    title,
    variations,
    createdAt,
    lastMessageAt: messages[messages.length - 1].at,
  });
  await Asset.create({
    id: photoId,
    userId,
    workspaceId: userId,
    chatId,
    kind: "upload",
    publicId: `samples/${photoId}/products/${product}`,
    cloudinaryId: "sample",
    fingerprint: await fingerprintOf(product),
    width: 512,
    height: 512,
    format: "jpg",
    createdAt,
  });

  for (const [index, { prompt, at, withPhoto, ads = [] }] of messages.entries()) {
    const messageId = id(`message-${index + 1}`);
    const requestId = id(`request-${index + 1}`);
    const month = `${at.toISOString().slice(0, 7)}-01`;
    await Message.create({
      id: messageId,
      chatId,
      userId,
      workspaceId: userId,
      prompt,
      photoAssetId: withPhoto ? photoId : null,
      requestId,
      createdAt: at,
    });

    for (const [place, status] of ads.entries()) {
      const position = place + 1;
      const generationId = id(`attempt-${index + 1}-${position}`);
      await Generation.create({
        id: generationId,
        userId,
        workspaceId: userId,
        chatId,
        messageId,
        sourceAssetId: photoId,
        action: "generate",
        position,
        status,
        cost: 1,
        chargedMonth: month,
        idempotencyKey: `${requestId}:${position}`,
        createdAt: at,
        ...progressOf(status, at),
      });
      if (status !== "succeeded") continue;
      const adId = id(`ad-${index + 1}-${position}`);
      await Asset.create({
        id: adId,
        userId,
        workspaceId: userId,
        chatId,
        kind: "generated",
        parentId: photoId,
        generationId,
        publicId: `samples/${adId}/ads/${product}-${framings[place % framings.length]}`,
        cloudinaryId: "sample",
        width: 864,
        height: 1080,
        format: "jpg",
        createdAt: at,
      });
      if (open === position) {
        await Chat.where({ id: chatId, userId }).updateFirst({ selectedAssetId: adId });
      }
    }

    // A failed attempt was refunded, so it was never spent.
    const spent = ads.filter((status) => status !== "failed").length;
    if (!spent) continue;
    const space = { workspaceId: userId, month };
    const added = await Usage.where(space).updateAndCount((usage, { fns }) => ({
      used: fns.add(usage.used, spent),
    }));
    if (!added) await Usage.create({ ...space, used: spent });
  }
}

async function main() {
  const userId = process.argv[2];
  if (!/^user_\w+$/.test(userId ?? "")) {
    throw new Error("Say whose account: npx tsx prisma/seed.ts user_…");
  }
  if (!process.env.CLERK_SECRET_KEY?.startsWith("sk_test_")) {
    throw new Error("Samples are for development. This .env has no Clerk test key.");
  }

  const added = await db.transaction(async (tx) => {
    const { User } = tx.orm.public;
    if (!(await User.where({ id: userId }).first())) await User.create({ id: userId });
    const names: string[] = [];
    for (const sample of samples) {
      if (await wasAdded(tx, userId, sample)) continue;
      await addChat(tx, userId, sample);
      names.push(sample.title);
    }
    return names;
  });
  console.log(added.length ? `Added ${added.join(", ")}.` : "The samples were added before.");
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => db.close());

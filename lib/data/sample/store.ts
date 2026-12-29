import "server-only";
import { notFound } from "next/navigation";
import type {
  EditAdInput,
  GenerateAdsInput,
  RetryAdInput,
  SelectAdInput,
  StartChatInput,
} from "@/lib/studio/schemas";
import type { Account, Ad, AdStatus, Chat, ChatSummary, Message } from "../types";
import { adPhoto, type Product, productFrom } from "./photos";
import { seedChats } from "./seed";

/*
 * Sample data, kept in memory and lost on restart. Delete this folder and
 * `public/samples` when the database arrives. It makes no images: a new ad only
 * plays its states on a timer and ends as a sample photo, so nothing here says
 * how the real flow behaves.
 *
 * Every user has their own chats. Production answers "not found", because these
 * ads would look like real ones there.
 */

const WAIT_MS = 3_000;
const FIRST_AD_MS = 4_000;
const NEXT_AD_MS = 1_300;

export type SampleAd = {
  id: string;
  /** Which framing of the product's ad it ends as. */
  framing: number;
  /** A fixed status, or times that the status is worked out from on every read. */
  status:
    | AdStatus
    | { startsAt: number; endsAt: number; ends: "succeeded" | "failed" };
};

export type SampleMessage = {
  id: string;
  author: "user" | "assistant";
  /** Fixed text, or what the message is making, and the text then follows its ads. */
  text: string | { making: "set" | "edit" };
  photoUrl: string | null;
  createdAt: number;
  ads: SampleAd[];
};

export type SampleChat = {
  id: string;
  title: string;
  /** Picks the sample ads this chat ends with. */
  product: Product;
  photoUrl: string | null;
  variations: number;
  selectedAdId: string | null;
  updatedAt: number;
  messages: SampleMessage[];
};

type UserStore = {
  chats: Map<string, SampleChat>;
  /** What each `requestId` already returned. */
  results: Map<string, string | boolean>;
};

// On `globalThis`, because pages and route handlers can load this file separately.
const shared = globalThis as { admakerSampleUsers?: Map<string, UserStore> };

function storeOf(userId: string): UserStore {
  if (process.env.NODE_ENV !== "development") notFound();
  shared.admakerSampleUsers ??= new Map();
  let store = shared.admakerSampleUsers.get(userId);
  if (!store) {
    store = {
      chats: new Map(seedChats(Date.now()).map((chat) => [chat.id, chat])),
      results: new Map(),
    };
    shared.admakerSampleUsers.set(userId, store);
  }
  return store;
}

function chatsOf(userId: string) {
  return [...storeOf(userId).chats.values()];
}

function findChat(userId: string, chatId: string) {
  return storeOf(userId).chats.get(chatId);
}

function once<Result extends string | boolean>(
  userId: string,
  requestId: string,
  run: () => Result,
): Result {
  const { results } = storeOf(userId);
  const earlier = results.get(requestId);
  if (earlier !== undefined) return earlier as Result;
  const result = run();
  results.set(requestId, result);
  return result;
}

function statusOf({ status }: SampleAd): AdStatus {
  if (typeof status === "string") return status;
  const now = Date.now();
  if (now < status.startsAt) return "queued";
  return now < status.endsAt ? "running" : status.ends;
}

function toAd(ad: SampleAd, product: Product): Ad {
  const status = statusOf(ad);
  const photo = adPhoto(product, ad.framing);
  const image = (src: string) => ({ src, downloadUrl: src });
  return {
    id: ad.id,
    status,
    images:
      status === "succeeded"
        ? {
            square: image(photo.square),
            portrait: image(photo.portrait),
            wide: image(photo.wide),
          }
        : null,
  };
}

function textFor(making: "set" | "edit", ads: Ad[]) {
  const done = ads.filter((ad) => ad.status === "succeeded").length;
  const failed = ads.filter((ad) => ad.status === "failed").length;
  if (done + failed < ads.length) {
    return making === "edit" ? "Working on your edit." : `Making ${ads.length} ads.`;
  }
  if (making === "edit") return done ? "Here’s your edit." : "That edit didn’t work.";
  if (!done) return "None of these worked. Try again.";
  const made = done === 1 ? "Here’s 1 ad concept." : `Here are ${done} ad concepts.`;
  return failed ? `${made} ${failed} didn’t work.` : made;
}

function toMessage(message: SampleMessage, product: Product): Message {
  const ads = message.ads.map((ad) => toAd(ad, product));
  return {
    id: message.id,
    author: message.author,
    text:
      typeof message.text === "string"
        ? message.text
        : textFor(message.text.making, ads),
    photoUrl: message.photoUrl,
    createdAt: new Date(message.createdAt).toISOString(),
    ads,
  };
}

/** A prompt with the word "fail" makes the first ad fail, to try that state. */
function newAds(count: number, prompt: string, firstFraming = 0): SampleAd[] {
  const startsAt = Date.now() + WAIT_MS;
  return Array.from({ length: count }, (_, index) => ({
    id: crypto.randomUUID(),
    framing: firstFraming + index,
    status: {
      startsAt,
      endsAt: startsAt + FIRST_AD_MS + index * NEXT_AD_MS,
      ends: index === 0 && /\bfail\b/i.test(prompt) ? "failed" : "succeeded",
    },
  }));
}

function addTurn(
  chat: SampleChat,
  prompt: string,
  photoUrl: string | null,
  making: "set" | "edit",
  ads: SampleAd[],
) {
  const now = Date.now();
  chat.messages.push(
    { id: crypto.randomUUID(), author: "user", text: prompt, photoUrl, createdAt: now, ads: [] },
    {
      id: crypto.randomUUID(),
      author: "assistant",
      text: { making },
      photoUrl: null,
      createdAt: now,
      ads,
    },
  );
  chat.selectedAdId = null;
  chat.updatedAt = now;
}

function titleFrom(prompt: string) {
  const line = prompt.replace(/\s+/g, " ");
  if (line.length <= 40) return line;
  return `${line.slice(0, 40).replace(/\s+\S*$/, "")}…`;
}

export function getAccount(userId: string): Account {
  storeOf(userId);
  return { credits: 240, maxVariations: 4 };
}

export function listChats(userId: string): ChatSummary[] {
  return chatsOf(userId)
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .map((chat) => ({
      id: chat.id,
      title: chat.title,
      thumbnailUrl: chat.photoUrl,
      updatedAt: new Date(chat.updatedAt).toISOString(),
    }));
}

export function getChat(userId: string, chatId: string): Chat | null {
  const chat = findChat(userId, chatId);
  if (!chat) return null;
  return {
    id: chat.id,
    title: chat.title,
    variations: chat.variations,
    selectedAdId: chat.selectedAdId,
    messages: chat.messages.map((message) => toMessage(message, chat.product)),
  };
}

export function getMessage(userId: string, messageId: string): Message | null {
  for (const chat of chatsOf(userId)) {
    const message = chat.messages.find((item) => item.id === messageId);
    if (message) return toMessage(message, chat.product);
  }
  return null;
}

export function startChat(userId: string, input: StartChatInput): string {
  return once(userId, input.requestId, () => {
    const chat: SampleChat = {
      id: crypto.randomUUID(),
      title: titleFrom(input.prompt),
      product: productFrom(input.prompt),
      photoUrl: input.photoRef,
      variations: input.variations,
      selectedAdId: null,
      updatedAt: Date.now(),
      messages: [],
    };
    addTurn(chat, input.prompt, input.photoRef, "set", newAds(input.variations, input.prompt));
    storeOf(userId).chats.set(chat.id, chat);
    return chat.id;
  });
}

export function generateAds(userId: string, input: GenerateAdsInput): boolean {
  return once(userId, input.requestId, () => {
    const chat = findChat(userId, input.chatId);
    if (!chat) return false;
    if (input.photoRef) chat.photoUrl = input.photoRef;
    addTurn(chat, input.prompt, input.photoRef, "set", newAds(chat.variations, input.prompt));
    return true;
  });
}

export function editAd(userId: string, input: EditAdInput): boolean {
  return once(userId, input.requestId, () => {
    const chat = findChat(userId, input.chatId);
    const source = chat?.messages
      .flatMap((message) => message.ads)
      .find((ad) => ad.id === input.adId);
    if (!chat || !source || statusOf(source) !== "succeeded") return false;
    const ads = newAds(1, input.prompt, source.framing + 1);
    addTurn(chat, input.prompt, null, "edit", ads);
    return true;
  });
}

export function retryAd(userId: string, input: RetryAdInput): boolean {
  return once(userId, input.requestId, () => {
    for (const chat of chatsOf(userId)) {
      for (const message of chat.messages) {
        const index = message.ads.findIndex((ad) => ad.id === input.adId);
        if (index === -1) continue;
        const failed = message.ads[index];
        if (statusOf(failed) !== "failed") return false;
        const [fresh] = newAds(1, "");
        message.ads[index] = { ...fresh, framing: failed.framing };
        message.text = { making: message.ads.length > 1 ? "set" : "edit" };
        return true;
      }
    }
    return false;
  });
}

export function selectAd(userId: string, input: SelectAdInput): boolean {
  const chat = findChat(userId, input.chatId);
  const ad = chat?.messages
    .flatMap((message) => message.ads)
    .find((item) => item.id === input.adId);
  if (!chat || !ad || statusOf(ad) !== "succeeded") return false;
  chat.selectedAdId = ad.id;
  return true;
}

export function deleteChat(userId: string, chatId: string): boolean {
  return storeOf(userId).chats.delete(chatId);
}

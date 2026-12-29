import "server-only";
import { connection } from "next/server";
import type {
  EditAdInput,
  GenerateAdsInput,
  RetryAdInput,
  SelectAdInput,
  StartChatInput,
} from "@/lib/studio/schemas";
import * as sample from "./sample/store";
import type { Account, Chat, ChatSummary, Message } from "./types";

/*
 * Every read and write the studio makes. Today it answers from the sample store.
 * The database replaces the function bodies and keeps the signatures, so no page,
 * action or component changes.
 *
 * Rules that must survive the swap:
 * - `userId` comes first, and someone else's data looks the same as missing data.
 * - A repeated `requestId` returns the first result and does nothing else.
 * - An edit or a retry makes a new ad. A finished ad never changes.
 *
 * The reads wait for `connection()`, because the sample store works out each ad's
 * state from the clock, and Next.js may otherwise render that ahead of the visit.
 */

export async function getAccount(userId: string): Promise<Account> {
  await connection();
  return sample.getAccount(userId);
}

/** Newest first. */
export async function listChats(userId: string): Promise<ChatSummary[]> {
  await connection();
  return sample.listChats(userId);
}

export async function getChat(userId: string, chatId: string): Promise<Chat | null> {
  await connection();
  return sample.getChat(userId, chatId);
}

export async function getMessage(
  userId: string,
  messageId: string,
): Promise<Message | null> {
  await connection();
  return sample.getMessage(userId, messageId);
}

/** Returns the id of the new chat. */
export async function startChat(
  userId: string,
  input: StartChatInput,
): Promise<string> {
  return sample.startChat(userId, input);
}

/** Adds a new set of ads. False if the chat is missing. */
export async function generateAds(
  userId: string,
  input: GenerateAdsInput,
): Promise<boolean> {
  return sample.generateAds(userId, input);
}

/** Makes one new ad from a finished one. False if that ad is missing or not finished. */
export async function editAd(userId: string, input: EditAdInput): Promise<boolean> {
  return sample.editAd(userId, input);
}

/** Puts a new ad in the place of a failed one. False if there is no such failed ad. */
export async function retryAd(userId: string, input: RetryAdInput): Promise<boolean> {
  return sample.retryAd(userId, input);
}

/** Remembers which finished ad is open. False if it is missing or not finished. */
export async function selectAd(userId: string, input: SelectAdInput): Promise<boolean> {
  return sample.selectAd(userId, input);
}

/** False if the chat is missing. */
export async function deleteChat(userId: string, chatId: string): Promise<boolean> {
  return sample.deleteChat(userId, chatId);
}

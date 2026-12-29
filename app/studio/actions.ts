"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import type { z } from "zod";
import { requireUserId } from "@/lib/auth";
import * as chats from "@/lib/data/chats";
import {
  type DeleteChatInput,
  deleteChatSchema,
  type EditAdInput,
  editAdSchema,
  type GenerateAdsInput,
  generateAdsSchema,
  type RetryAdInput,
  retryAdSchema,
  type SelectAdInput,
  selectAdSchema,
  type StartChatInput,
  startChatSchema,
} from "@/lib/studio/schemas";

export type ActionResult = { error: string | null };

const ok: ActionResult = { error: null };

function invalid(error: z.ZodError): ActionResult {
  return { error: error.issues[0]?.message ?? "Something is missing." };
}

/*
 * The next four make ads. They need uploads and real image generation, so until those
 * exist they check the request, save nothing and charge nothing.
 */
const notConnected: ActionResult = { error: "Making new ads isn’t connected yet." };

export async function startChat(input: StartChatInput): Promise<ActionResult> {
  await requireUserId();
  const parsed = startChatSchema.safeParse(input);
  return parsed.success ? notConnected : invalid(parsed.error);
}

export async function generateAds(input: GenerateAdsInput): Promise<ActionResult> {
  await requireUserId();
  const parsed = generateAdsSchema.safeParse(input);
  return parsed.success ? notConnected : invalid(parsed.error);
}

export async function editAd(input: EditAdInput): Promise<ActionResult> {
  await requireUserId();
  const parsed = editAdSchema.safeParse(input);
  return parsed.success ? notConnected : invalid(parsed.error);
}

export async function retryAd(input: RetryAdInput): Promise<ActionResult> {
  await requireUserId();
  const parsed = retryAdSchema.safeParse(input);
  return parsed.success ? notConnected : invalid(parsed.error);
}

/** Only remembers the choice, so the page is not rendered again. */
export async function selectAd(input: SelectAdInput): Promise<ActionResult> {
  const userId = await requireUserId();
  const parsed = selectAdSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  await chats.selectAd(userId, parsed.data);
  return ok;
}

export async function deleteChat(input: DeleteChatInput): Promise<ActionResult> {
  const userId = await requireUserId();
  const parsed = deleteChatSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  await chats.deleteChat(userId, parsed.data.chatId);
  refresh();
  if (parsed.data.openChatId === parsed.data.chatId) redirect("/studio");
  return ok;
}

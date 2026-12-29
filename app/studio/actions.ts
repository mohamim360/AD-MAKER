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

export async function startChat(input: StartChatInput): Promise<ActionResult> {
  const userId = await requireUserId();
  const parsed = startChatSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { maxVariations } = await chats.getAccount(userId);
  if (parsed.data.variations > maxVariations) {
    return { error: `Your plan makes up to ${maxVariations} variations.` };
  }
  const chatId = await chats.startChat(userId, parsed.data);
  refresh();
  redirect(`/studio/${chatId}`);
}

export async function generateAds(input: GenerateAdsInput): Promise<ActionResult> {
  const userId = await requireUserId();
  const parsed = generateAdsSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  if (!(await chats.generateAds(userId, parsed.data))) {
    return { error: "This chat is gone. Start a new one." };
  }
  refresh();
  return ok;
}

export async function editAd(input: EditAdInput): Promise<ActionResult> {
  const userId = await requireUserId();
  const parsed = editAdSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  if (!(await chats.editAd(userId, parsed.data))) {
    return { error: "Pick a finished ad to edit." };
  }
  refresh();
  return ok;
}

export async function retryAd(input: RetryAdInput): Promise<ActionResult> {
  const userId = await requireUserId();
  const parsed = retryAdSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  if (!(await chats.retryAd(userId, parsed.data))) {
    return { error: "This ad can’t be tried again." };
  }
  refresh();
  return ok;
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

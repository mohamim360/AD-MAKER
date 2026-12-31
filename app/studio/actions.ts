"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import type { z } from "zod";
import { requireUserId } from "@/lib/auth";
import {
  type ConfirmedPhoto,
  confirmPhoto,
  type PhotoTicket,
  photoTicket,
} from "@/lib/cloudinary/photos";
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

const problems: Record<chats.SaveProblem, string> = {
  "no chat": "We can’t find that chat.",
  "photo used": "That photo is already in a chat. Add it again.",
  "account deleted": "This account was deleted.",
};

/** Lets the browser upload one photo, to a private address that only the server picks. */
export async function signUpload(): Promise<PhotoTicket> {
  const userId = await requireUserId();
  return photoTicket(userId);
}

/** Asks Cloudinary if the photo is there and is this user's. */
async function checkPhoto(
  userId: string,
  photoId: string,
): Promise<{ photo: ConfirmedPhoto } | { error: string }> {
  try {
    const photo = await confirmPhoto(userId, photoId);
    // Missing and someone else's look the same.
    return photo ? { photo } : { error: "We can’t find that photo. Add it again." };
  } catch (problem) {
    console.error(problem);
    return { error: "We couldn’t check your photo. Try again." };
  }
}

/*
 * The next two save what the user sent. Real image generation doesn't exist yet, so they
 * start no ads and charge nothing.
 */

export async function startChat(input: StartChatInput): Promise<ActionResult> {
  const userId = await requireUserId();
  const parsed = startChatSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { photoId, ...message } = parsed.data;

  const [{ maxVariations }, checked] = await Promise.all([
    chats.getAccount(userId),
    checkPhoto(userId, photoId),
  ]);
  if (message.variations > maxVariations) {
    return { error: `Your plan makes up to ${maxVariations} ads at a time.` };
  }
  if ("error" in checked) return checked;

  const saved = await chats.startChat(userId, message, checked.photo);
  if ("problem" in saved) return { error: problems[saved.problem] };
  refresh();
  redirect(`/studio/${saved.chatId}`);
}

export async function generateAds(input: GenerateAdsInput): Promise<ActionResult> {
  const userId = await requireUserId();
  const parsed = generateAdsSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { photoId, ...message } = parsed.data;

  const checked = photoId ? await checkPhoto(userId, photoId) : { photo: null };
  if ("error" in checked) return checked;

  const saved = await chats.addMessage(userId, message, checked.photo);
  if ("problem" in saved) return { error: problems[saved.problem] };
  refresh();
  return ok;
}

/** The next two need real image generation, so they save nothing and charge nothing. */
const notConnected: ActionResult = { error: "Making new ads isn’t connected yet." };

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

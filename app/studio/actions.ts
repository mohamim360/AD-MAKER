"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import type { z } from "zod";
import { requireCaller, requireUserId } from "@/lib/auth";
import { canDraw } from "@/lib/cloudinary/ad-urls";
import {
  type ConfirmedPhoto,
  confirmPhoto,
  type PhotoTicket,
  photoTicket,
} from "@/lib/cloudinary/photos";
import * as chats from "@/lib/data/chats";
import * as generations from "@/lib/data/generations";
import type { SaveProblem } from "@/lib/data/ledger";
import { runAds } from "@/lib/jobs/ads";
import { cleanSpaceLater } from "@/lib/jobs/cleanup";
import {
  type DeleteChatInput,
  deleteChatSchema,
  type EditAdInput,
  editAdSchema,
  type FillSidesInput,
  fillSidesSchema,
  type GenerateAdsInput,
  generateAdsSchema,
  type RetryAdsInput,
  retryAdsSchema,
  type SelectAdInput,
  selectAdSchema,
  type SetHeadlineInput,
  setHeadlineSchema,
  type StartChatInput,
  startChatSchema,
} from "@/lib/studio/schemas";

export type ActionResult = { error: string | null };

const ok: ActionResult = { error: null };

function invalid(error: z.ZodError): ActionResult {
  return { error: error.issues[0]?.message ?? "Something is missing." };
}

const problems = {
  "no chat": "We can’t find that chat.",
  "no photo": "This sample has no photo to work from. Add your own product photo.",
  "no ad": "We can’t find that ad.",
  "sample ad": "This is a sample picture. Make an ad from your own photo to edit it.",
  "photo used": "That photo is already in a chat. Add it again.",
  "account deleted": "This account is being deleted. Finish it on your profile.",
  "no plan": "This team needs a plan to make ads.",
};

function refused(answer: SaveProblem): ActionResult {
  if (answer.problem !== "no credits") return { error: problems[answer.problem] };
  const { needed, left } = answer;
  const generations = needed === 1 ? "1 generation" : `${needed} generations`;
  const isLeft = left === 1 ? "1 is" : left ? `${left} are` : "none are";
  return { error: `This needs ${generations}, and ${isLeft} left this month.` };
}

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
 * The next five save and charge first. The ads are made after the answer is sent, and the
 * studio asks about them until they are finished.
 */

export async function startChat(input: StartChatInput): Promise<ActionResult> {
  const caller = await requireCaller();
  const parsed = startChatSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { photoId, workspaceId, ...message } = parsed.data;
  // Every other action names a chat, and a chat from another space is simply not found.
  if (workspaceId !== caller.workspaceId) {
    return { error: "You switched teams in another tab. Reload this page." };
  }
  const { plan, variations } = caller.allowed;
  if (!plan) return refused({ problem: "no plan" });
  if (message.variations > variations) {
    return { error: `Your plan makes up to ${variations} ads at a time.` };
  }

  const checked = await checkPhoto(caller.userId, photoId);
  if ("error" in checked) return checked;

  const saved = await chats.startChat(caller, message, checked.photo);
  if ("problem" in saved) return refused(saved);
  after(() => runAds(caller.workspaceId, saved.adIds));
  refresh();
  redirect(`/studio/${saved.chatId}`);
}

export async function generateAds(input: GenerateAdsInput): Promise<ActionResult> {
  const caller = await requireCaller();
  const parsed = generateAdsSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { photoId, ...message } = parsed.data;
  // The charge refuses this too. Here it saves asking Cloudinary about the photo.
  if (!caller.allowed.plan) return refused({ problem: "no plan" });

  const checked = photoId ? await checkPhoto(caller.userId, photoId) : { photo: null };
  if ("error" in checked) return checked;

  const saved = await chats.addMessage(caller, message, checked.photo);
  if ("problem" in saved) return refused(saved);
  after(() => runAds(caller.workspaceId, saved.adIds));
  refresh();
  return ok;
}

/** A new version of a finished ad. */
export async function editAd(input: EditAdInput): Promise<ActionResult> {
  const caller = await requireCaller();
  const parsed = editAdSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  const saved = await chats.editAd(caller, parsed.data);
  if ("problem" in saved) return refused(saved);
  after(() => runAds(caller.workspaceId, saved.adIds));
  refresh();
  return ok;
}

/** New ads in the places of failed ones. */
export async function retryAds(input: RetryAdsInput): Promise<ActionResult> {
  const caller = await requireCaller();
  const parsed = retryAdsSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  const saved = await generations.retryAds(caller, parsed.data);
  if ("problem" in saved) return refused(saved);
  after(() => runAds(caller.workspaceId, saved.adIds));
  refresh();
  return ok;
}

/** The 16:9 of a finished ad. It is made once, and everyone in the space can use it. */
export async function fillSides(input: FillSidesInput): Promise<ActionResult> {
  const caller = await requireCaller();
  const parsed = fillSidesSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  const saved = await chats.fillSides(caller, parsed.data);
  if ("problem" in saved) return refused(saved);
  after(() => runAds(caller.workspaceId, saved.adIds));
  refresh();
  return ok;
}

/** Puts a headline on a finished ad, or takes it away. It makes no picture and is free. */
export async function setHeadline(input: SetHeadlineInput): Promise<ActionResult> {
  const caller = await requireCaller();
  const parsed = setHeadlineSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { text, tone, ...ad } = parsed.data;

  const found = await chats.pictureOf(caller, ad);
  if ("problem" in found) return refused(found);
  const headline = text ? { text, tone } : null;
  if (headline && !(await canDraw(found.picture, headline))) {
    return { error: "We couldn’t draw that headline. Try other words." };
  }
  if (!(await chats.setHeadline(caller, ad, headline))) return { error: problems["no ad"] };
  refresh();
  return ok;
}

/** Only remembers the choice, so the page is not rendered again. */
export async function selectAd(input: SelectAdInput): Promise<ActionResult> {
  const caller = await requireCaller();
  const parsed = selectAdSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  await chats.selectAd(caller, parsed.data);
  return ok;
}

export async function deleteChat(input: DeleteChatInput): Promise<ActionResult> {
  const caller = await requireCaller();
  const parsed = deleteChatSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  if (await chats.deleteChat(caller, parsed.data.chatId)) {
    after(() => cleanSpaceLater(caller.workspaceId));
  }
  refresh();
  if (parsed.data.openChatId === parsed.data.chatId) redirect("/studio");
  return ok;
}

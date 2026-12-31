import { z } from "zod";
import { HEADLINE_MAX, hasEmoji, oneLine, TONES } from "./headline";
import { PROMPT_MAX, TOOLS, VARIATIONS } from "./limits";

export const idSchema = z.uuid();

const words = (missing: string) =>
  z.string().trim().min(1, missing).max(PROMPT_MAX, `Keep it under ${PROMPT_MAX} characters.`);

const prompt = words("Describe the ad first.");

/** Only an id. The server works out the address from the signed in user. */
const photoId = z.uuid("Add a product photo first.");

/** Made by the browser once per send, so a repeat never runs twice. */
const requestId = z.uuid();

export const startChatSchema = z.object({
  requestId,
  /** Whose space the page was drawn for. Only compared with the session, never trusted. */
  workspaceId: z.string().max(100),
  prompt,
  photoId,
  variations: z.literal(VARIATIONS),
});

export const generateAdsSchema = z.object({
  requestId,
  chatId: idSchema,
  prompt,
  photoId: photoId.nullable(),
});

/** A new version of one finished ad. */
export const editAdSchema = z.object({
  requestId,
  chatId: idSchema,
  adId: idSchema,
  tool: z.enum(TOOLS),
  prompt: words("Describe the change first."),
});

/** Failed ads of one set. */
export const retryAdsSchema = z.object({
  requestId,
  adIds: z.array(idSchema).min(1).max(Math.max(...VARIATIONS)),
});

export const selectAdSchema = z.object({ chatId: idSchema, adId: idSchema });

/** The 16:9 of one finished ad. */
export const fillSidesSchema = selectAdSchema.extend({ requestId });

export const setHeadlineSchema = selectAdSchema.extend({
  /** Empty takes the headline away. */
  text: z
    .string()
    .transform(oneLine)
    .pipe(
      z
        .string()
        .max(HEADLINE_MAX, `Keep it under ${HEADLINE_MAX} characters.`)
        .refine((text) => !hasEmoji(text), "Headlines can’t show emoji."),
    ),
  tone: z.enum(TONES),
});

export const deleteChatSchema = z.object({
  chatId: idSchema,
  /** The chat on screen, which can't stay open once it is deleted. */
  openChatId: idSchema.nullable(),
});

/** How many attempts the browser knows of, from the address. */
export const seenSchema = z.coerce.number().int().min(0);

export type StartChatInput = z.infer<typeof startChatSchema>;
export type GenerateAdsInput = z.infer<typeof generateAdsSchema>;
export type EditAdInput = z.infer<typeof editAdSchema>;
export type RetryAdsInput = z.infer<typeof retryAdsSchema>;
export type SelectAdInput = z.infer<typeof selectAdSchema>;
export type FillSidesInput = z.infer<typeof fillSidesSchema>;
export type SetHeadlineInput = z.infer<typeof setHeadlineSchema>;
export type DeleteChatInput = z.infer<typeof deleteChatSchema>;

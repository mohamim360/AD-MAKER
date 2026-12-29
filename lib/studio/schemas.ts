import { z } from "zod";
import { PROMPT_MAX, VARIATIONS } from "./limits";

export const idSchema = z.string().min(1).max(64);

const prompt = z
  .string()
  .trim()
  .min(1, "Describe the ad first.")
  .max(PROMPT_MAX, `Keep it under ${PROMPT_MAX} characters.`);

/**
 * Whatever `uploadPhoto` returned. For now that is a small photo as text.
 * With real uploads it becomes the id of the uploaded asset.
 */
const photoRef = z
  .string({ error: "Add a product photo first." })
  .max(900_000, "That photo is too large.")
  .regex(
    /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/,
    "Add a product photo first.",
  );

/** Made by the browser once per send, so a repeat never runs twice. */
const requestId = z.uuid();

export const startChatSchema = z.object({
  requestId,
  prompt,
  photoRef,
  variations: z.literal(VARIATIONS),
});

export const generateAdsSchema = z.object({
  requestId,
  chatId: idSchema,
  prompt,
  photoRef: photoRef.nullable(),
});

export const editAdSchema = z.object({
  requestId,
  chatId: idSchema,
  adId: idSchema,
  prompt,
});

export const retryAdSchema = z.object({ requestId, adId: idSchema });

export const selectAdSchema = z.object({ chatId: idSchema, adId: idSchema });

export const deleteChatSchema = z.object({
  chatId: idSchema,
  /** The chat on screen, which can't stay open once it is deleted. */
  openChatId: idSchema.nullable(),
});

export type StartChatInput = z.infer<typeof startChatSchema>;
export type GenerateAdsInput = z.infer<typeof generateAdsSchema>;
export type EditAdInput = z.infer<typeof editAdSchema>;
export type RetryAdInput = z.infer<typeof retryAdSchema>;
export type SelectAdInput = z.infer<typeof selectAdSchema>;
export type DeleteChatInput = z.infer<typeof deleteChatSchema>;

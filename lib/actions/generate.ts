import type { Position } from "@/lib/studio/limits";

/*
 * Generate makes new ads from a product photo. Two ads of one set get the same words from
 * the user and a different composition from us, or they would look almost the same.
 */

/** What one new ad costs, and the model that makes it. */
export const generate = {
  cost: 1,
  model: "gpt-image-2.5-flare-edit",
  /** Saved with every attempt. Change it whenever the model or anything below changes. */
  label: "gpt-image-2.5-flare-edit/1",
  /** 4:5, the studio's default shape. The square is cropped out of it. */
  size: { width: 1024, height: 1280 },
} as const;

const compositions: Record<Position, string> = {
  1: "Show the whole product, centred, with calm space around it.",
  2: "Move closer, from a more dramatic angle, with the product still fully recognisable.",
  3: "Look up at the product from a low angle, so it feels large.",
  4: "Show the product smaller, inside a wider scene that tells a story.",
};

export function generatePrompt(brief: string, position: Position): string {
  return [
    "Create a finished, photorealistic advertisement for the product in image [1].",
    "Keep the product exactly as it is in [1]: its shape, proportions, colours, materials, logo and label text. Put it in a new scene that follows the brief, with light and shadows that match.",
    "Add no text, logo or watermark that isn’t already on the product, unless the brief asks for it. Keep the product and any text away from the top and bottom edges.",
    compositions[position],
    `Brief: ${brief}`,
  ].join("\n\n");
}

import type { Tool } from "@/lib/studio/limits";

/*
 * Edit, Background and Remove make a new version of a finished ad. They share one model,
 * and only their instructions differ.
 */

/** What one new version costs, and the model that makes it. */
export const edit = {
  cost: 1,
  model: "muse-image-edit",
  /** Saved with every attempt. Change it whenever the model or anything below changes. */
  label: "muse-image-edit/1",
  /** The model can't make 4:5 and stretches the product to fit, so it gets and makes 3:4. */
  size: { aspect_ratio: "3:4", resolution: "1K" },
} as const;

const keepProduct =
  "Keep the product’s shape, proportions, colours, materials, logo and label text exactly as they are";

const instructions: Record<Tool, string[]> = {
  edit: [
    "Change only what the request asks for. Keep everything else exactly as it is in [1]: the composition, the crop, the camera angle, and every other object.",
    `${keepProduct}, unless the request names them.`,
  ],
  background: [
    "Replace the whole background with the one in the request. Everything that isn’t the product is background, so take away the old surface, props, flowers and water too, unless the request names them.",
    `${keepProduct}, and keep it whole, in the same place and at the same size. Match the light, shadows and reflections on it to the new background.`,
  ],
  remove: [
    "Remove what the request names, and fill its place with what would be behind it. Keep everything else exactly as it is in [1]. If it isn’t in the picture, change nothing.",
    `${keepProduct}. Never remove the product or a part of it, unless the request names it.`,
  ],
};

export function editPrompt(tool: Tool, words: string): string {
  return [
    "Edit the advertisement in image [1].",
    ...instructions[tool],
    "Add no text, logo or watermark, unless the request asks for it.",
    `Request: ${words}`,
  ].join("\n\n");
}

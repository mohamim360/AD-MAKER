/** Two lines above the product. The database checks the length too. */
export const HEADLINE_MAX = 40;

/** The color of the letters. */
export const TONES = ["dark", "light"] as const;
export type Tone = (typeof TONES)[number];

export type Headline = { text: string; tone: Tone };

/** One line without extra spaces, the way it is saved. */
export function oneLine(text: string) {
  return text
    .toWellFormed()
    .replace(/[\s\p{Cc}]+/gu, " ")
    .trim();
}

/** Cloudinary has no font for these, and leaves them out without saying so. */
export function hasEmoji(text: string) {
  return /[\p{Emoji_Presentation}\uFE0F]/u.test(text);
}

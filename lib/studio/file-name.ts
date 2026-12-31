import type { AdFormat } from "@/lib/data/types";
import { adFormats } from "./formats";

const WORDS_MAX = 40;

/** Cloudinary refuses dots and other alphabets in a file name, so only these stay. */
function plain(words: string) {
  return words
    .normalize("NFKD")
    .replace(/[\p{M}'’]/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, WORDS_MAX)
    .replace(/^-+|-+$/g, "");
}

type Named = {
  headline: string | null;
  chatTitle: string;
  /** Its place in a set, or null for an edit. */
  place: number | null;
  format: AdFormat;
};

/** Such as `glow-in-every-drop-ad-2-16x9`, without the extension. */
export function fileNameOf({ headline, chatTitle, place, format }: Named) {
  const words = plain(headline ?? "") || plain(chatTitle);
  const which = place ? `ad-${place}` : words ? "edit" : "ad-edit";
  const shape = adFormats.find(({ id }) => id === format)?.label.replace(":", "x");
  return [words, which, shape].filter(Boolean).join("-");
}

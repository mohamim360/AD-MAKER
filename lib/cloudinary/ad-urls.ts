import "server-only";
import { edit } from "@/lib/actions/edit";
import type { AdFormat, AdImage } from "@/lib/data/types";
import type { Headline, Tone } from "@/lib/studio/headline";
import { account, cloudinary } from "./client";

/*
 * The addresses ads open through. A crop, a headline and a file name are only words in an
 * address, so none of them is ever saved as a picture. Every address is signed, and
 * changing a word in it breaks the signature.
 *
 * No address has AI in it, because Cloudinary would run and bill it again for every change.
 * That is why a 16:9 fill is a stored picture of its own.
 */

/** Twice the width of the large preview, so it is sharp on every screen. */
const SHOWN_AT = 864;
const DRAW_TIMEOUT_MS = 10_000;

type Step = Record<string, string | number>;

/** A stored picture. A fill has the wide shape already, and every other ad is cropped. */
export type Picture = { publicId: string; width: number; height: number };

function signedUrl(publicId: string, ...steps: Step[]) {
  account();
  return cloudinary.url(publicId, {
    type: "authenticated",
    sign_url: true,
    secure: true,
    force_version: false,
    urlAnalytics: false,
    // Built on every call, because the SDK empties the objects it is given.
    transformation: steps,
  });
}

/** Takes the bars off an edited ad. It comes first, or a smart crop would show them. */
const trim = (): Step => ({ aspect_ratio: "4:5", crop: "fill" });

function cropSteps(format: AdFormat, hasHeadline: boolean): Step[] {
  if (format === "wide") return [];
  if (format === "portrait") {
    return [trim(), { aspect_ratio: "4:5", crop: "fill", gravity: "auto" }];
  }
  // The headline needs the calm space at the top, which a crop from the middle cuts off.
  const gravity = hasHeadline ? "north" : "center";
  return [trim(), { aspect_ratio: "1:1", crop: "fill", gravity }];
}

type Size = { width: number; height: number };

function croppedSize({ width, height }: Picture, format: AdFormat): Size {
  if (format === "wide") return { width, height };
  const side = Math.min(width, Math.round(height * 0.8));
  return { width: side, height: format === "square" ? side : Math.round(side * 1.25) };
}

/** The tokens `ink` and `white` of `globals.css`, because Cloudinary can't read those. */
const LETTERS: Record<Tone, string> = { dark: "#0b0f1a", light: "#ffffff" };

/**
 * The SDK encodes this once more, and Cloudinary needs both. The characters that
 * `encodeURIComponent` skips break the signature, and so does a space in the font's name.
 */
function encoded(text: string) {
  return encodeURIComponent(text).replace(
    /[!'()*~]/g,
    (sign) => `%${sign.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

/** Up to this many letters fit on one line at the large size. */
const SHORT = 18;

/** About how wide a word is at a font size of 1. Capitals are wider, and M and W the most. */
function widthOf(word: string) {
  const count = (letters: RegExp) => word.match(letters)?.length ?? 0;
  return [...word].length * 0.6 + count(/\p{Lu}/gu) * 0.15 + count(/[MW]/g) * 0.25;
}

/** Draws the headline at the top, in the middle, on one or two lines. */
function headlineSteps({ text, tone }: Headline, { width, height }: Size): Step[] {
  const isWide = width > height;
  const base = Math.min(width, height);
  const box = Math.round(width * (isWide ? 0.6 : 0.84));
  const scale = [...text].length <= SHORT ? 0.09 : 0.075;
  // A word that is wider than the box would lose its end.
  const widest = Math.max(...text.split(" ").map(widthOf));
  const size = Math.round(Math.min(base * scale, box / widest));
  return [
    {
      // The SDK's types don't know that a layer can be an object inside a list of steps.
      overlay: {
        font_family: encoded("Playfair Display"),
        font_size: size,
        text_align: "center",
        line_spacing: Math.round(size * -0.2),
        text: encoded(text),
      } as unknown as string,
      color: LETTERS[tone],
      width: box,
      // Room for four lines. Without a height, Cloudinary ends some second lines with "…".
      height: size * 5,
      crop: "fit",
    },
    { flags: "layer_apply", gravity: "north", y: Math.round(base * 0.07) },
  ];
}

/** One shape of an ad, with its headline if it has one, to look at and to save as a file. */
export function adUrls(
  picture: Picture,
  format: AdFormat,
  headline: Headline | null,
  name: string,
): AdImage {
  const size = croppedSize(picture, format);
  const url = (...steps: Step[]) =>
    signedUrl(
      picture.publicId,
      ...cropSteps(format, headline !== null),
      ...(headline ? headlineSteps(headline, size) : []),
      ...steps,
    );
  return {
    src: url({ width: SHOWN_AT, crop: "limit" }, { quality: "auto", fetch_format: "auto" }),
    downloadUrl: url({ flags: `attachment:${name}` }),
    fileName: `${name}.png`,
  };
}

/**
 * Asks Cloudinary for the ad with a new headline. It says that it can't draw a text only on
 * the picture itself, so this runs before the headline is saved. The picture is then ready
 * when the page asks for it.
 */
export async function canDraw(picture: Picture, headline: Headline): Promise<boolean> {
  const { src } = adUrls(picture, "portrait", headline, "ad");
  try {
    const response = await fetch(src, {
      // What a browser asks for, because the format depends on it.
      headers: { Accept: "image/avif,image/webp,image/*" },
      cache: "no-store",
      signal: AbortSignal.timeout(DRAW_TIMEOUT_MS),
    });
    await response.body?.cancel();
    if (!response.ok) console.error(`A headline can't be drawn, status ${response.status}`);
    return response.ok;
  } catch (problem) {
    const reason = problem instanceof Error ? problem.name : "unknown error";
    console.error(`No answer about a headline (${reason})`);
    return false;
  }
}

/** The ad without its bars and without a headline, for the fill. */
export function trimmedAdUrl(publicId: string) {
  return signedUrl(publicId, trim(), { fetch_format: "png" });
}

/** The ad with bars that make it 3:4, for the edit model only. */
export function paddedAdUrl(publicId: string) {
  return signedUrl(
    publicId,
    trim(),
    { aspect_ratio: edit.size.aspect_ratio, crop: "pad", background: "auto" },
    { fetch_format: "png" },
  );
}

import type { AdFormat } from "../types";
import avatar from "./photos/avatar.png";

/*
 * Placeholders, cut from the pictures in `public/samples`. Each product has one
 * finished ad, so its variations are three framings of that ad.
 */

export type Product = "perfume" | "sneaker" | "headphones" | "skincare" | "coffee";

const framings = ["full", "close", "low"];

/** Any number works. After the last framing it starts again. */
export function adPhoto(
  product: Product,
  framing: number,
): Record<AdFormat, string> {
  const name = `/samples/ads/${product}-${framings[framing % framings.length]}`;
  return {
    square: `${name}-square.jpg`,
    portrait: `${name}-portrait.jpg`,
    wide: `${name}-wide.jpg`,
  };
}

export function productPhoto(product: Product) {
  return `/samples/products/${product}.jpg`;
}

export const avatarPhoto = avatar.src;

const words: [Product, RegExp][] = [
  ["sneaker", /sneaker|shoe|trainer/i],
  ["headphones", /headphone|earphone|headset/i],
  ["skincare", /skin|cream|serum|jar/i],
  ["coffee", /coffee|mug|cup/i],
];

/** Which sample ads fit a prompt. It only looks for words, and perfume is the default. */
export function productFrom(prompt: string): Product {
  return words.find(([, pattern]) => pattern.test(prompt))?.[0] ?? "perfume";
}

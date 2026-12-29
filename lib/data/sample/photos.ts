import type { AdFormat } from "../types";
import mintPortrait from "./photos/ad-mint-portrait.png";
import mintSquare from "./photos/ad-mint-square.png";
import mintWide from "./photos/ad-mint-wide.png";
import peachPortrait from "./photos/ad-peach-portrait.png";
import peachSquare from "./photos/ad-peach-square.png";
import peachWide from "./photos/ad-peach-wide.png";
import sagePortrait from "./photos/ad-sage-portrait.png";
import sageSquare from "./photos/ad-sage-square.png";
import sageWide from "./photos/ad-sage-wide.png";
import avatar from "./photos/avatar.png";
import coffee from "./photos/product-coffee.png";
import headphones from "./photos/product-headphones.png";
import perfume from "./photos/product-perfume.png";
import skincare from "./photos/product-skincare.png";
import sneaker from "./photos/product-sneaker.png";

/* Placeholders, cropped from `prompt-assets/admuse-studio.png`. */

export type AdPhoto = Record<AdFormat, string>;

export const adPhotos: AdPhoto[] = [
  { square: mintSquare.src, portrait: mintPortrait.src, wide: mintWide.src },
  { square: peachSquare.src, portrait: peachPortrait.src, wide: peachWide.src },
  { square: sageSquare.src, portrait: sagePortrait.src, wide: sageWide.src },
];

export const productPhotos = {
  perfume: perfume.src,
  sneaker: sneaker.src,
  headphones: headphones.src,
  skincare: skincare.src,
  coffee: coffee.src,
};

export const avatarPhoto = avatar.src;

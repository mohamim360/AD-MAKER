import type { ImageProps } from "next/image";

/** Signed addresses open only as they are, so Next.js must not resize or copy them. */
export function isSigned(src: ImageProps["src"] | undefined) {
  return typeof src === "string" && src.startsWith("https://");
}

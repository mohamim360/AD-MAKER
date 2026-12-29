import type { AdFormat, AdImage } from "./types";

/*
 * Turns a saved picture into addresses for the browser. Only sample pictures exist
 * so far, and their files are in `public/samples`. The uploads plan replaces this
 * file with addresses that the server signs.
 *
 * A sample's `publicId` is `samples/<asset id>/<path>`. The id is there because two
 * assets can show the same file, and a `publicId` is unique.
 */

function samplePath(publicId: string) {
  const path = /^samples\/[^/]+\/(.+)$/.exec(publicId)?.[1];
  return path ? `/samples/${path}` : null;
}

export function photoUrl(publicId: string): string | null {
  const path = samplePath(publicId);
  return path && `${path}.jpg`;
}

export function adImages(publicId: string): Record<AdFormat, AdImage> | null {
  const path = samplePath(publicId);
  if (!path) return null;
  const image = (format: AdFormat) => {
    const src = `${path}-${format}.jpg`;
    return { src, downloadUrl: src };
  };
  return { square: image("square"), portrait: image("portrait"), wide: image("wide") };
}

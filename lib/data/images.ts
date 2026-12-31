import { signedPhotoUrl } from "@/lib/cloudinary/photos";
import type { AdFormat, AdImage } from "./types";

/*
 * Turns a saved picture into addresses for the browser. A user's photo gets an address
 * signed by the server, made on every read and never saved.
 *
 * The sample chats are stock pictures in `public/samples`, for development only. A
 * sample's `publicId` is `samples/<asset id>/<path>`, and a user's photo can never have
 * one, because its `publicId` starts with `users/`. Real ads don't exist yet, so only
 * samples have ad images.
 */

function samplePath(publicId: string) {
  const path = /^samples\/[^/]+\/(.+)$/.exec(publicId)?.[1];
  return path ? `/samples/${path}` : null;
}

export function photoUrl(publicId: string): string {
  const path = samplePath(publicId);
  return path ? `${path}.jpg` : signedPhotoUrl(publicId);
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

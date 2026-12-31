import { signedAdUrls } from "@/lib/cloudinary/ads";
import { signedPhotoUrl } from "@/lib/cloudinary/photos";
import type { AdFormat, AdImage, AdImages } from "./types";

/*
 * Turns a saved picture into addresses for the browser. A user's photos and ads get
 * addresses signed by the server, made on every read and never saved.
 *
 * The sample chats are stock pictures in `public/samples`, for development only. A
 * sample's `publicId` is `samples/<asset id>/<path>`. A user's picture can never have one,
 * because photos start with `users/` and ads with `generations/`.
 */

function samplePath(publicId: string) {
  const path = /^samples\/[^/]+\/(.+)$/.exec(publicId)?.[1];
  return path ? `/samples/${path}` : null;
}

/** Stock pictures are not in Cloudinary, so no ad can be made from them. */
export function isSample(publicId: string) {
  return samplePath(publicId) !== null;
}

export function photoUrl(publicId: string): string {
  const path = samplePath(publicId);
  return path ? `${path}.jpg` : signedPhotoUrl(publicId);
}

export function adImages(publicId: string): AdImages {
  const path = samplePath(publicId);
  if (!path) {
    return {
      square: signedAdUrls(publicId, "1:1"),
      portrait: signedAdUrls(publicId, "4:5"),
      // A 4:5 ad loses half its height at 16:9. The paid fill will make it properly.
      wide: null,
    };
  }
  const image = (format: AdFormat): AdImage => {
    const src = `${path}-${format}.jpg`;
    return { src, downloadUrl: src };
  };
  return { square: image("square"), portrait: image("portrait"), wide: image("wide") };
}

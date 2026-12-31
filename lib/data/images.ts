import { adUrls, type Picture } from "@/lib/cloudinary/ad-urls";
import { signedPhotoUrl } from "@/lib/cloudinary/photos";
import type { Headline } from "@/lib/studio/headline";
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

type Looks = {
  /** The stored 16:9 of the ad, if it has one. */
  fill: Picture | null;
  headline: Headline | null;
  /** The name of a downloaded file, without its extension. */
  nameOf: (format: AdFormat) => string;
};

export function adImages(ad: Picture, { fill, headline, nameOf }: Looks): AdImages {
  const path = samplePath(ad.publicId);
  const image = (format: AdFormat, picture = ad): AdImage => {
    if (!path) return adUrls(picture, format, headline, nameOf(format));
    const src = `${path}-${format}.jpg`;
    return { src, downloadUrl: src, fileName: `${nameOf(format)}.jpg` };
  };
  return {
    square: image("square"),
    portrait: image("portrait"),
    // A 4:5 ad loses half its height at 16:9, so there is none until its sides are filled.
    wide: path ? image("wide") : fill && image("wide", fill),
  };
}

/** The picture an edit started from. The AI never sees the headline, so neither does this. */
export function sourceUrl(ad: Picture): string {
  return adImages(ad, { fill: null, headline: null, nameOf: () => "ad" }).square.src;
}

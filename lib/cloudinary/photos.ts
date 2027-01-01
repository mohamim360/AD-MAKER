import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { PHOTO_MAX_MB } from "@/lib/studio/limits";
import { withTimeout } from "@/lib/with-timeout";
import { account, cloudinary } from "./client";

/*
 * Product photos. The browser sends the file straight to Cloudinary, so three things
 * keep it honest:
 *
 * - The server picks the address and signs it. Changing any field breaks the signature.
 * - An address is always built from the caller's own user id, so nobody can name
 *   someone else's photo.
 * - Photos are `authenticated`, so they open only through an address the server signed.
 */

const FORMATS = ["jpg", "png", "webp"] as const;
const LOOKUP_TIMEOUT_MS = 10_000;

/** Large enough for every place that shows a photo, so each one is resized only once. */
const SHOWN_AT = 400;

/** Where a person's photos live. Team chats use some of them, so it is never deleted whole. */
export function folderOf(userId: string) {
  return `users/${userId}/uploads`;
}

function publicIdOf(userId: string, photoId: string) {
  return `${folderOf(userId)}/${photoId}`;
}

/** Permission to upload one photo to one address, once, within an hour. */
export type PhotoTicket = {
  photoId: string;
  uploadUrl: string;
  /** Sent with the file, exactly as they are. */
  fields: Record<string, string>;
  /** Works once the photo has arrived. */
  previewUrl: string;
};

export function photoTicket(userId: string): PhotoTicket {
  const { cloudName, apiKey, apiSecret } = account();
  const photoId = randomUUID();
  const publicId = publicIdOf(userId, photoId);
  const signed = {
    allowed_formats: FORMATS.join(","),
    asset_folder: folderOf(userId),
    // A second file on the same ticket is ignored, so a checked photo can't be swapped.
    overwrite: "false",
    public_id: publicId,
    timestamp: String(Math.floor(Date.now() / 1000)),
    type: "authenticated",
  };
  const signature = cloudinary.utils.api_sign_request(signed, apiSecret);
  return {
    photoId,
    uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
    fields: { ...signed, signature, api_key: apiKey },
    previewUrl: signedPhotoUrl(publicId),
  };
}

/** What Cloudinary says about a photo. Never filled in from the browser. */
export type ConfirmedPhoto = {
  publicId: string;
  cloudinaryId: string;
  fingerprint: string;
  width: number;
  height: number;
  format: string;
};

/** The SDK rejects with a plain object that also holds the request, so it is never passed on. */
const lookupErrorSchema = z.object({
  error: z.object({ http_code: z.number(), message: z.string() }),
});

/**
 * Asks Cloudinary for the caller's photo. Null if it isn't there, belongs to someone
 * else or isn't a photo we accept. Throws if Cloudinary can't answer.
 */
export async function confirmPhoto(
  userId: string,
  photoId: string,
): Promise<ConfirmedPhoto | null> {
  account();
  const publicId = publicIdOf(userId, photoId);
  const lookup: Promise<unknown> = cloudinary.api.resource(publicId, {
    type: "authenticated",
    resource_type: "image",
    // The fingerprint (`etag`) is only sent along with this.
    media_metadata: true,
  });

  let answer: unknown;
  try {
    answer = await withTimeout(lookup, LOOKUP_TIMEOUT_MS);
  } catch (problem) {
    const refusal = lookupErrorSchema.safeParse(problem);
    if (refusal.success && refusal.data.error.http_code === 404) return null;
    const reason = refusal.success
      ? `status ${refusal.data.error.http_code}`
      : problem instanceof Error
        ? problem.message
        : "unknown error";
    throw new Error(`Cloudinary could not check a photo: ${reason}`);
  }

  const photo = z
    .object({
      public_id: z.literal(publicId),
      type: z.literal("authenticated"),
      resource_type: z.literal("image"),
      format: z.enum(FORMATS),
      bytes: z.number().max(PHOTO_MAX_MB * 1024 * 1024),
      asset_id: z.string().min(1),
      etag: z.string().min(1),
      width: z.number().int().positive(),
      height: z.number().int().positive(),
    })
    .safeParse(answer);
  if (!photo.success) {
    const fields = photo.error.issues.map((issue) => issue.path.join(".")).join(", ");
    console.error(`Refused an uploaded photo because of its ${fields}`);
    return null;
  }
  const { asset_id: cloudinaryId, etag: fingerprint, width, height, format } = photo.data;
  return { publicId, cloudinaryId, fingerprint, width, height, format };
}

/** The only kind of address a photo opens through. Changing its size breaks the signature. */
export function signedPhotoUrl(publicId: string): string {
  account();
  return cloudinary.url(publicId, {
    type: "authenticated",
    sign_url: true,
    secure: true,
    force_version: false,
    // Or the SDK adds its own version details to every address.
    urlAnalytics: false,
    // Built on every call, because the SDK empties the objects it is given.
    transformation: [
      { width: SHOWN_AT, height: SHOWN_AT, crop: "limit" },
      { quality: "auto", fetch_format: "auto" },
    ],
  });
}

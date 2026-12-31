import { signUpload } from "@/app/studio/actions";
import { PHOTO_MAX_MB, PHOTO_TYPES } from "./limits";

export type UploadedPhoto = { photoId: string; previewUrl: string };

/** Long, because 10 MB can take a minute on a slow connection. */
const TIMEOUT_MS = 120_000;

/**
 * Sends a product photo from the browser straight to Cloudinary. Our server only picks
 * and signs the address. The checks here are for a fast answer: Cloudinary and the server
 * check the photo again.
 */
export async function uploadPhoto(
  file: File,
): Promise<{ photo: UploadedPhoto } | { error: string }> {
  if (!PHOTO_TYPES.includes(file.type)) {
    return { error: "Use a JPG, PNG or WebP photo." };
  }
  if (file.size > PHOTO_MAX_MB * 1024 * 1024) {
    return { error: `Use a photo up to ${PHOTO_MAX_MB} MB.` };
  }

  try {
    const { photoId, previewUrl, uploadUrl, fields } = await signUpload();
    const body = new FormData();
    for (const [name, value] of Object.entries(fields)) body.set(name, value);
    body.set("file", file);
    const response = await fetch(uploadUrl, {
      method: "POST",
      body,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.ok) return { photo: { photoId, previewUrl } };
    if (response.status === 400) {
      return { error: "That photo can’t be read. Try another one." };
    }
  } catch {
    // No connection, or too slow. The answer is the same as for any other failure.
  }
  return { error: "That didn’t upload. Check your connection and try again." };
}

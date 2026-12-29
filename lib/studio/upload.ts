import { PHOTO_MAX_MB, PHOTO_TYPES } from "./limits";

export type UploadedPhoto = { photoRef: string; previewUrl: string };

const SAMPLE_SIZE = 512;

/**
 * Sends a product photo and returns a reference to it. Runs in the browser.
 * There is no storage yet, so it shrinks the photo and returns it as text.
 * Real uploads replace the body of this function and nothing else here.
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
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, SAMPLE_SIZE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("No canvas");
    // JPEG has no transparency, so clear parts of a PNG become white and not black.
    context.fillStyle = "white";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const url = canvas.toDataURL("image/jpeg", 0.85);
    return { photo: { photoRef: url, previewUrl: url } };
  } catch {
    return { error: "That photo can't be read. Try another one." };
  }
}

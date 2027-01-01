import "server-only";
import { z } from "zod";
import { withTimeout } from "@/lib/with-timeout";
import { account, cloudinary, reasonOf } from "./client";
import { folderOf } from "./photos";

/*
 * Deletes pictures for good. Every call can run again, because a picture that is already gone
 * is no error. Pictures are always named one by one and never by folder, because a person's
 * folder also holds photos that their teams use.
 */

const TIMEOUT_MS = 10_000;
/** The most names Cloudinary takes in one call. */
const MAX_NAMES = 100;
const PAGE = 500;

async function ask(request: Promise<unknown>, doing: string): Promise<unknown> {
  try {
    return await withTimeout(request, TIMEOUT_MS);
  } catch (problem) {
    throw new Error(`Cloudinary could not ${doing}: ${reasonOf(problem)}`);
  }
}

const removedSchema = z.object({
  deleted: z.record(z.string(), z.string()),
  partial: z.boolean().optional(),
});

/** Throws unless every picture is gone. Results that were never made private are `upload`. */
export async function removePictures(
  publicIds: string[],
  type: "authenticated" | "upload" = "authenticated",
) {
  account();
  for (let start = 0; start < publicIds.length; start += MAX_NAMES) {
    const names = publicIds.slice(start, start + MAX_NAMES);
    const answer = await ask(
      cloudinary.api.delete_resources(names, { type, resource_type: "image", invalidate: true }),
      "delete pictures",
    );
    const { deleted, partial } = removedSchema.parse(answer);
    const isGone = (name: string) => ["deleted", "not_found"].includes(deleted[name]);
    if (partial || !names.every(isGone)) throw new Error("Cloudinary kept some pictures");
  }
}

const listSchema = z.object({
  resources: z.array(z.object({ public_id: z.string() })),
  next_cursor: z.string().optional(),
});

/** Every photo a person uploaded, also those they never sent. */
export async function listPhotos(userId: string): Promise<string[]> {
  account();
  const prefix = `${folderOf(userId)}/`;
  const photos: string[] = [];
  let cursor: string | undefined;
  do {
    const answer = await ask(
      cloudinary.api.resources({
        type: "authenticated",
        resource_type: "image",
        prefix,
        max_results: PAGE,
        ...(cursor && { next_cursor: cursor }),
      }),
      "list photos",
    );
    const page = listSchema.parse(answer);
    photos.push(...page.resources.map(({ public_id }) => public_id));
    cursor = page.next_cursor;
  } while (cursor);
  // The names go to a delete, so a list that ignored the prefix must not get through.
  return photos.filter((photo) => photo.startsWith(prefix));
}

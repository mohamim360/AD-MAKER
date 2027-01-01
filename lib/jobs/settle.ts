import "server-only";
import { findAd } from "@/lib/cloudinary/ads";
import { completeAd, failAd } from "@/lib/data/generations";

/** The finished picture, or null if it isn't there or Cloudinary can't answer now. */
export async function look(id: string) {
  try {
    return await findAd(id);
  } catch (problem) {
    console.error(`Ad ${id}: ${problem instanceof Error ? problem.message : "unknown error"}`);
    return null;
  }
}

/** The last look. Whatever it finds, the ad is finished. */
export async function settle(workspaceId: string, id: string) {
  const picture = await look(id);
  await (picture ? completeAd(workspaceId, id, picture) : failAd(workspaceId, id, "timeout"));
}

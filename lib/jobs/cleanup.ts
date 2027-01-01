import "server-only";
import { removePictures } from "@/lib/cloudinary/remove";
import { hasLeftovers, leftRunning, nextLeftovers, removeChats } from "@/lib/data/deleting";
import { settle } from "./settle";

const CHATS_AT_ONCE = 20;

/**
 * Removes the deleted chats of a space for good, first their files and then their rows. It can
 * run again at any time, also twice at once, and picks up what an earlier run left behind.
 *
 * A chat with an ad in the making is skipped. The job of that ad cleans up when it is done,
 * so whoever finishes last does it. True when nothing is left.
 */
export async function cleanSpace(workspaceId: string, deadline = Infinity): Promise<boolean> {
  for (const id of await leftRunning(workspaceId)) await settle(workspaceId, id);

  while (Date.now() < deadline) {
    const { chatIds, pictures, late } = await nextLeftovers(workspaceId, CHATS_AT_ONCE);
    if (!chatIds.length) return !(await hasLeftovers(workspaceId));
    await removePictures([...pictures, ...late]);
    // Only `findAd` makes a result private, and nobody looked for one that came too late.
    await removePictures(late, "upload");
    await removeChats(workspaceId, chatIds);
  }
  return false;
}

/** The same after an answer was sent, where nobody is left to tell about a problem. */
export async function cleanSpaceLater(workspaceId: string) {
  try {
    await cleanSpace(workspaceId);
  } catch (problem) {
    const reason = problem instanceof Error ? problem.message : "unknown error";
    console.error(`Deleted chats are not cleaned up yet: ${reason}`);
  }
}

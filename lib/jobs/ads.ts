import "server-only";
import { setTimeout as wait } from "node:timers/promises";
import { promptFor } from "@/lib/actions";
import { checkAd, fillAd, findAd, startAd } from "@/lib/cloudinary/ads";
import {
  abandonedAds,
  claimAd,
  completeAd,
  failAd,
  noteTask,
} from "@/lib/data/generations";
import type { Position } from "@/lib/studio/limits";

/*
 * Makes the ads on the to do list, and the 16:9 of finished ones. It runs in `after()`, so it dies with the server. That
 * is safe, because everything it needs is saved before it starts: `rescueAds` finishes or
 * refunds what is left.
 *
 * No transaction is ever open while it waits for Cloudinary.
 */

/** An ad without a result by then is refunded. Cloudinary usually needs 15 to 40 seconds. */
const DEADLINE_MS = 90_000;
const CHECK_EVERY_MS = 2_000;
/** Slower, because these looks count against Cloudinary's hourly limit. */
const LOOK_EVERY_MS = 10_000;

export async function runAds(workspaceId: string, ids: string[]) {
  await Promise.all(
    ids.map((id) =>
      runAd(workspaceId, id).catch((problem) => console.error(`Ad ${id}: the job stopped`, problem)),
    ),
  );
}

async function runAd(workspaceId: string, id: string) {
  const ad = await claimAd(workspaceId, id);
  if (!ad) return;
  const deadline = ad.startedAt.getTime() + DEADLINE_MS;

  const { action, source, words, position } = ad;
  const start =
    action === "fill"
      ? await fillAd(id, source.publicId)
      : await startAd({
          generationId: id,
          action,
          prompt: promptFor(action, words, position as Position),
          source,
        });
  if (start.state === "failed") return failAd(workspaceId, id, start.reason);
  if (start.state === "made") return completeAd(workspaceId, id, start.picture);
  if (start.state === "started") await noteTask(workspaceId, id, start.taskId);

  const pause = start.state === "started" ? CHECK_EVERY_MS : LOOK_EVERY_MS;
  while (Date.now() + pause < deadline) {
    await wait(pause);
    if (start.state === "started") {
      const progress = await checkAd(id, start.taskId);
      if (progress.state === "failed") return failAd(workspaceId, id, progress.reason);
      if (progress.state === "working") continue;
    }
    const picture = await look(id);
    if (picture) return completeAd(workspaceId, id, picture);
  }
  await settle(workspaceId, id);
}

/** The finished picture, or null if it isn't there or Cloudinary can't answer now. */
async function look(id: string) {
  try {
    return await findAd(id);
  } catch (problem) {
    console.error(`Ad ${id}: ${problem instanceof Error ? problem.message : "unknown error"}`);
    return null;
  }
}

/** The last look. Whatever it finds, the ad is finished. */
async function settle(workspaceId: string, id: string) {
  const picture = await look(id);
  await (picture ? completeAd(workspaceId, id, picture) : failAd(workspaceId, id, "timeout"));
}

/** Picks up a message's ads after the server stopped. It does nothing while all is well. */
export async function rescueAds(workspaceId: string, messageId: string) {
  const { waiting, running } = await abandonedAds(workspaceId, messageId);
  await Promise.all([
    runAds(workspaceId, waiting),
    ...running.map((id) => settle(workspaceId, id)),
  ]);
}

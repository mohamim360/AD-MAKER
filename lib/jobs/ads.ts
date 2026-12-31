import "server-only";
import { setTimeout as wait } from "node:timers/promises";
import { generatePrompt } from "@/lib/actions/generate";
import { checkAd, findAd, startAd } from "@/lib/cloudinary/ads";
import {
  abandonedAds,
  claimAd,
  completeAd,
  failAd,
  noteTask,
} from "@/lib/data/generations";

/*
 * Makes the ads on the to do list. It runs in `after()`, so it dies with the server. That
 * is safe, because everything it needs is saved before it starts: `rescueAds` finishes or
 * refunds what is left.
 *
 * No transaction is ever open while it waits for Cloudinary.
 */

/** An ad without a result by then is refunded. Cloudinary usually needs 20 to 40 seconds. */
const DEADLINE_MS = 90_000;
const CHECK_EVERY_MS = 2_000;
/** Slower, because these looks count against Cloudinary's hourly limit. */
const LOOK_EVERY_MS = 10_000;

export async function runAds(userId: string, ids: string[]) {
  await Promise.all(
    ids.map((id) =>
      runAd(userId, id).catch((problem) => console.error(`Ad ${id}: the job stopped`, problem)),
    ),
  );
}

async function runAd(userId: string, id: string) {
  const ad = await claimAd(userId, id);
  if (!ad) return;
  const deadline = ad.startedAt.getTime() + DEADLINE_MS;

  const start = await startAd({
    generationId: id,
    photoCloudinaryId: ad.photoCloudinaryId,
    prompt: generatePrompt(ad.brief, ad.position),
  });
  if (start.state === "failed") return failAd(userId, id, start.reason);
  if (start.state === "started") await noteTask(userId, id, start.taskId);

  const pause = start.state === "started" ? CHECK_EVERY_MS : LOOK_EVERY_MS;
  while (Date.now() + pause < deadline) {
    await wait(pause);
    if (start.state === "started") {
      const progress = await checkAd(id, start.taskId);
      if (progress.state === "failed") return failAd(userId, id, progress.reason);
      if (progress.state === "working") continue;
    }
    const picture = await look(id);
    if (picture) return completeAd(userId, id, picture);
  }
  await settle(userId, id);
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
async function settle(userId: string, id: string) {
  const picture = await look(id);
  await (picture ? completeAd(userId, id, picture) : failAd(userId, id, "timeout"));
}

/** Picks up a message's ads after the server stopped. It does nothing while all is well. */
export async function rescueAds(userId: string, messageId: string) {
  const { waiting, running } = await abandonedAds(userId, messageId);
  await Promise.all([
    runAds(userId, waiting),
    ...running.map((id) => settle(userId, id)),
  ]);
}

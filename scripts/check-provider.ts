/*
 * Makes one real picture through the app's own functions, and shows what it cost.
 *
 *   npm run check:provider              a new ad from a product photo, 6 Cloudinary credits
 *   npm run check:provider -- remove    a new version of a stock ad, 1 credit
 *                                       (also edit and background)
 *   npm run check:provider -- fill      the 16:9 of a stock ad, 0 credits, and 0.05 of the
 *                                       plan's monthly credits
 *
 * It asks first, because it spends credits. The refusals at the start are free. It deletes the files it made in Cloudinary and leaves the picture on this computer.
 */
import "dotenv/config";
import { randomUUID } from "node:crypto";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline/promises";
import { setTimeout as wait } from "node:timers/promises";
import { z } from "zod";
import { type JobAction, promptFor } from "@/lib/actions";
import { adUrls } from "@/lib/cloudinary/ad-urls";
import {
  adPublicId,
  checkAd,
  type Filled,
  fillAd,
  findAd,
  type Progress,
  type Started,
  startAd,
} from "@/lib/cloudinary/ads";
import { account, cloudinary } from "@/lib/cloudinary/client";
import { confirmPhoto, photoTicket } from "@/lib/cloudinary/photos";
import { TOOLS } from "@/lib/studio/limits";

const GIVE_UP_MS = 180_000;

const action: JobAction =
  (["fill", ...TOOLS] as const).find((name) => process.argv.includes(name)) ?? "generate";
/** The stock ad has a glass ring behind the bottle. */
const words: Record<JobAction, string> = {
  generate: "Luxurious, modern, minimal. Soft light and white flowers.",
  edit: "Make the light warmer, like a sunset.",
  background: "A white marble shelf in a bright bathroom.",
  remove: "the glass ring behind the bottle",
  fill: "",
};
const picture =
  action === "generate"
    ? "public/samples/products/perfume.jpg"
    : "public/samples/ads/perfume-full-portrait.jpg";

const started = Date.now();
const seconds = (since: number) => `${((Date.now() - since) / 1000).toFixed(1)} s`;

function report(name: string, passed: boolean, found: string) {
  console.log(`${passed ? "✅" : "❌"} ${name} (${found})`);
  if (!passed) process.exitCode = 1;
}

async function creditsUsed() {
  const usage: unknown = await cloudinary.api.usage();
  return z
    .object({ image_generation: z.object({ usage: z.number(), limit: z.number() }) })
    .parse(usage).image_generation;
}

async function agreed() {
  if (process.argv.includes("--yes")) return true;
  const terminal = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await terminal.question("Make one real picture with your credits? (yes/no) ");
  terminal.close();
  return answer.trim().toLowerCase() === "yes";
}

type Source = { publicId: string; cloudinaryId: string };

/** What the app's job does first. */
function begin(generationId: string, source: Source): Promise<Started | Filled> {
  if (action === "fill") return fillAd(generationId, source.publicId);
  const prompt = promptFor(action, words[action], 1);
  return startAd({ generationId, action, prompt, source });
}

/** Starts from a picture that isn't there. With a model that reads an address, the task fails. */
async function startWithoutPicture(): Promise<string> {
  const generationId = randomUUID();
  const start = await begin(generationId, {
    publicId: adPublicId(randomUUID()),
    cloudinaryId: "0".repeat(32),
  });
  if (start.state !== "started") return start.state === "failed" ? start.reason : start.state;
  for (let tries = 0; tries < 15; tries++) {
    await wait(2_000);
    const progress = await checkAd(generationId, start.taskId);
    if (progress.state !== "working") return progress.state === "failed" ? progress.reason : progress.state;
  }
  return "no answer";
}

async function status(url: string) {
  return (await fetch(url, { signal: AbortSignal.timeout(20_000) })).status;
}

async function main() {
  const { cloudName } = account();
  const missing = await startWithoutPicture();
  report("A picture that doesn't exist makes nothing", missing === "service_error", missing);
  if (!(await agreed())) return console.log("Nothing was made.");

  const user = `check_${randomUUID().slice(0, 8)}`;
  const generationId = randomUUID();
  const ticket = photoTicket(user);
  const before = await creditsUsed();
  try {
    const body = new FormData();
    for (const [name, value] of Object.entries(ticket.fields)) body.set(name, value);
    const file = await readFile(picture);
    body.set("file", new Blob([new Uint8Array(file)]));
    await fetch(ticket.uploadUrl, { method: "POST", body });
    const photo = await confirmPhoto(user, ticket.photoId);
    if (!photo) throw new Error("The test photo did not arrive.");

    const asked = Date.now();
    const start = await begin(generationId, photo);
    const accepted = start.state === "started" || start.state === "made";
    report("A private picture is accepted", accepted, start.state);
    if (!accepted) return;

    let progress: Progress = { state: start.state === "made" ? "made" : "working" };
    while (start.state === "started" && progress.state === "working" && Date.now() - asked < GIVE_UP_MS) {
      await wait(2_000);
      progress = await checkAd(generationId, start.taskId);
    }
    report("The picture is made in 90 seconds", progress.state === "made" && Date.now() - asked < 90_000, `${progress.state}, ${seconds(asked)}`);
    if (progress.state !== "made") return;

    const found = await findAd(generationId);
    if (!found) return report("The picture is at its own address", false, "nothing there");
    const again = await findAd(generationId);
    report("It is private, and a second look finds the same one", again?.cloudinaryId === found.cloudinaryId, `${found.width} × ${found.height} ${found.format}`);

    const address = (type: string) =>
      `https://res.cloudinary.com/${cloudName}/image/${type}/${adPublicId(generationId)}`;
    const [large, small] =
      action === "fill"
        ? [adUrls(found, "wide", null, "check"), adUrls(found, "wide", { text: "Bloom", tone: "dark" }, "check")]
        : [adUrls(found, "portrait", null, "check"), adUrls(found, "square", null, "check")];
    const [open, shut, shown, square, download] = await Promise.all([
      status(address("upload")),
      status(address("authenticated")),
      status(large.src),
      status(small.src),
      fetch(large.downloadUrl),
    ]);
    report("Its public address is refused", [401, 404].includes(open), `status ${open}`);
    report("Its private address needs a signature", shut === 401, `status ${shut}`);
    report("Signed addresses open", shown === 200 && square === 200, `status ${shown} and ${square}`);

    const path = join(await mkdtemp(join(tmpdir(), "admaker-")), "ad.png");
    await writeFile(path, Buffer.from(await download.arrayBuffer()));
    report("Download gives a file", download.status === 200, path);
  } finally {
    await cloudinary.api
      .delete_resources([adPublicId(generationId)], { type: "authenticated", invalidate: true })
      .catch(() => {});
    await cloudinary.api
      .delete_resources([adPublicId(generationId)], { type: "upload", invalidate: true })
      .catch(() => {});
    await cloudinary.api
      .delete_resources([ticket.fields.public_id], { type: "authenticated", invalidate: true })
      .catch(() => {});
    const after = await creditsUsed();
    console.log(
      `Cost ${after.usage - before.usage} Cloudinary credits. ${after.usage} of ${after.limit} used this month. Took ${seconds(started)}.`,
    );
  }
}

main().catch((problem) => {
  console.error(problem instanceof Error ? problem.message : "The check could not run.");
  process.exitCode = 1;
});

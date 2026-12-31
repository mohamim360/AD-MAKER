import "server-only";
import { z } from "zod";
import { type Action, actions } from "@/lib/actions";
import { fill } from "@/lib/actions/fill";
import { withTimeout } from "@/lib/with-timeout";
import { paddedAdUrl, trimmedAdUrl } from "./ad-urls";
import { account, cloudinary } from "./client";

/*
 * Making ads with Cloudinary's Image Generation. The jobs use four calls:
 *
 * - `startAd` asks for one picture. It is paid, so it is never sent twice.
 * - `fillAd` makes the 16:9 of an ad, in one call. It is paid too, so the same holds.
 * - `checkAd` asks how far it is.
 * - `findAd` makes a finished picture private and says what it is. It can run again at any
 *   time, because a picture's address comes from its attempt and never changes.
 *
 * `startAd` and `checkAd` are not in the SDK, so they use `fetch`. Cloudinary always saves
 * their result as a public picture. Nobody is given that address, and `findAd` closes it.
 */

/** The upload settings for results. `npm run setup:cloudinary` creates them. */
export const ADS_PRESET = "admaker_ads";
export const ADS_FOLDER = "generations";

const START_TIMEOUT_MS = 20_000;
const CALL_TIMEOUT_MS = 10_000;
/** It usually needs 6 to 9 seconds. */
const FILL_TIMEOUT_MS = 60_000;

export function adPublicId(generationId: string) {
  return `${ADS_FOLDER}/${generationId}`;
}

/** `refused` is about the words or the photo. Everything else is `service_error`. */
export type Failure = "refused" | "service_error";

/** Never the message, because it can hold the user's words or an address. */
const errorSchema = z.object({
  error: z.object({ code: z.string().optional(), category: z.string().optional() }),
});

const taskSchema = z.object({
  data: z.object({
    task_id: z.string().regex(/^[a-f0-9]{1,256}$/),
    status: z.enum(["pending", "processing", "completed", "failed"]),
    result: z
      .object({ assets: z.array(z.object({ storage: z.object({ storage_type: z.string() }) })) })
      .nullish(),
    error: z.object({ code: z.string().optional(), category: z.string().optional() }).nullish(),
  }),
});

async function call(path: string, timeout: number, body?: unknown) {
  const { cloudName, apiKey, apiSecret } = account();
  const response = await fetch(`https://api.cloudinary.com/v2/generate/${cloudName}/${path}`, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: `Basic ${Buffer.from(`${apiKey}:${apiSecret}`).toString("base64")}`,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(timeout),
  });
  const answer: unknown = await response.json().catch(() => null);
  return { status: response.status, answer };
}

/** `unknown` means it may have started, so the caller looks for the picture instead. */
export type Started =
  | { state: "started"; taskId: string }
  | { state: "failed"; reason: Failure }
  | { state: "unknown" };

/** The photo the model gets could not be read. That is our problem and not the user's words. */
const PHOTO_UNREADABLE = "MG_00706";

export type NewAd = {
  generationId: string;
  action: Action;
  prompt: string;
  /** The product photo, or the ad that is edited. */
  source: { publicId: string; cloudinaryId: string };
};

export async function startAd({
  generationId,
  action,
  prompt,
  source,
}: NewAd): Promise<Started> {
  const { model, size } = actions[action];
  let status: number;
  let answer: unknown;
  try {
    ({ status, answer } = await call("image_to_image", START_TIMEOUT_MS, {
      prompt,
      reference_images: [
        action === "generate"
          ? { source_type: "managed_asset", asset_id: source.cloudinaryId }
          : { source_type: "url", url: paddedAdUrl(source.publicId) },
      ],
      model: { id: model },
      image_size: size,
      format: "png",
      target: {
        target_type: "managed_asset",
        public_id: adPublicId(generationId),
        upload_preset: ADS_PRESET,
      },
      async: true,
    }));
  } catch (problem) {
    console.error(`Ad ${generationId}: no answer to the start (${nameOf(problem)})`);
    return { state: "unknown" };
  }

  if (status >= 400 && status < 500) {
    const code = errorSchema.safeParse(answer).data?.error.code ?? "no code";
    console.error(`Ad ${generationId}: not started, status ${status}, ${code}`);
    const refused = status === 422 && code !== PHOTO_UNREADABLE;
    return { state: "failed", reason: refused ? "refused" : "service_error" };
  }
  const task = taskSchema.safeParse(answer);
  if (status >= 300 || !task.success) {
    console.error(`Ad ${generationId}: unclear answer to the start, status ${status}`);
    return { state: "unknown" };
  }
  return { state: "started", taskId: task.data.data.task_id };
}

export type Progress =
  | { state: "working" }
  | { state: "made" }
  | { state: "failed"; reason: Failure };

/** An answer that doesn't arrive counts as "working", because the next one may. */
export async function checkAd(generationId: string, taskId: string): Promise<Progress> {
  let answer: unknown;
  try {
    ({ answer } = await call(`tasks/${taskId}`, CALL_TIMEOUT_MS));
  } catch {
    return { state: "working" };
  }
  const task = taskSchema.safeParse(answer);
  if (!task.success) return { state: "working" };

  const { status, result, error } = task.data.data;
  if (status === "failed") {
    console.error(`Ad ${generationId}: failed at Cloudinary, ${error?.code ?? "no code"}`);
    const refused = error?.category === "user_error" && error.code !== PHOTO_UNREADABLE;
    return { state: "failed", reason: refused ? "refused" : "service_error" };
  }
  if (status !== "completed") return { state: "working" };
  if (result?.assets[0]?.storage.storage_type !== "managed_asset") {
    // Cloudinary falls back to a temporary picture when the key may not upload.
    console.error(`Ad ${generationId}: made, but not saved. Check the API key's permissions.`);
    return { state: "failed", reason: "service_error" };
  }
  return { state: "made" };
}

/** What Cloudinary says about a finished ad. */
export type FinishedAd = {
  publicId: string;
  cloudinaryId: string;
  width: number;
  height: number;
  format: string;
};

/** Reads Cloudinary's answer about a picture that has to be private. */
function finishedAd(publicId: string, answer: unknown): FinishedAd {
  const picture = z
    .object({
      public_id: z.literal(publicId),
      type: z.literal("authenticated"),
      resource_type: z.literal("image"),
      asset_id: z.string().min(1),
      width: z.number().int().positive(),
      height: z.number().int().positive(),
      format: z.string().min(1),
    })
    .parse(answer);
  return {
    publicId,
    cloudinaryId: picture.asset_id,
    width: picture.width,
    height: picture.height,
    format: picture.format,
  };
}

/** The SDK rejects with one of these two shapes, and both can hold the whole request. */
const sdkErrorSchema = z.union([
  z.object({ http_code: z.number() }),
  z.object({ error: z.object({ http_code: z.number() }) }).transform(({ error }) => error),
]);

/** One SDK call. Null when Cloudinary says the picture isn't there. */
async function orMissing(request: Promise<unknown>): Promise<unknown> {
  try {
    return await withTimeout(request, CALL_TIMEOUT_MS);
  } catch (problem) {
    const status = sdkErrorSchema.safeParse(problem).data?.http_code;
    if (status === 404) return null;
    throw new Error(`Cloudinary could not look for an ad: ${status ?? nameOf(problem)}`);
  }
}

function nameOf(problem: unknown) {
  return problem instanceof Error ? problem.name : "unknown error";
}

/**
 * Makes a finished ad private, and says what it is. Null if there is no picture yet.
 * Throws if Cloudinary can't answer.
 */
export async function findAd(generationId: string): Promise<FinishedAd | null> {
  account();
  const publicId = adPublicId(generationId);
  const answer =
    (await orMissing(
      cloudinary.uploader.rename(publicId, publicId, {
        type: "upload",
        to_type: "authenticated",
        overwrite: false,
        invalidate: true,
      }),
    )) ??
    // Not public. It may be private already, from an earlier look.
    (await orMissing(
      cloudinary.api.resource(publicId, { type: "authenticated", resource_type: "image" }),
    ));
  if (!answer) return null;

  return finishedAd(publicId, answer);
}

export type Filled =
  | { state: "made"; picture: FinishedAd }
  | { state: "failed"; reason: Failure }
  | { state: "unknown" };

/** The SDK's own word for "no answer in time". The picture may still arrive. */
const SDK_TIMEOUT = 499;

/**
 * Paints the missing sides of an ad and saves only the result, private from the start.
 * Cloudinary reads our signed address of the ad, without its bars and its headline.
 */
export async function fillAd(generationId: string, sourceId: string): Promise<Filled> {
  account();
  const publicId = adPublicId(generationId);
  try {
    const answer: unknown = await withTimeout(
      cloudinary.uploader.upload(trimmedAdUrl(sourceId), {
        public_id: publicId,
        type: "authenticated",
        overwrite: false,
        format: "png",
        transformation: [{ ...fill.size, crop: "pad", background: "gen_fill" }],
      }),
      FILL_TIMEOUT_MS,
    );
    return { state: "made", picture: finishedAd(publicId, answer) };
  } catch (problem) {
    const status = sdkErrorSchema.safeParse(problem).data?.http_code;
    console.error(`Ad ${generationId}: no fill, ${status ?? nameOf(problem)}`);
    const isRefused = status && status >= 400 && status < SDK_TIMEOUT;
    return isRefused ? { state: "failed", reason: "service_error" } : { state: "unknown" };
  }
}

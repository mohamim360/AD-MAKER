import "server-only";
import { v2 as cloudinary } from "cloudinary";
import { z } from "zod";

export { cloudinary };

/** The SDK reads these from `CLOUDINARY_URL` by itself. */
export function account() {
  const { cloud_name: cloudName, api_key: apiKey, api_secret: apiSecret } = cloudinary.config();
  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error("CLOUDINARY_URL is missing or incomplete. See .env.example.");
  }
  return { cloudName, apiKey, apiSecret };
}

/** The SDK rejects with one of these two shapes, and both can hold the whole request. */
const sdkErrorSchema = z.union([
  z.object({ http_code: z.number() }),
  z.object({ error: z.object({ http_code: z.number() }) }).transform(({ error }) => error),
]);

/** Why an SDK call failed, as a status or the name of an error. Safe to log. */
export function reasonOf(problem: unknown): number | string {
  const status = sdkErrorSchema.safeParse(problem).data?.http_code;
  return status ?? (problem instanceof Error ? problem.name : "unknown error");
}

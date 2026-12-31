import "server-only";
import { v2 as cloudinary } from "cloudinary";

export { cloudinary };

/** The SDK reads these from `CLOUDINARY_URL` by itself. */
export function account() {
  const { cloud_name: cloudName, api_key: apiKey, api_secret: apiSecret } = cloudinary.config();
  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error("CLOUDINARY_URL is missing or incomplete. See .env.example.");
  }
  return { cloudName, apiKey, apiSecret };
}

/** Gives up on a call after `ms`. The SDK's own `timeout` never does. */
export async function withTimeout<Result>(call: Promise<Result>, ms: number): Promise<Result> {
  let timer: NodeJS.Timeout | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`No answer in ${ms} ms`)), ms);
  });
  try {
    return await Promise.race([call, late]);
  } finally {
    clearTimeout(timer);
  }
}

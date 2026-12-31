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

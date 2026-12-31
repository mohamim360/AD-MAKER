/*
 * Creates or fixes the upload preset for finished ads, on the Cloudinary account in `.env`.
 *
 *   npm run setup:cloudinary
 *
 * Without it, results use the account's default preset, and that one may replace a picture
 * that exists. It touches no other setting, and running it again changes nothing.
 */
import "dotenv/config";
import { z } from "zod";
import { ADS_FOLDER, ADS_PRESET } from "@/lib/cloudinary/ads";
import { account, cloudinary } from "@/lib/cloudinary/client";
import { withTimeout } from "@/lib/with-timeout";

const TIMEOUT_MS = 20_000;

/** Built on every call, because the SDK empties the objects it is given. */
const wanted = () => ({
  overwrite: false,
  unique_filename: false,
  use_filename: false,
  asset_folder: ADS_FOLDER,
});

const presetSchema = z.object({
  unsigned: z.boolean(),
  settings: z.record(z.string(), z.unknown()),
});

/** The preset as it is now, or null. */
async function current() {
  try {
    const answer = await withTimeout(cloudinary.api.upload_preset(ADS_PRESET), TIMEOUT_MS);
    return presetSchema.parse(answer);
  } catch (problem) {
    const refusal = z.object({ error: z.object({ http_code: z.number() }) }).safeParse(problem);
    if (refusal.data?.error.http_code === 404) return null;
    throw new Error(`Cloudinary could not read the preset (${refusal.data?.error.http_code})`);
  }
}

/** The settings that are not as they should be. */
function wrong(preset: z.infer<typeof presetSchema>) {
  const names = Object.entries(wanted())
    .filter(([name, value]) => (preset.settings[name] ?? false) !== value)
    .map(([name]) => name);
  return preset.unsigned ? ["unsigned", ...names] : names;
}

async function main() {
  account();
  const before = await current();
  if (before && !wrong(before).length) {
    console.log(`✅ ${ADS_PRESET} is already right.`);
    return;
  }
  await withTimeout(
    before
      ? cloudinary.api.update_upload_preset(ADS_PRESET, { unsigned: false, ...wanted() })
      : cloudinary.api.create_upload_preset({ name: ADS_PRESET, unsigned: false, ...wanted() }),
    TIMEOUT_MS,
  );
  const after = await current();
  const left = after ? wrong(after) : ["everything"];
  if (left.length) throw new Error(`${ADS_PRESET} is still wrong: ${left.join(", ")}`);
  console.log(`✅ ${ADS_PRESET} is ${before ? `fixed (${wrong(before).join(", ")})` : "created"}.`);
}

main().catch((problem) => {
  console.error(problem instanceof Error ? problem.message : "Cloudinary refused the preset.");
  process.exitCode = 1;
});

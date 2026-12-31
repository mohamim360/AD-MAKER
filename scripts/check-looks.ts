/*
 * Proves that headlines, crops and file names work on the real Cloudinary account, and
 * saves a page with every picture to look at.
 *
 *   npm run check:looks
 *
 * It uploads stock ads as private files and deletes them at the end. Nothing in it uses AI.
 * It costs about 0.1 of the plan's monthly credits, and never prints an address.
 */
import "dotenv/config";
import { randomUUID } from "node:crypto";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { adUrls, canDraw, type Picture } from "@/lib/cloudinary/ad-urls";
import { account, cloudinary } from "@/lib/cloudinary/client";
import type { AdFormat } from "@/lib/data/types";
import { fileNameOf } from "@/lib/studio/file-name";
import type { Headline } from "@/lib/studio/headline";
import { setHeadlineSchema } from "@/lib/studio/schemas";

const TIMEOUT_MS = 30_000;
const GROUP = 7;
const run = `checks/${randomUUID().slice(0, 8)}`;

const dark = (text: string): Headline => ({ text, tone: "dark" });
const light = (text: string): Headline => ({ text, tone: "light" });

/**
 * Signs, other alphabets and long words that broke an address or a drawing before. No status
 * tells that Cloudinary cut a text, so look for "…" on the page.
 */
const texts = [
  "Don't stop (now)! 50% off, ok?",
  "a/b # & \" $(price) {x} [y] <z> \\ : ; =",
  "1 + 1 @ home * ~ | ^ `",
  "Café déjà vu, señor",
  "প্রতিটি ফোঁটায় উজ্জ্বলতা",
  "توهج في كل قطرة",
  "每一滴都闪耀",
  "Сияние в каждой капле ♥",
  "Extraordinarilylongwordwithoutanyspaces!",
  "Glow in every single drop ♥",
  "توهج في كل قطرة من العطر كل يوم",
  "每一滴都闪耀每一滴都闪耀每一滴都闪耀每一滴",
  "WWW.MAMMAMIAWOMENSWEAR.COM",
  "I",
];

const stock = [
  { name: "perfume-full", headline: dark("Glow in every drop") },
  { name: "coffee-full", headline: light("Slow mornings, made better") },
  { name: "headphones-close", headline: dark("Hear what you were missing") },
  { name: "sneaker-low", headline: light("Run lighter") },
  { name: "skincare-full", headline: dark("Soft skin, morning and night") },
];

type Shown = { caption: string; file: string };
const shown: Shown[] = [];
const downloads: { file: string; bytes: Buffer }[] = [];

function report(name: string, passed: boolean, found: string) {
  console.log(`${passed ? "✅" : "❌"} ${name} (${found})`);
  if (!passed) process.exitCode = 1;
}

/** One more try when no answer arrives. A refusal is an answer, so it is never retried. */
function get(url: string) {
  const once = async () => {
    const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    const bytes = Buffer.from(await response.arrayBuffer());
    return { ok: response.ok, status: response.status, headers: response.headers, bytes };
  };
  return once().catch(once);
}

/** A few at a time, because all of them at once are too much for a slow connection. */
async function inGroups<Item, Found>(items: Item[], work: (item: Item, index: number) => Promise<Found>) {
  const found: Found[] = [];
  for (let start = 0; start < items.length; start += GROUP) {
    const group = items.slice(start, start + GROUP);
    found.push(...(await Promise.all(group.map((item, index) => work(item, start + index)))));
  }
  return found;
}

/** A stock ad as a private PNG, like the ones the model makes. */
async function upload(file: string, name: string, bars = false): Promise<Picture> {
  const { public_id, width, height } = await cloudinary.uploader.upload(
    `public/samples/ads/${file}.jpg`,
    {
      public_id: `${run}/${name}`,
      type: "authenticated",
      overwrite: false,
      format: "png",
      // Black bars, so that one that shows can't be missed.
      ...(bars && { transformation: [{ aspect_ratio: "3:4", crop: "pad", background: "black" }] }),
    },
  );
  return { publicId: public_id, width, height };
}

/** Downloads one shape and keeps it for the page. The size is in a PNG's first bytes. */
async function download(ad: Picture, format: AdFormat, headline: Headline | null, name: string) {
  const image = adUrls(ad, format, headline, name);
  const [answer, preview] = await Promise.all([get(image.downloadUrl), get(image.src)]);
  const { bytes } = answer;
  const isPng = answer.ok && bytes.subarray(1, 4).toString() === "PNG";
  const width = isPng ? bytes.readUInt32BE(16) : 0;
  const height = isPng ? bytes.readUInt32BE(20) : 0;
  if (isPng) {
    downloads.push({ file: image.fileName, bytes });
    shown.push({ caption: `${name}, ${width} × ${height}`, file: image.fileName });
  }
  const header = answer.headers.get("content-disposition") ?? "";
  return {
    opened: answer.ok && preview.ok,
    named: header.includes(`"${image.fileName}"`),
    ratio: height ? width / height : 0,
  };
}

const ratios: Record<AdFormat, number> = { square: 1, portrait: 0.8, wide: 1.78 };

async function checkShapes(ads: Picture[], barred: Picture, wide: Picture) {
  const jobs = stock.flatMap(({ name, headline }, index) =>
    (["portrait", "square"] as const).flatMap((format) =>
      // A clean one of each, for the first two only, because those shapes are the same for all.
      (index < 2 ? [headline, null] : [headline]).map((words) => ({
        ad: ads[index],
        format: format as AdFormat,
        headline: words,
        name: `${name}-${format}-${words ? "words" : "clean"}`,
      })),
    ),
  );
  jobs.push(
    { ad: barred, format: "portrait", headline: null, name: "bars-portrait-clean" },
    { ad: barred, format: "square", headline: null, name: "bars-square-clean" },
    { ad: wide, format: "wide", headline: null, name: "perfume-wide-clean" },
    { ad: wide, format: "wide", headline: dark("Glow in every drop"), name: "perfume-wide-words" },
    { ad: wide, format: "wide", headline: dark("Slow mornings, made so much better"), name: "perfume-wide-long" },
  );
  const found = await inGroups(jobs, async (job) => ({
    ...job,
    ...(await download(job.ad, job.format, job.headline, job.name)),
  }));
  const all = found.length;
  const count = (test: (one: (typeof found)[number]) => boolean) => found.filter(test).length;
  const opened = count(({ opened }) => opened);
  const named = count(({ named }) => named);
  const shaped = count(({ ratio, format }) => Math.abs(ratio - ratios[format]) < 0.01);
  report("Every shape opens, with and without a headline", opened === all, `${opened} of ${all}`);
  report("Every download has its shape", shaped === all, `${shaped} of ${all}`);
  report("Every download has its own name", named === all, `${named} of ${all}`);
}

async function checkTexts(ad: Picture) {
  const clean = await get(adUrls(ad, "portrait", null, "ad").src);
  const wrong: string[] = [];
  await inGroups(texts, async (text, index) => {
    const parsed = parse(text);
    if (!parsed.success) return wrong.push(`${index + 1} is not accepted`);
    const { ok, status, bytes } = await get(adUrls(ad, "portrait", dark(parsed.data.text), "ad").src);
    if (!ok) return wrong.push(`${index + 1} answers ${status}`);
    // A text that Cloudinary leaves out gives the clean picture and no error.
    if (bytes.equals(clean.bytes)) return wrong.push(`${index + 1} is not drawn`);
    const file = `text-${index + 1}.jpg`;
    downloads.push({ file, bytes });
    shown.push({ caption: text, file });
  });
  report("Signs, alphabets and long words are drawn", !wrong.length, wrong.join(", ") || `${texts.length} texts`);
}

/** What the server does with a typed headline. */
const parse = (text: string) =>
  setHeadlineSchema.safeParse({ chatId: randomUUID(), adId: randomUUID(), text, tone: "dark" });

function checkWords() {
  const refused = ["Hot 🔥", "x".repeat(41), "I ❤️ it"].filter((text) => !parse(text).success).length;
  report("Emoji and 41 characters are refused", refused === 3, `${refused} of 3`);
  const tidy = parse("  Glow \n in   every\tdrop ").data?.text;
  report("Spaces and new lines become one space", tidy === "Glow in every drop", `${tidy}`);

  const names = [
    fileNameOf({ headline: "Glow in every drop!", chatTitle: "Perfume", place: 2, format: "wide" }),
    fileNameOf({ headline: null, chatTitle: "Café ad, v1.2", place: null, format: "portrait" }),
    fileNameOf({ headline: "每一滴都闪耀", chatTitle: "ফোঁটা", place: 1, format: "square" }),
    fileNameOf({ headline: null, chatTitle: "ফোঁটা", place: null, format: "square" }),
  ].join(", ");
  const expected = "glow-in-every-drop-ad-2-16x9, cafe-ad-v1-2-edit-4x5, ad-1-1x1, ad-edit-1x1";
  report("File names are readable", names === expected, names);
}

async function checkAddresses(ad: Picture) {
  const { src, downloadUrl } = adUrls(ad, "portrait", dark("Bloom"), "bloom-ad-1-4x5");
  const changed = await Promise.all(
    [src.replace("Bloom", "Gloom"), downloadUrl.replace("bloom-ad", "other-ad")].map(get),
  );
  const statuses = changed.map(({ status }) => status).join(" and ");
  report("A changed word or name breaks the signature", statuses === "401 and 401", `status ${statuses}`);
  report("No address has AI in it", !/gen_|e_upscale/.test(src + downloadUrl), "none");
  const [real, missing] = await Promise.all([
    canDraw(ad, dark("Bloom")),
    canDraw({ ...ad, publicId: `${run}/missing` }, dark("Bloom")),
  ]);
  report("A headline that can't be drawn is noticed", real && !missing, `drawn ${real}, missing picture ${missing}`);
}

async function savePage() {
  const folder = await mkdtemp(join(tmpdir(), "admaker-looks-"));
  await Promise.all(downloads.map(({ file, bytes }) => writeFile(join(folder, file), bytes)));
  const figures = shown
    .sort((a, b) => a.file.localeCompare(b.file))
    .map(({ caption, file }) => {
      const words = caption.replace(/[&<>]/g, (sign) => `&#${sign.charCodeAt(0)};`);
      return `<figure><img src="${file}" height="380"><figcaption>${words}</figcaption></figure>`;
    });
  const style = "body{display:flex;flex-wrap:wrap;font:14px sans-serif;background:#ddd}figure{margin:8px}";
  await writeFile(join(folder, "index.html"), `<meta charset="utf-8"><style>${style}</style>${figures.join("")}`);
  console.log(`\nLook at the pictures: ${join(folder, "index.html")}`);
}

async function main() {
  account();
  checkWords();
  try {
    const [barred, wide, ...ads] = await Promise.all([
      upload("perfume-full-portrait", "bars", true),
      upload("perfume-full-wide", "wide"),
      ...stock.map(({ name }) => upload(`${name}-portrait`, name)),
    ]);
    await checkAddresses(ads[0]);
    await checkTexts(ads[0]);
    await checkShapes(ads, barred, wide);
    await savePage();
  } finally {
    await cloudinary.api.delete_resources_by_prefix(`${run}/`, {
      type: "authenticated",
      invalidate: true,
    });
  }
}

main().catch((problem) => {
  // The SDK's errors hold the whole request, so only a plain message is shown.
  console.error(problem instanceof Error ? problem.message : "The check could not run.");
  process.exitCode = 1;
});

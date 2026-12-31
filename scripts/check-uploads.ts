/*
 * Proves that product photos are private, on the real Cloudinary account.
 *
 *   npm run check:uploads
 *
 * Two made up users upload a photo each through the app's own functions, and then
 * everything that must be refused is tried. It costs no generations, deletes only the
 * files it made, and never prints a key or an address.
 */
import "dotenv/config";
import { createHash, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { z } from "zod";
import { account, cloudinary } from "@/lib/cloudinary/client";
import {
  confirmPhoto,
  type PhotoTicket,
  photoTicket,
  signedPhotoUrl,
} from "@/lib/cloudinary/photos";

const TIMEOUT_MS = 20_000;

type Fields = Record<string, string>;
/** `reason` is why Cloudinary refused a picture. */
type Answer = { status: number; body: unknown; reason: string };

/** One more try when no answer arrives. A refusal is an answer, so it is never retried. */
async function ask(url: string, init: () => RequestInit = () => ({})): Promise<Answer> {
  const once = async () => {
    const response = await fetch(url, { ...init(), signal: AbortSignal.timeout(TIMEOUT_MS) });
    const text = await response.text();
    const isJson = response.headers.get("content-type")?.includes("json");
    return {
      status: response.status,
      body: isJson ? JSON.parse(text) : null,
      reason: response.headers.get("x-cld-error") ?? "",
    };
  };
  return once().catch(once);
}

function upload(ticket: PhotoTicket, file: Buffer, fields: Fields = ticket.fields) {
  return ask(ticket.uploadUrl, () => {
    const body = new FormData();
    for (const [name, value] of Object.entries(fields)) body.set(name, value);
    body.set("file", new Blob([new Uint8Array(file)]));
    return { method: "POST", body };
  });
}

function sign(fields: Fields): Fields {
  const { apiKey, apiSecret } = account();
  const signature = cloudinary.utils.api_sign_request(fields, apiSecret);
  return { ...fields, signature, api_key: apiKey };
}

/** A ticket's fields without its signature, to change them and sign them again. */
function unsigned(ticket: PhotoTicket): Fields {
  const fields = { ...ticket.fields };
  delete fields.signature;
  delete fields.api_key;
  return fields;
}

type Check = { name: string; passed: boolean; found: string };

async function check(
  name: string,
  run: () => Promise<{ passed: boolean; found: string }>,
): Promise<Check> {
  try {
    return { name, ...(await run()) };
  } catch (problem) {
    return { name, passed: false, found: problem instanceof Error ? problem.message : "failed" };
  }
}

/** Passes when the answer has one of these statuses. */
const answers = (name: string, statuses: number[], request: () => Promise<Answer>) =>
  check(name, async () => {
    const { status } = await request();
    return { passed: statuses.includes(status), found: `status ${status}` };
  });

const refused = [400, 401, 403, 404];

async function main() {
  const { cloudName } = account();
  const run = `check_${randomUUID().slice(0, 8)}`;
  const userA = `${run}_a`;
  const userB = `${run}_b`;
  const [photo, otherPhoto] = await Promise.all(
    ["perfume", "sneaker"].map((name) => readFile(`public/samples/products/${name}.jpg`)),
  );
  const fingerprint = createHash("md5").update(photo).digest("hex");
  const ticketA = photoTicket(userA);
  const ticketB = photoTicket(userB);
  const publicPicture = sign({
    public_id: `users/${userA}/public`,
    asset_folder: `users/${userA}`,
    timestamp: ticketA.fields.timestamp,
  });

  let publicUrl = "";

  const groups: [string, Check[]][] = [];
  try {
    const uploaded = await Promise.all([
      answers("User A's signed upload works", [200], () => upload(ticketA, photo)),
      answers("User B's signed upload works", [200], () => upload(ticketB, otherPhoto)),
      answers("A public picture, for the settings below", [200], async () => {
        const answer = await upload(ticketA, photo, publicPicture);
        publicUrl = z.object({ secure_url: z.url() }).parse(answer.body).secure_url;
        return answer;
      }),
    ]);

    const publicIdA = ticketA.fields.public_id;
    const urlA = signedPhotoUrl(publicIdA);
    const urlB = signedPhotoUrl(ticketB.fields.public_id);
    const signature = /s--[\w-]+--/;
    const thumbnail = urlA.replace(new RegExp(`${signature.source}/`), "");
    const at = (type: string, rest: string) =>
      `https://res.cloudinary.com/${cloudName}/image/${type}/${rest}`;

    // Every try gets its own ticket, so none can pass because another one failed.
    const changed = (changes: Fields) => {
      const ticket = photoTicket(userA);
      return upload(ticket, photo, { ...ticket.fields, ...changes });
    };
    const file = (contents: Buffer) => upload(photoTicket(userA), contents);

    const [controls, uploads, views, others, settings] = await Promise.all([
      Promise.all([
        answers("A signed address opens", [200], () => ask(urlA)),
        check("The owner's photo is confirmed, with its fingerprint", async () => {
          const found = await confirmPhoto(userA, ticketA.photoId);
          return { passed: found?.fingerprint === fingerprint, found: found ? "found" : "nothing" };
        }),
      ]),
      Promise.all([
        answers("Upload without a signature", refused, () => {
          const ticket = photoTicket(userA);
          return upload(ticket, photo, unsigned(ticket));
        }),
        answers("Upload made public by changing its type", [401], () =>
          changed({ type: "upload" }),
        ),
        answers("Upload that may replace a photo", [401], () => changed({ overwrite: "true" })),
        answers("Upload with a ticket from two hours ago", refused, () => {
          const ticket = photoTicket(userA);
          const timestamp = String(Number(ticket.fields.timestamp) - 7200);
          return upload(ticket, photo, sign({ ...unsigned(ticket), timestamp }));
        }),
        answers("Text file named as a photo", refused, () => file(Buffer.from("not a photo"))),
        answers("GIF", refused, () =>
          file(Buffer.from("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", "base64")),
        ),
        check("Second file on a used ticket changes nothing", async () => {
          const { status } = await upload(ticketA, otherPhoto);
          const found = await confirmPhoto(userA, ticketA.photoId);
          return {
            passed: found?.fingerprint === fingerprint,
            found: `status ${status}, the photo is ${found?.fingerprint === fingerprint ? "the same" : "different"}`,
          };
        }),
      ]),
      Promise.all([
        answers("Photo without a signature", [401], () => ask(at("authenticated", publicIdA))),
        answers("Thumbnail without a signature", [401], () => ask(thumbnail)),
        answers("Signed address with another size", [401], () =>
          ask(urlA.replace("w_400", "w_401")),
        ),
        answers("Photo at a public address", [401, 404], () => ask(at("upload", publicIdA))),
        answers("List of photos without a key", [401], () =>
          ask(`https://api.cloudinary.com/v1_1/${cloudName}/resources/image/authenticated`),
        ),
      ]),
      Promise.all([
        check("User B sends the id of user A's photo", async () => {
          const found = await confirmPhoto(userB, ticketA.photoId);
          return { passed: found === null, found: found ? "found" : "nothing" };
        }),
        answers("User A's ticket pointed at user B's folder", [401], () =>
          changed({
            public_id: `users/${userB}/uploads/${randomUUID()}`,
            asset_folder: `users/${userB}/uploads`,
          }),
        ),
        answers("User A's signature on user B's photo", [401], () =>
          ask(urlB.replace(signature, signature.exec(urlA)?.[0] ?? "")),
        ),
      ]),
      Promise.all([
        answers("The public picture opens, so the next line means something", [200], () =>
          ask(publicUrl),
        ),
        check("Strict transformations: resize a public picture, unsigned", async () => {
          const { status, reason } = await ask(
            at("upload", `c_fill,h_41,w_77/${publicPicture.public_id}`),
          );
          // Refused because of the resize, and not because the picture is closed anyway.
          const passed = status === 401 && /^Transformation .+ is not allowed/.test(reason);
          return { passed, found: `status ${status}` };
        }),
        answers("Remote pictures fetched through the account, unsigned", [401], () =>
          ask(at("fetch", "https://res.cloudinary.com/demo/image/upload/sample.jpg")),
        ),
      ]),
    ]);
    groups.push(
      ["Works for the owner", [...uploaded, ...controls]],
      ["Refused: unsigned or changed uploads", uploads],
      ["Refused: opening a photo without our signature", views],
      ["Refused: another user", others],
      ["Account settings", settings],
    );
  } finally {
    // Only what starts with this run's own made up users.
    await Promise.all(
      ["authenticated", "upload"].map((type) =>
        cloudinary.api.delete_resources_by_prefix(`users/${run}_`, {
          type,
          resource_type: "image",
          invalidate: true,
        }),
      ),
    ).catch(() => {
      process.exitCode = 1;
      console.error(`Clean up failed. Delete the folders users/${run}_a and users/${run}_b.`);
    });
    await Promise.allSettled(
      [userA, userB].map((user) => cloudinary.api.delete_folder(`users/${user}`)),
    );
  }

  for (const [title, checks] of groups) {
    console.log(`\n${title}`);
    for (const { name, passed, found } of checks) {
      console.log(`  ${passed ? "✅" : "❌"} ${name} (${found})`);
    }
  }
  const all = groups.flatMap(([, checks]) => checks);
  const failed = all.filter(({ passed }) => !passed);
  console.log(`\n${all.length - failed.length} of ${all.length} passed.`);
  if (failed.length) process.exitCode = 1;
}

main().catch((problem) => {
  console.error(problem instanceof Error ? problem.message : "The check could not run.");
  process.exitCode = 1;
});

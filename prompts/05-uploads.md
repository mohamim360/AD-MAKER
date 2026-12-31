# 05 · Product photo uploads

Status: done

<!-- review → approved → done, or dropped. Only the user approves. -->

**Request:** Connect Cloudinary using the Cloudinary skills and make the product photo upload work. Upload straight from the browser to a private place in the user's folder that our server picks and signs. And when they press generate, check with Cloudinary that the file really is the user's image before saving the chat with it. Show photos only through signed URLs and add a scripts that prove unsigned and other user requests are refused.

## Goal

A signed in user picks a product photo. It goes straight from the browser to a private place in their own Cloudinary folder, and shows in the studio through a signed address. When they press Generate, the server asks Cloudinary whether that file really is their image, and only then saves the chat, the photo and the prompt. `npm run check:uploads` proves that everyone else is refused.

## Out of scope

- Making ads, charging credits, and saving anything for Edit or Try again. They keep answering "Making new ads isn’t connected yet."
- Deleting uploaded photos that were never sent. The cleanup job (`npm run sweep`) does it later, as `docs/data-model.md` says.
- A limit on how many photos one user can upload.
- Signed addresses for ads, crops and downloads. They come with the first real ads.

## Decisions

Answered in the question panel:

- Decision: **the sample chats keep their local pictures** until real ads exist. They are stock pictures in `public/samples`, seeded into one development account, and no user's photo is among them. The other option uploads the five sample photos and changes five `Asset` rows in the hosted database.

Approved with this plan:

- Decision: add **one package, `cloudinary` 2.12.1** (the official Node SDK, pinned), because the skills say to let the SDK sign and never do it by hand. `next-cloudinary` is not added. Its `CldImage` makes unsigned addresses, which private photos refuse, and its upload widget signs whatever the browser asks for.
- Decision: create one Clerk test user, `max+clerk_test@example.com`, to prove the refusals in the real app, and delete it at the end.

Defaults picked:

- Decision: **Generate saves and does not make ads.** The chat opens with the user's photo and prompt, and a short line says "Your photo and prompt are saved. Making ads isn’t connected yet, so no credits were used." No `Generation` row is written and nothing is charged, because a queued ad that nothing will ever make would be a lie. The first real ads plan removes the line.
- Decision: both Generate buttons save, the one on New chat and the one in an open chat. In an open chat the photo is optional, as the data model says.
- Decision: the browser sends back **only the photo's id**, a UUID. The server builds the address from the caller's own user id plus that id, so a user has no way to even name someone else's photo.
- Decision: `lib/data` gets confirmed facts and never what the browser said, so size, format and fingerprint always come from Cloudinary.
- Decision: the preview after an upload also uses a signed address, which the server sends with the ticket. It then shows the stored photo and proves the upload worked.
- Decision: one picture size for all four places (400 px at most, automatic format and quality), so each photo costs one or two small transformations and not eight.
- Decision: signed pictures skip Next.js's image optimizer (`unoptimized`). The optimizer would keep its own copy on our server after the photo is deleted. No host is added to `next.config.ts`, so a forgotten place fails loudly.
- Decision: `CLOUDINARY_URL` is the only variable the app reads, because the SDK loads it by itself and it can't be half filled in. The other three `CLOUDINARY_` lines in `.env` are not used and can stay or go.
- Decision: a server action hands out the ticket, like the rest of the studio, and the browser waits up to 2 minutes for the upload. On the connection used for testing, 10 MB takes over 40 seconds.
- Decision: no upload preset. The skill suggests one for shared settings, but here every setting is signed per upload, and a preset would be a second place that could change without a commit.

## Context

- Skills: `cloudinary-upload` 1.0.3, `cloudinary-next` 1.2.3, `cloudinary-docs`, `prisma-8`.
- Docs: https://cloudinary.com/documentation/authentication_signatures, `/image_upload_api_reference_upload`, `/admin_api_resources_get_details_of_a_single_resource_by_public_id`, `/control_access_to_media`, `/delivery_url_signatures`, `/folder_modes`, `/client_side_uploading`. Next.js: `app/api-reference/components/image.md` (`unoptimized`) and `app/guides/server-actions.md`, both bundled.
- Repo: `docs/data-model.md`, `lib/data/*`, `lib/studio/*`, `app/studio/*`, `prisma/seed.ts`, plans 02 and 04.
- The plugin's Cloudinary MCP servers were not signed in, so the facts below come from the docs and from tests on the real account. All test files were deleted.

Facts tested on the account on 31 December 2026:

| Test | Answer |
|---|---|
| Folder mode | dynamic, so `asset_folder` is sent as well as the path in `public_id` |
| Upload with a signed ticket, `type: authenticated` | 200, private, in the user's folder |
| Ticket with another `public_id`, another `type`, or `type` left out | 401 Invalid Signature |
| Ticket older than one hour | 400 Stale request |
| Upload with no signature | 400 |
| Same ticket again with another file, `overwrite: false` | 200 with `existing: true`, and the first photo is unchanged |
| Text, SVG and GIF files | 400, not allowed |
| Same ticket sent to the `raw` or `video` address | 400 |
| Signed address | 200 |
| Unsigned address, a changed size, or one photo's signature on another photo | 401 |
| The same photo as a public address | 404 |
| Fetching a remote picture through our account, unsigned | 401, the restriction is on |
| **Resizing a public picture, unsigned** | **200, so strict transformations are off** |
| Admin lookup with `media_metadata: true` | returns `etag`, which is the file's MD5, and takes about 1.6 s from here |
| Admin lookup of another user's photo id | 404 |
| 26 megapixel photo | uploads and shows, so no pixel rule is needed |
| Longer signatures (`long_url_signature`) | 401 on this account, so the normal ones are used |

Tested on a throwaway PostgreSQL 16 server built from the committed migration:

- `User.upsert` with `update: { id }` adds the row or finds it, returns it, and locks it, in one trip. Five first sends at once by a new user all worked, and a "deleted" mark waited for the save to finish.
- The same request twice at once saved one chat. The other got SQL state 23505, from the photo's `publicId` and not from `requestId`, just as the data model warns.

`CLI.CONFIG_UNREADABLE`, unexplained in plan 04, happens when Prisma's CLI starts in a folder written with a small `c:`. Run it from `C:/`.

## Design

- **Principle:** never trust the browser with a name or a fact. The server picks the address, the signature locks it, and Cloudinary confirms what arrived.
- **Data:** no schema change and no migration. An upload writes the `Asset` columns that already exist: `publicId`, `cloudinaryId` (`asset_id`), `fingerprint` (`etag`), `width`, `height` and `format`.
- **Address:** `users/<Clerk user id>/uploads/<photo id>`. Account deletion can later remove everything under `users/<id>/`. Sample ids start with `samples/`, so the two never mix.
- **Flow (upload):**
  1. The browser checks type and size, only to answer fast.
  2. `signUpload()` → `requireUserId()` → a new UUID → the ticket: the upload address, the signed fields, the photo id and the signed preview address.
  3. The browser posts the file and the fields to Cloudinary. [network call]
  4. The browser keeps `{ photoId, previewUrl }`. Nothing is saved in our database.
- **Signed fields:** `allowed_formats=jpg,png,webp`, `asset_folder`, `overwrite=false`, `public_id`, `timestamp`, `type=authenticated`. Changing any of them breaks the signature.
- **Flow (Generate):**
  1. `requireUserId()` → zod → the plan's variation limit.
  2. `confirmPhoto(userId, photoId)` builds the address from the caller's id and asks the Admin API, with our own 10 s timeout. [network call] The answer is checked with zod: the exact address, `authenticated`, an image, JPG, PNG or WebP, and 10 MB at most.
  3. [transaction] add or lock the `User` and stop if it is marked deleted → add the `Chat`, or move `lastMessageAt` on the caller's own chat, where 0 rows means not found → add the `Asset` → add the `Message`.
  4. On 23505, look for a message with this `requestId`. If there is one, open its chat. If not, the photo is already in a chat.
  5. `refresh()`, then `redirect()` to the new chat.
- **Flow (show):** `lib/data/images.ts` turns a `publicId` into a signed address while the page is read, after the query has filtered by `userId`. Addresses are never saved.
- **Invariants:**
  - 1, ownership. The address is built from the caller's id, and every query filters by it. Someone else's photo and a missing photo give the same answer.
  - 3, idempotency. `requestId` and `publicId` are unique, and a repeat opens the chat it already made.
  - 5, no transaction across a network call. Cloudinary is asked first, and the transaction starts after.
  - 6, pixels never change. `overwrite=false` is inside the signature, so even the owner can't swap a photo after it was checked.
  - 9 and 10. Zod checks the input and Cloudinary's answer, and the lookup has a real time limit.
  - 2, 4, 7 and 8 are not touched, because nothing is charged or generated.
- **Failure modes:**
  - The ticket is made and the upload fails: nothing was saved. The user sees an error and picks again with a new ticket.
  - The photo is uploaded and never sent: a leftover private file, for the cleanup job.
  - Cloudinary can't be reached on Generate: nothing is saved, the prompt stays in the box, and the user can press again.
  - The server dies during the save: Postgres undoes all of it.
  - The save worked and the answer was lost: pressing again sends the same `requestId` and opens the chat that exists.
- **Trade-offs:**
  - Asking the Admin API on each new photo, over trusting the signed answer the browser could pass along. It costs about 1.6 s and one of 500 lookups an hour on the free Cloudinary plan, and in return every fact comes straight from the source.
  - Signed addresses don't expire on this Cloudinary plan. A user who shares one shares that picture until it is deleted. Expiring links are a paid feature.

### The code that matters

```ts
// lib/cloudinary/photos.ts
const folderOf = (userId: string) => `users/${userId}/uploads`;

const fields = {
  allowed_formats: "jpg,png,webp",
  asset_folder: folderOf(userId),
  overwrite: "false",
  public_id: `${folderOf(userId)}/${photoId}`,
  timestamp: Math.floor(Date.now() / 1000), // seconds
  type: "authenticated",
};
cloudinary.utils.api_sign_request(fields, secret);

cloudinary.api.resource(publicId, { type: "authenticated", resource_type: "image", media_metadata: true });

cloudinary.url(publicId, {
  type: "authenticated", sign_url: true, secure: true, force_version: false,
  transformation: [{ width: 400, height: 400, crop: "limit" }, { quality: "auto", fetch_format: "auto" }],
});
```

The SDK empties the option objects it is given, so build them new on every call. Its own `timeout` never stops a request, so `lib/cloudinary/client.ts` wraps calls in ours.

### The script

`npm run check:uploads` runs `scripts/check-uploads.ts` against the real account, with two made up users and the app's own functions, not copies of them. It runs its checks side by side in under a minute, deletes only the files it made even when a check fails, prints ✅ or ❌ per line, never prints a key or an address, and exits with an error if one fails.

- **Controls:** a signed upload works, a signed address opens, and the owner's photo is confirmed. Without these, a refusal could just mean that everything is broken.
- **Unsigned:** no signature, a changed folder, a changed type, an old ticket, a second file on a used ticket, a GIF and a text file. Then the photo and its thumbnail without a signature, with a changed size, and as a public address, and the photo list without a key.
- **Other user:** user B asks to use A's photo and gets nothing, A's ticket can't write into B's folder, and A's signature doesn't open B's photo.
- **Account settings:** strict transformations, tested on a public picture the script uploads itself, and remote fetching.

## Cost

0 generations. Cloudinary: a few small test photos, well under 1 of the 25 monthly credits (0.16 is used today).

## Steps

On a new branch, `uploads`, made from `database`, and not pushed. The nine `public/samples/samples (n).png` files are the user's and are never staged.

- [x] 1. Commit this plan. Add `cloudinary` 2.12.1 and `CLOUDINARY_URL` in `.env.example`. (check: no secret is staged)
- [x] 2. Write `lib/cloudinary/client.ts` and `photos.ts`. (check: types pass)
- [x] 3. Write `scripts/check-uploads.ts` and the npm script. (check: every line passes except strict transformations, until the user turns it on)
- [x] 4. Connect the browser upload: `signUpload`, `uploadPhoto`, the schemas, both forms and the signed preview. (check: a photo uploads and shows on New chat)
- [x] 5. Save on Generate: `startChat` and `addMessage` in `lib/data/chats.ts`, both actions, signed addresses in `lib/data/images.ts`, and the short line in the chat. (check: the race tests on the throwaway server)
- [x] 6. Run the whole Verification section, delete the test user and its photos, and close out.

## Files

- Create: `lib/cloudinary/client.ts`, `lib/cloudinary/photos.ts`, `scripts/check-uploads.ts`
- Change: `lib/studio/upload.ts`, `lib/studio/schemas.ts`, `lib/data/chats.ts`, `lib/data/images.ts`, `app/studio/actions.ts`, `app/studio/_parts/new-chat.tsx`, `app/studio/_parts/composer.tsx`, `app/studio/_parts/conversation.tsx`, `components/ui/image-tile.tsx`, `.env.example`, `package.json`, `package-lock.json`, `docs/data-model.md` (the answered question about the fingerprint), `prompts/README.md`

## Acceptance criteria

- WHEN a user picks a JPG, PNG or WebP up to 10 MB THE APP SHALL upload it straight to Cloudinary, private, in that user's folder, and show it through a signed address.
- WHEN a user picks another kind of file or a larger one THE APP SHALL say so and upload nothing.
- WHEN a user presses Generate with their photo and a prompt THE APP SHALL confirm the photo with Cloudinary, save the chat, the photo and the message together, and open the chat.
- WHEN the photo is missing, or belongs to someone else THE APP SHALL give the same answer for both and save nothing.
- WHEN Cloudinary can't be reached THE APP SHALL save nothing and keep the prompt and the photo in the form.
- WHEN the same request arrives twice THE APP SHALL have one chat, and open it both times.
- WHEN anyone opens a photo without our signature, or changes a signed address THE APP'S photos SHALL be refused.
- WHEN a user presses Generate THE APP SHALL charge nothing and say that making ads isn’t connected yet.

## Verification

- `npm run lint`, `npm run typecheck` and `npm run build` pass, and no part of the Cloudinary SDK or secret is in the browser's files.
- `npm run check:uploads` passes, including strict transformations.
- **Proof of the principle, in the real app:** Max, signed in, calls the Generate action with the id of another user's photo. The answer is "We can’t find that photo", and no row is saved. The same call with Max's own photo works.
- **Race:** the same Generate twice at once gives one chat, and a photo that is already used gives a clear message.
- **Size:** a file over 10 MB is refused by the browser, by Cloudinary and by `confirmPhoto`.
- The real app is tested as a production build on the throwaway database, so the hosted one gets no test rows.
- Screenshots at 1440 and 390 px of New chat with a photo, uploading and failed, and of the new chat.

## Risks and open questions

- **The user has to turn on strict transformations:** Cloudinary Console → Settings → Security. Private photos are safe without it, but until then anyone can make resized copies of the account's public pictures and use up credits. Finished ads will be public for a moment too, before they are made private.
- A signed in user can upload as many photos as they like until a limit and the cleanup job exist.
- The free Cloudinary plan allows 500 Admin lookups an hour for the whole app.

## Result

Built as planned on the branch `uploads`, not pushed. No schema change, no generations, and no test rows in the hosted database.

- **`npm run check:uploads`:** 23 of 23 pass. Strict transformations was off at first and failed, until the user turned it on in the Cloudinary Console. It took about half a minute to apply.
- **Proof of the principle, in the real app:** the test user sent Generate with the id of another user's photo. The answer was "We can’t find that photo. Add it again.", no row was saved, and the form kept the prompt and the photo.
- **Race:** the same Generate twice at once, in the real app, opened one chat. Three at once on the database also made one.
- **Upload:** the file went only to Cloudinary, and our server got 2 bytes. Generate then took about 3 s with a database on the same computer. The hosted one is 0.29 s away per trip, so expect longer there.
- **Size:** 10.5 MB was refused by the browser and by Cloudinary, and `confirmPhoto` refuses it too (tested with a made up answer, because Cloudinary never lets such a file in).
- **Bad answers:** a missing photo, another format, a public file, a missing fingerprint, too many lookups, no connection and no answer for 10 s all save nothing.
- **Signed out:** all seven studio actions lead to sign in.
- **Browser files:** no Cloudinary key, secret or SDK code in the 34 files.
- Lint, types and build pass, and `migration status` is clean. The screens at 1440 and 390 px match the design, with no sideways scroll.

Different from the plan:

- The script's strict line passes only when Cloudinary names the resize as the reason. A new public picture can answer 401 for its first seconds at an address without a version, so the control opens the address Cloudinary itself returned.
- The line under a saved message is shorter: "Saved. Making ads isn’t connected yet, so no credits were used." A message can also come without a photo. It also shows in the sample coffee chat, whose last message has no ads.
- The SDK added a tracking code with its version details to every address. It is turned off.
- The whole build session shared 4 GB of memory with other programs. Two checks crashed when they ran beside something else, and passed when run alone.

Outside the code: the test user Max and all test photos are deleted.

The short prompt that would have done it in one pass: "Private Cloudinary photo uploads. The server picks and signs `users/<user id>/uploads/<new id>`, the browser sends back only the id, Generate confirms it with the Admin API and saves the chat without making ads, and a script proves the refusals."

## What we learned

- **Don't check a name, build it.** The browser never sends an address, only an id, and the server puts the caller's own user id in front. There is no ownership check to forget, because someone else's photo can't be named.
- **A signature locks everything it covers.** With "never overwrite" inside it, a photo can't be swapped between the check and the save.
- **A setting is only a claim until a script tests it.** The project rules said strict transformations were on, and the first test showed they were off.
- **Every refusal needs a control.** "Refused" means nothing until the same script shows that the right request works.

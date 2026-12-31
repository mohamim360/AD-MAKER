# 09 · Headline, resize and download

Status: done

<!-- review → approved → done, or dropped. Only the user approves. -->

**Request:** Add a headline, resize and download to the preview using the Cloudinary skills. Draw the headline on the image with a text overlay instead of saving a new file. Make 4 by 5 a smart crop and make 60 by 9 a generative fill that runs once and is reused after that. Give downloads a readable file name.

("60 by 9" is read as "16 by 9", the format AGENTS.md names.)

## Goal

A signed in user opens a finished ad and types a headline under it. AdMaker draws it on the picture at once, in every shape, without saving a new file. They switch between 1:1, 4:5 and 16:9. The first 16:9 of an ad asks for 1 credit and paints the missing sides with AI. After that it is free, also for teammates. Download gives the shape on screen, with its headline and a name like `glow-in-every-drop-ad-2-16x9.png`.

## Out of scope

- Choosing the font, the size or the place of the headline, and a second line such as a tagline.
- Drawing the headline while someone types. Every new text is a new signed address, so it draws on save.
- Showing a teammate's new headline right away. It shows with the next prompt, retry or fill, or after a reload.
- Upscaling, and the Pro feature `hd_download`.
- Headlines and fills on the sample chats. Their pictures aren't in Cloudinary.
- `npm run sweep` and `npm run audit:credits`.

## Decisions

Answered in the question panel:

- Decision: **4:5 uses Cloudinary's smart crop, after the bars are trimmed off.** Every ad is already exactly 4:5, so nothing looks different today. It starts to matter if ads are ever made in another shape. Without the trim, a smart crop shows a strip of an edited ad's bars.
- Decision: **1:1 stays a plain crop**, because the smart one cut off the bottle cap, the coffee lid and the top of the headphones.
- Decision: **the headline is a field under the ad**, always there, so the drawn row Edit, Resize, Download stays as it is.
- Decision: **the user picks dark or light letters**, dark by default as in the studio design. Dark letters vanish on a dark ad and light ones on pale flowers. It needs one new column.

Defaults picked:

- Decision: the headline is Playfair Display, centred at the top, because the sample ad in `admuse-studio.png` has a serif headline there. The colors are the tokens `ink` and `white`. Cloudinary needs them as hex codes, so `lib/cloudinary/ad-urls.ts` holds a copy of these two, with a comment that points at `globals.css`.
- Decision: **at most 40 characters**, because that is two lines, and a third one runs over the product. The database checks it too.
- Decision: letters get smaller for long words, or Cloudinary cuts the word off with "…".
- Decision: **emoji are refused** with a message, because Cloudinary leaves them out without an error.
- Decision: **a headline is drawn once before it is saved.** Cloudinary reports a text it can't draw only on the picture itself, so the user would otherwise see a broken image.
- Decision: with a headline, 1:1 keeps the top of the ad and trims the bottom. Cropped from the middle, the headline runs across the bottle cap.
- Decision: 16:9 is 1920 × 1080, because it is the usual size and works for both sizes our ads come in.
- Decision: picking 16:9 for the first time only shows an offer. The credit is spent by a button that names the price, so looking around never costs anything.
- Decision: the fill has no words from the user, so Cloudinary can only fail and never refuse.
- Decision: a fill draws the headline of its ad and has none of its own. One headline then changes all three shapes.
- Decision: a new version made by Edit keeps the headline and its color. It still starts from the clean picture.
- Decision: file names use the headline, or the chat's title without one, then `ad-1` to `ad-4` or `edit`, then the shape. Only a to z, 0 to 9 and hyphens, because Cloudinary refuses dots and other alphabets there. If nothing is left, the name starts with `ad`.
- Decision: no `next-cloudinary`. Its components build unsigned addresses in the browser, and strict transformations refuse those.

## Context

- Skills: `cloudinary-transformations` and `cloudinary-docs` 1.2.0, `cloudinary-next` 1.2.3 (current). Load `prisma-8` before step 2.
- Docs, all under https://cloudinary.com/documentation/: `generative_fill`, `image_automatic_gravity`, `image_text_layers`, `image_text_layer_fonts`, `image_text_layer_advanced_options`, `transformation_reference_fl_flag_attachment`, `eager_and_incoming_transformations`, `transformation_counts`, `image_upload_api_reference_upload`.
- Repo: `docs/data-model.md`, `prisma/contract.prisma`, `lib/**`, `app/studio/**`, `components/ui/**`, `scripts/check-*.ts`, plans 02 and 06 to 08, `prompt-assets/admuse-studio.png`.

What exists already:

- `Asset.headline`, and `completeAd` copies it to a new version. Nothing writes or draws it yet.
- The action `fill` in `Generation`, always without a position, and the unique index `generation_one_per_form`: one fill per ad that hasn't failed.
- Resize and Download in the preview. 16:9 is greyed out on real ads, and every download is named `admaker-ad-4x5`.

Facts tested on the account on 1 January 2027, with stock ads as private test files. They are deleted. No AI ran.

| Test | Result |
|---|---|
| `c_fill,g_auto,ar_4:5` on 6 stock ads that are 4:5 | byte for byte the same picture as the plain crop |
| The same on an ad with bars, like a stored edit | a strip of the bar shows at the bottom |
| The same after a plain 4:5 crop | no bar |
| 1:1 with `g_auto`, and with `g_auto:subject` | cuts the top off 3 of 6 products |
| A signed text layer on an `authenticated` picture | 200, in 1 to 6 s the first time |
| The font as `Playfair Display` | **401 as soon as the text holds a space.** The SDK signs the raw space and sends `%20`. `Playfair%20Display` works |
| The text encoded once by us and once more by the SDK | right for `, / % ? # & " $ ( ) { } [ ] < > \ : ; = + @` |
| An apostrophe | 401 until it is encoded as `%27` too. `encodeURIComponent` skips `! ' ( ) * ~` |
| `$(price)` encoded only by the SDK | 401, because it reads it as a variable |
| Accents, Bangla, Arabic, Chinese, Russian, ♥ | drawn |
| 🔥 | left out, and no error |
| Several lines | left aligned unless `text_align: "center"` |
| `fl_attachment` with `glow-in-every-drop-4x5` | that name, plus the right extension |
| `fl_attachment` with a dot, or with Bangla | 400 |
| Used by these tests | 0.08 plan credits, 0 image credits |

A generative fill costs 50 transformations, which is 0.05 of the 25 plan credits a month. It uses none of the scarce image credits (38 of 50 are used).

### What step 1 found

The fill works during the upload, so the second way isn't needed. Tested on 1 January 2027 with 3 stock ads, one of them with bars. The test files are deleted.

| Test | Result |
|---|---|
| Time | 6 to 9 s |
| Result | 1920 × 1080 PNG, 1.5 MB, `authenticated`, no bars |
| The middle of the picture | the mean difference is under 1 of 255. Only the outer 30 px blend into the new sides |
| A source that isn't there | 404 after 2 s, and nothing is made |

### What step 3 found

Looking at the drawn headlines showed two things that every status code missed. Both are fixed.

| Test | Result |
|---|---|
| A headline whose second line uses a fallback font, such as "Glow in every single drop ♥", Arabic or Chinese | **cut to "Glow in every single dr…"**, and still a 200. The text box needs an explicit `height`. The line spacing has nothing to do with it |
| A long word in wide capitals, such as `WWW.MAMMAMIAWOMENSWEAR.COM` | ran over the edge, so capitals count as wider |
| 1:1 with a headline, on 5 stock ads | 4 keep the whole product. The "close" headphones lose their base |

## Design

- **Principle:** store what is expensive, work out what is cheap. The fill is paid, slow and different every time, so it runs once and becomes a file. A headline, a crop and a file name are only words in an address, so they are never saved as pictures.

**Data.** The migration is `headline`. No existing row changes, because no headline was ever saved. Check that on the hosted database first.

```prisma
enum HeadlineTone {
  @@type("pg/text@1")
  Dark  = "dark"
  Light = "light"
}

model Asset {
  headlineTone HeadlineTone?
  @@check(expression: sql`("headline" IS NULL) = ("headlineTone" IS NULL) AND ("headline" IS NULL OR char_length("headline") BETWEEN 1 AND 40)`, name: "asset_headline")
}
```

**How an address is built.** All of it on the server, signed, in the new `lib/cloudinary/ad-urls.ts`:

1. Trim to 4:5 from the middle (`ar_4:5,c_fill`). It takes the bars off an edited ad. A 16:9 fill skips this step.
2. The shape. 4:5 is `ar_4:5,c_fill,g_auto`. 1:1 is `ar_1:1,c_fill`, with `g_north` when there is a headline. 16:9 is the stored fill as it is.
3. The headline, if there is one, at full size, so the preview and the download look the same.
4. For the screen, `w_864,c_limit` and then `q_auto,f_auto`. For a download, only `fl_attachment:<name>`.

```ts
// base is the shorter side of the shape: the 4:5 width, or 1080 for 16:9.
const longest = Math.max(...words.map((word) => [...word].length));
const scale = [...text].length <= 18 ? 0.09 : 0.075;
const box = Math.round(width * (shape === "wide" ? 0.6 : 0.84));
const size = Math.round(Math.min(base * scale, box / (longest * 0.6)));
[
  {
    overlay: {
      font_family: "Playfair%20Display", // encoded here, or the signature doesn't match
      font_size: size,
      text_align: "center",
      line_spacing: Math.round(size * -0.2),
      text: encoded(text), // encodeURIComponent, and ! ' ( ) * ~ as well. The SDK encodes once more
    },
    color: tone === "dark" ? "#0b0f1a" : "#ffffff",
    width: box,
    crop: "fit",
  },
  { flags: "layer_apply", gravity: "north", y: Math.round(base * 0.07) },
];
```

**Flow (save a headline):**

1. `setHeadline`: `requireCaller()`, then zod: trimmed, single spaces, at most 40, no emoji. Empty removes the headline.
2. Find the finished ad by workspace, chat and ad id, in a chat that isn't deleted. A sample is refused.
3. Ask Cloudinary for the 4:5 picture with the new headline, at most 10 s. Not a 200 means "We couldn't draw that headline. Try other words.", and nothing is saved. [network call]
4. Change `headline` and `headlineTone` on that one row. [one statement]
5. `refresh()`. The picture is ready, because step 3 made it.

**Flow (ask for 16:9):**

1. `fillSides`: `requireCaller()`, then zod.
2. [transaction] Lock the user → lock the chat, without moving it up the sidebar → find the finished ad → charge 1 with one conditional update → add one `queued` row with action `fill`, no position, the ad as its source and the ad's own message. The key is the `requestId`.
3. A unique violation means there is a fill already, from a double click or a teammate. The transaction is undone with its charge, and the answer is the same as for the first one.
4. `after()` starts the job, then `refresh()`.

**Flow (the fill job):** the same queue as every ad.

1. [transaction] Claim it: `queued` → `running`, with the label `gen-fill/1`.
2. One upload, at most 60 s. [network call] Never sent twice. Cloudinary reads our signed 4:5 address, fills the sides and stores only the result, private from the start:

```ts
cloudinary.uploader.upload(trimmedAdUrl(source.publicId), {
  public_id: adPublicId(generationId),
  type: "authenticated",
  overwrite: false,
  format: "png",
  transformation: [{ width: 1920, height: 1080, crop: "pad", background: "gen_fill" }],
});
```

3. [transaction] `running` → `succeeded`, and add the `Asset` with the ad as its parent and no headline. Or `running` → `failed` with its refund.
4. No clear answer: look for the picture every 10 s until 90 s, as for every ad.

If step 1 of the build shows that Cloudinary won't fill during an upload, the approved second way is to open the signed address with the fill in it, and then upload a copy from that same address. Cloudinary keeps what an address made, so the AI still runs once.

**Flow (show):** each `Ad` also gets `headline` and `fill`, which is the status of its newest fill, or null. `images.wide` is filled in once the fill has succeeded. The studio keeps asking for a message while an ad or a fill in it is unfinished, and that route also rescues a fill a stopped server left.

**Invariants:**

- 1, ownership. The ad is found by workspace, chat and id together. Someone else's looks missing.
- 2 and 3, credits and repeats. The charge and the row are one transaction, and the database allows one living fill per ad.
- 4, status. The same moves with the same expected status, so there is one refund at most.
- 5, no transaction across a network call. See the flows.
- 6, pixels never change. A headline changes only two columns, and the fill is a new picture with `overwrite: false`.
- 7, derive cheap, store expensive. This plan is that rule.
- 8, 9 and 10. The fill is at `generations/<Generation id>`, zod checks every answer, and every call has a time limit.

**Failure modes:**

- The server dies after the charge: the row is `queued`, and an open chat runs it after 30 s.
- It dies during the fill: after 105 s an open chat looks at the address, and saves the picture or refunds.
- The fill fails: 1 credit goes back, the preview says "No credit used.", and Try again adds a new row.
- Cloudinary can't draw the text or doesn't answer: nothing is saved, and the old headline stays.
- Two people change a headline at once: the last one wins. Nothing is lost that costs money.
- The chat is deleted during a fill: as for every ad.

**Trade-offs:**

- Cloudinary's generative fill, over asking `muse-image-edit` for 16:9. Muse redraws the whole picture and costs an image credit. The fill leaves the ad as it is and only adds sides.
- The fill as its own file, over a named "baseline" transformation, which Cloudinary also reuses. With a file we know who paid, a crash can be repaired, and no address can start the AI again.
- One look for every headline, over choices of font and place. Two columns are enough, and more can be added later.

### What the user sees

- **The field:** 14 px under the ad or its tiles, as wide as the row of buttons. It is our `Input` with lucide's `Type` icon and "Add a headline…". At its right are two round dots, ink and white, read as "Dark letters" and "Light letters", and a check button that shows only while something isn't saved. Enter saves as well. A dot saves at once if there is a headline. The gap above the buttons goes from 28 to 14 px.
- **Off:** while the open ad isn't finished.
- **Messages:** "Keep it under 40 characters.", "Headlines can't show emoji.", "We couldn't draw that headline. Try other words.", and for samples "This is a sample picture. Make an ad from your own photo to edit it."
- **16:9 without a fill:** a sage box in that shape with "16:9", "AI paints the missing sides once. After that it's free." and the button "Fill the sides, 1 credit". Download is off.
- **While it runs:** the usual glow with "Filling the sides". **Failed:** "Didn't work", "No credit used." and Try again.
- **Too few credits:** the message the studio has today.
- Opening another ad goes back to 4:5 if that ad has no 16:9 yet.
- The small tiles show the headline too. The small picture in an edit's bubble stays clean, because that is what the edit starts from.
- Phones have the same field with 44 px targets, in the Preview view.
- No new tokens.

## Cost

In the app, a 16:9 fill uses 1 credit, once per ad. Headlines, 1:1, 4:5 and downloads use 0.

This plan's tests, at most 12 fills, which is about 0.6 of the 25 plan credits a month. 1.54 are used. **No image credits.**

| | Fills |
|---|---|
| Step 1: the upload way on 3 stock ads, one with bars, and the second way if needed | 6 |
| Step 8: one normal, two people at once, a killed server, and spares | 6 |

The build stops and asks before going over.

## Steps

On a new branch, `headlines`, made from `main`, and not pushed. The nine `public/samples/samples (n).png` files are the user's and are never staged.

- [x] 1. Commit this plan. Test the fill from a throwaway script outside the repo. (check: 1920 × 1080, private, the middle of the picture unchanged, no bars, and how long it takes)
- [x] 2. Change the contract, plan the migration `headline` and read its SQL. Update `docs/data-model.md`. (check: on a throwaway PostgreSQL 16 server, a headline of 41 characters, an empty one, and one without its tone are refused)
- [x] 3. Write `lib/cloudinary/ad-urls.ts` and `lib/studio/headline.ts`. Add `scripts/check-looks.ts` with the texts, crops and names from the facts table. (check: every line answers 200, and a contact sheet of the stock ads in 3 shapes looks right)
- [x] 4. Add `setHeadline` and `addFill` to the data layer, the fill to `claimAd` and `completeAd`, and the new fields to `Ad`. Extend `check:credits` and `check:teams`. (check: every line passes)
- [x] 5. Add the fill to the job and the poll route, and the two actions. (check: a fill with a missing source fails and refunds in the real app, for free)
- [x] 6. Build the field, the 16:9 offer and its states, and add them to `/design-system`. (check: screenshots at 1440 and 390 px)
- [x] 7. Back up the hosted database, restore the backup to a local copy and try the migration there. Then run it on the hosted one. (check: counts and checksums of every old column are the same, and `migration status` is clean)
- [x] 8. Run the whole Verification section, delete the test users and their pictures, and close out.

## Files

- Create: `lib/cloudinary/ad-urls.ts` (crops, headline, names and signatures, moved out of `ads.ts`), `lib/actions/fill.ts` (cost, label and size), `lib/studio/headline.ts` (length, emoji rule and tones, used by zod and the field), `app/studio/_parts/headline-field.tsx`, `scripts/check-looks.ts`, `migrations/app/<time>_headline/`
- Change: `prisma/contract.prisma` and its two generated files, `lib/cloudinary/ads.ts`, `lib/data/chats.ts`, `generations.ts`, `images.ts`, `types.ts`, `lib/jobs/ads.ts`, `lib/studio/ads.ts`, `schemas.ts`, `app/studio/actions.ts`, `app/api/messages/[messageId]/route.ts`, `app/studio/_parts/chat-workspace.tsx`, `preview.tsx`, `use-live-messages.ts`, `components/ui/ad-tile.tsx` (its own word for a stage), `app/design-system/_parts/studio-states.tsx`, `scripts/check-credits.ts`, `check-teams.ts`, `check-provider.ts` (`-- fill`), `package.json` (the script `check:looks`), `docs/data-model.md`, `prompts/README.md`

No new packages.

## Acceptance criteria

- WHEN a user saves a headline THE APP SHALL draw it on every shape and in the download, and save no new file.
- WHEN a user clears the headline THE APP SHALL show the clean picture again.
- WHEN a headline can't be drawn THE APP SHALL say so and keep the old one.
- WHEN an ad with a headline is edited THE APP SHALL start from the clean picture, and give the new version the same headline.
- WHEN a user picks 4:5 THE APP SHALL show a smart crop, never with a bar.
- WHEN a user picks 16:9 for an ad without one THE APP SHALL name the price and spend nothing until they press the button.
- WHEN the sides are filled THE APP SHALL reuse that picture for every later view, headline and download, and for every teammate, for 0 credits.
- WHEN the same fill is asked for twice, also by two people at once, THE APP SHALL make and charge one.
- WHEN a fill fails THE APP SHALL give the credit back once and offer Try again.
- WHEN a user downloads an ad THE APP SHALL name the file after its headline or chat, the ad and the shape.
- WHEN a user names an ad that is someone else's, unfinished or from another chat THE APP SHALL answer as if it didn't exist.

## Verification

- `npm run lint`, `npm run typecheck` and `npm run build` pass, one at a time, because this computer has little memory.
- `npm run check:credits` and `npm run check:teams`, each on its own throwaway database so they can run side by side. New lines: a fill takes 1, a double click makes one, two teammates at once make one and one of them pays, a failed one refunds once and can be asked for again, a fill never shows as an ad and can't be opened or edited, its credit comes back when its chat is deleted while it waits, and a headline or fill of a sample, an unfinished ad or another space changes nothing.
- `npm run check:looks` and `npm run check:uploads`, side by side.
- **Proof of the principle:** fill one ad, then change its headline three times and open and download 16:9 each time. There is one `fill` row, one charge and one file, its `etag` is the same before and after, and Cloudinary's transformation count goes up by a few and not by 50 each time.
- **In the real app**, as a production build on the throwaway database, with two Clerk test users in one team, deleted at the end. It starts from uploaded stock ads, so no image credits are used:
  - Save a headline with an apostrophe, a comma, a percent sign and an accent, switch its color, and clear it.
  - Fill the sides, reload, and see the teammate get the same picture for 0 credits. [real]
  - Both press Fill the sides at the same moment. [real]
  - Kill the server during a fill. After a restart, the open chat saves or refunds it. [real]
  - Download all three shapes with and without a headline, and read the names and sizes of the files on disk.
  - Signed out, and with another user's ids: nothing is shown and nothing is saved.
- In the page: every address is signed, and none holds `gen_fill`.
- Screenshots at 1440 and 390 px of the field (empty, filled, not saved, error), all three shapes, and the offer, running and failed 16:9, compared with `prompt-assets/admuse-studio.png`.

## Risks and open questions

- The fill itself is not tested yet. It is step 1, before any code. If neither way works or the pictures look wrong, the build stops and asks.
- A product that touches the edge of the ad could be continued into the new sides. Our prompts keep it away from the top and bottom, but not from the left and right.
- The headline can still cross a tall product, above all in 1:1 and in "closer" compositions. A place for the headline (top or bottom) would be the next thing to add.
- With a headline, 1:1 trims a fifth off the bottom. A product that stands very low could lose its base. Step 3 looks at this on the stock ads.
- Every new headline makes up to 4 small pictures at Cloudinary, about 0.004 plan credits.
- A fill that a safety check blurred counts as a success, because Cloudinary doesn't say so.

## Result

Built on the branch `headlines`, not pushed. One migration, no new package, and no test rows in the hosted database.

- **Proof of the principle:** one 16:9 was filled in 7.6 s for 1 credit. After three headlines and three downloads there was still one fill, one charge and one file with the same `etag`. The teammate got it for 0 credits.
- **Two people at once:** both pressed Fill the sides at the same moment. One fill, one of them paid, and both saw it.
- **A killed server:** it stopped in the middle of a fill. After a restart the open chat found the finished picture after 108 s, for the same 1 credit.
- **A failed fill:** "No credit used.", and the header went from 194 back to 195.
- **Headlines:** `Don't wait, 50% café glow` was drawn and saved in 1.4 s, and the other color in 2.2 s. Emoji are refused, the field stops at 40, and clearing brings the clean picture back.
- **Downloads on disk:** `dont-wait-50-cafe-glow-ad-1-4x5.png` (864 × 1080), `…-1x1.png` (864 × 864) and `glow-in-every-drop-ad-1-16x9.png` (1920 × 1080).
- **Strangers:** signed out, from another space, with an ad of another chat or an unknown one, both new actions change nothing. The same request from the right person works.
- **The hosted database:** 33 rows, and counts and checksums of every old column are the same before and after. It took 36 s, and was first tried on a restored copy of the backup. `migration status` is up to date.
- **Checks:** `check:credits` 32 of 32, `check:teams` 17 of 17, `check:uploads` 23 of 23, `check:looks` 10 of 10, `check:provider -- fill` 8 of 8, lint, types and build pass.
- **Screens:** compared at 1440, 1024, 390, 360 and 320 px.

Different from the plan:

- The text box has a height, and long words in capitals get smaller letters. Without them Cloudinary cut some headlines. See "What step 3 found".
- In 16:9 the text box is 84% wide like the other shapes, and not 60%. A second line fell on the bottle cap although there was room beside it.
- An empty stage gets taller when its words need it. On phones the button "Fill the sides" was cut off.
- The row Edit, Resize, Download wraps on narrow screens. Download was half hidden at 1024 px, already before this plan.
- `lib/studio/file-name.ts` is a file of its own.
- After a headline is removed, the color goes back to dark.

Known limits:

- With a headline, 1:1 cuts the base off a product that fills the whole ad. That was 1 of 5 stock ads.
- A headline crosses a product that reaches the top of the ad.
- A teammate's new headline shows after a reload, or with the next prompt or fill.
- The small picture beside "Edits ad 1" in the prompt box shows the headline, although the edit starts from the clean ad.

Not tested: a fill of an ad fresh from the model, because one costs 6 image credits. The tests used uploaded stock ads, one of them with bars like a stored edit.

**Spent:** 7 of the 12 approved fills and 0 image credits (38 of 50 used). The plan's credits went from 1.46 to 2.83 of 25, more than the 0.6 planned, mostly from repeated runs of `check:looks` at about 0.1 each. The 2 test users, their team and all test files are deleted.

The short prompt that would have done it in one pass: "Under the preview, add a headline field (40 characters, no emoji, dark or light letters) and save only its text and color on the ad. Draw it with a signed Cloudinary text layer in Playfair Display, in a box with a height, and look at the pictures, because a cut text is still a 200. Trim ads to 4:5 before the smart crop, and keep 1:1 a plain crop. Make 16:9 a `b_gen_fill` during the upload, as a job that costs 1 credit and is stored once per ad. Name downloads after the headline or chat, the ad and the shape, with only a to z, 0 to 9 and hyphens."

## What we learned

- **Store what is expensive, work out what is cheap.** A fill costs money and never comes out the same twice, so it is a file with a receipt. A headline is only words in an address, so changing it three times left nothing behind to store, pay for or clean up.
- **"It answered 200" doesn't mean "it is right".** Every check was green while "Glow in every single drop ♥" ended in "dr…". Only looking at the picture showed it. For anything visual, a check should end in a page to look at.
- **Let the database settle a race.** Two people pressing at once needed no lock of our own. A unique index allows one living fill per ad, and the loser's charge is undone with their row.
- **Spend only on a button that names the price.** Picking 16:9 is looking around, so it is free. The credit goes with "Fill the sides, 1 credit".
- **Two tests at once need two payers.** One test seemed to charge twice, because another one was spending the same person's credits beside it.

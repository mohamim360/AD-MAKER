# 07 · Edit, Background and Remove

Status: done

<!-- review → approved → done, or dropped. Only the user approves. -->

**Request:** Make the edit background and remove Pills work on the selected ad using the Claude skills. Every edit saves a new version linked to the one it came from. So the user can go back to any version and keep editing from there.

("Claude skills" is read as "Cloudinary skills".)

## Goal

A signed in user opens a finished ad, picks Edit, Background or Remove, and says what they want. AdMaker makes a new version of that ad and opens it, so the next request continues from there. The old version never changes. All versions of an ad sit under the preview, and picking an older one makes the next edit start from it.

## Out of scope

- Headlines, the 16 by 9 fill and upscaling.
- Painting an area by hand. Remove works with words only.
- Naming, comparing or deleting versions.
- Editing the sample chats. Their pictures aren't in Cloudinary.
- `npm run sweep` and `npm run audit:credits`.

## Decisions

Answered in the question panel:

- Decision: **Edit, Background and Remove all use `muse-image-edit`**, chosen by the user after step 1. It costs 1 image credit where Flare costs 6, and it changed only what was asked. The first choice was Cloudinary's own effects for Background and Remove, but they deleted or cut the product in 4 of 5 tests (see "What step 1 found").
- Decision: **the ad is padded to 3:4 before Muse gets it, and always cropped back to 4:5**, because Muse can't make 4:5 and stretched the bottle by 2 to 4% without the bars.
- Decision: **every drawn button stays**, and Background and Remove join the row, which wraps to two lines.
- Decision: once an ad has edits, the tiles under the preview show **its versions, oldest first**. Until then they show its set, as today.

Defaults picked:

- Decision: the pills choose a tool, and the arrow and Enter use it on the open ad. Edit is the default, as the design's "Describe your next edit…" says. Generate still makes two new ads from the photo.
- Decision: after a send the tool goes back to Edit, because "make it warmer" sent with Remove still on would waste a credit.
- Decision: **a send opens what it makes.** The save empties `Chat.selectedAssetId`, and the newest ad then shows by itself. Today, someone who had picked an ad and then pressed Generate kept looking at the old one. This fixes that too.
- Decision: while the open ad is still being made, the three pills and the arrow are off, because there is no picture to edit yet. Generate still works.
- Decision: when the open ad is an edit that failed, the pills work on the version it came from, so other words can be tried at once.
- Decision: a new product photo in the box still means a new set, so it turns the three pills off.
- Decision: Background keeps the product and replaces everything else, because that is what the word means in an ad.
- Decision: Remove is told to change nothing when the thing isn't there, and never to take the product unless the words name it.
- Decision: versions get no saved number. "Version 3 of 4" is counted from the tree on each read, as the data model says.

## Context

- Skills: `cloudinary-transformations` and `cloudinary-docs` 1.2.0, `cloudinary-upload` 1.0.3, `prisma-8`.
- Docs, all under https://cloudinary.com/documentation/: `image_generation_addon`, `generative_background_replace`, `generative_remove`, `eager_and_incoming_transformations`, `transformation_counts`, `image_upload_api_reference_upload`, and the API description behind `image_generation_api_reference`.
- Repo: `docs/data-model.md`, `prisma/contract.prisma`, `lib/**`, `app/studio/**`, `components/ui/**`, `scripts/check-*.ts`, plans 02, 05 and 06, and `prompt-assets/admuse-studio.png`.

Facts:

| Fact | From |
|---|---|
| The tables already allow this: `edit`, `background` and `remove` are actions, `parentId` links versions, and an edit has position 1 | the contract |
| Used this month: 24 of 50 image credits, 0.36 of 25 plan credits | the account, 31 December 2026 |
| A photo id that doesn't exist answers `MG_00706` even for a model name that doesn't exist. So it proves nothing about a model or a size, and plan 06 was wrong to read it that way | tested, free |

### What step 1 found

Tested on 31 December 2026 with one stock perfume ad, 9 image credits and 0.46 plan credits. All test files are deleted.

| Test | Result |
|---|---|
| Effect, remove "the glass ring", with and without extra settings | **deleted the bottle** and kept the ring, both times |
| Effect, remove "a red bicycle" (there is none) | deleted the bottle once, swapped a flower once. No error |
| Effect, new background | **cut a piece out of the bottle** where a petal overlapped it |
| Muse, "warmer light, and peonies instead of lilies", asked for 1024 × 1280 | right, 22 s, 1 credit, but 1344 × 1792 (3:4) and the bottle 2 to 4% too tall |
| Muse with padding, remove the glass ring | only the ring is gone, 18 s, shape within 1% |
| Muse with padding, new background | bottle whole, 29 s, shape within 1%. It kept the flowers and some water, so the instructions must say to replace everything but the product |
| Flare, the same edit as Muse | right, 28 s, 6 credits, exact size |
| Where the bars end in a 1344 × 1792 result | rows 54 and 1737. The 4:5 crop takes rows 56 to 1735 |
| Muse with a source address that can't be read | the start is accepted, then the task fails without a code or a reason. Free, and `checkAd` already answers `service_error` |

Only the 1:1, 16:9, 9:16, 4:3 and 3:4 shapes work on every model.

## Design

- **Principle:** never change, only add. Versions are a tree that only grows, and "going back" moves a pointer. So nothing a user paid for can be lost, and two edits of the same ad can't overwrite each other.
- **Data:** no schema change and no migration. An edit is one `Message`, one `Generation` (its `sourceAssetId` is the open ad, its position is 1) and one `Asset` (its `parentId` is the same ad).

```text
photo ─┬─ ad 1 ─┬─ "make it warmer" ── "remove the glass"
       │        └─ "a marble table"        ← went back to ad 1, and edited again
       └─ ad 2
```

**Flow (send an edit):**

1. The `editAd` action: `requireUserId()`, then zod.
2. [transaction] Lock the user → move the chat up and empty its open ad → find the open ad's picture by user, chat and ad id → save the message → charge 1 with one conditional update → add one `queued` row. Any refusal undoes all of it.
3. `after()` starts the job, then `refresh()`. The chat shows the new version as Waiting and opens it.

**Flow (the job):** claim, start, ask every 2 s, make private, save, exactly as in plan 06. Only the start differs. An edit sends a signed address of the open ad, cropped to 4:5 and padded to 3:4, and asks Muse for 3:4:

```ts
{
  prompt, // our rules for the tool, and then the user's words
  reference_images: [{ source_type: "url", url: paddedAdUrl(source.publicId) }],
  model: { id: "muse-image-edit" },
  image_size: { aspect_ratio: "3:4", resolution: "1K" },
  format: "png",
  target: { target_type: "managed_asset", public_id: `generations/${id}`, upload_preset: "admaker_ads" },
  async: true,
}
```

The stored picture keeps its bars. Nobody sees them, because every address the browser gets is already a 1:1 or 4:5 crop from the middle, and the next edit crops first as well. Anything built later on an ad's file (the fill, upscaling) must do the same.

**Flow (go back):** picking a version calls `selectAd`, which exists. It only moves `Chat.selectedAssetId`. The next edit starts from that one and makes a new branch.

**Flow (try again):** the same as today, but the new row keeps the action and the source of the failed one.

**Invariants:**

- 1, ownership. The source is found by `userId`, `chatId` and ad id together. Someone else's ad, an ad from another chat and an unfinished ad all answer "We can't find that ad."
- 2 and 3, credits and repeats. The same `saveOnce`, `charge` and `<requestId>:1` key as Generate.
- 4, status. Unchanged. Every move names the status it expects.
- 5, no transaction across a network call. See the flow.
- 6, pixels never change. An edit is a new picture at a new address with `overwrite: false`.
- 7, store the expensive result. The AI runs once and its picture is stored. The addresses only crop and pad, which is plain work without AI.
- 8, fixed addresses. `generations/<Generation id>`, as for every ad.
- 9 and 10. zod checks the input and every answer, and every call has a time limit. A start is never sent twice.

**Failure modes:**

- The server dies after the save: the row is `queued`, and the owner's open chat picks it up after 30 s.
- It dies while Muse works: the row is `running`. After 105 s the open chat looks at the address, and saves the picture or refunds.
- The source picture is missing in Cloudinary: `service_error`, refunded.
- The picture arrives after the deadline: the user has the refund, and the file stays until the sweep plan, as in plan 06.
- Two tabs edit the same version: two branches, both kept, and 1 credit each.
- The chat is deleted meanwhile: as in plan 06.

**Trade-offs:**

- One image model for all three tools, over a special effect for each. The effects are cheaper and don't touch the scarce image credits, but they can't tell the product from the thing to remove. The price is that the whole picture is redrawn each time, so tiny details can drift after many edits.
- Bars that are cropped on each view, over saving a cropped copy. A copy needs another upload and another place to crash, and saves nothing.
- Emptying the open ad on send, over saving the new version as the open one when it finishes. The second would take the screen away from someone who picked another ad while waiting.
- Edit gets only the open ad, and not the product photo as a second image. It keeps "change only what I asked" simple. If labels drift after many edits, adding the photo is the first thing to try.

### What the user sees

- **Under the prompt box:** GENERATE, EDIT, BACKGROUND, REMOVE, then RESIZE and NEW CHAT. The active pill is mint, because yellow is only for the main action. Icons are lucide's `Pencil`, `Wallpaper` and `Eraser`. Pressing a pill puts the cursor in the box.
- **Above the box:** one 32 px line with the open ad's picture and "Edits ad 2, 1 credit" or "Edits version 3, 1 credit".
- **In the box:** "Describe your next edit…", "Describe the new background…" or "What should go?". Without an ad to edit it stays "Describe your ad…", and the arrow generates.
- **Sent without words:** "Describe the edit first.", "Describe the background first." or "Say what should go first."
- **In the chat:** the user's bubble has a small sage pill with the tool's name and a small picture of the version it started from. The answer is "Working on your edit.", "Here's your edit." or "That edit didn't work.", with one tile.
- **Preview:** its Edit button picks the Edit tool and moves to the box, on phones too. Under the ad: "VERSION 3 OF 4" and the versions as tiles. More than four scroll sideways, with the open one in view. Versions that failed are left out, unless one is open.
- **Refused:** the words the studio already has for a refused ad.
- **A sample ad:** "This is a sample picture. Make an ad from your own photo to edit it."
- **Phones:** the three tools in one row, and Generate and Resize below. New chat stays in the drawer.
- No new tokens or colors.

## Cost

In the app, each edit, background or remove uses 1 credit, and Try again uses 1. Going back uses 0.

This plan's tests, at most 13 image credits:

| | Image credits |
|---|---|
| Step 1, done | 9 |
| Step 7: 1 edit, 1 remove, 1 background, and 1 with a server that is killed | 4 |

The build stops and asks before going over. Step 7 starts from a stock ad in `public/samples/ads`, uploaded as a private test picture, and the throwaway database gets rows that point at it. Making a real ad first would cost 12 more, and plan 06 already proved that part.

## Steps

On a new branch, `edits`, made from `main`, and not pushed. The nine `public/samples/samples (n).png` files are the user's and are never staged.

- [x] 1. Commit this plan. Test both models and both effects from a throwaway script outside the repo. (check: the table above, and the user picked Muse for all three tools)
- [x] 2. Write `lib/actions/` for the three tools and extend `lib/cloudinary/ads.ts`. Let `check:provider` take a tool's name. (check: a source that can't be read answers `service_error` for free)
- [x] 3. Add `editAd` to `lib/data/chats.ts`, and actions, sources and headlines to `lib/data/generations.ts`. Extend `check:credits`. (check: every line passes on a throwaway PostgreSQL 16 server)
- [x] 4. Connect the job, the `editAd` action and Try again. (check: types pass, and an edit with a missing source fails and refunds in the real app, for free)
- [x] 5. Build the pills, the line above the box and the bubble's pill. (check: screenshots at 1440 and 390 px)
- [x] 6. Build the versions under the preview, and add the new states to `/design-system`. (check: a tree with a branch shows in the right order)
- [x] 7. Run the whole Verification section, delete the test user and its pictures, and close out.

## Files

- Create: `lib/actions/index.ts` (the model, cost and prompt for each action), `lib/actions/edit.ts` (the three tools), `app/studio/_parts/tools.ts` (the icon and words for each tool)
- Change: `lib/cloudinary/ads.ts`, `lib/jobs/ads.ts`, `lib/data/chats.ts`, `lib/data/generations.ts`, `lib/data/types.ts` (an ad knows its parent, a message knows its tool), `lib/studio/ads.ts` (versions of an ad), `lib/studio/schemas.ts`, `lib/studio/limits.ts`, `app/studio/actions.ts`, `app/studio/_parts/chat-workspace.tsx`, `composer.tsx`, `conversation.tsx`, `preview.tsx`, `components/ui/chat-bubble.tsx`, `app/design-system/_parts/studio-states.tsx`, `scripts/check-credits.ts`, `scripts/check-provider.ts`, `docs/data-model.md` (a send empties the open ad), `prompts/README.md`

No new packages.

## Acceptance criteria

- WHEN a user sends an edit, background or remove THE APP SHALL add one new version linked to the open ad, open it, and leave the old one unchanged.
- WHEN a user picks an older version and sends an edit THE APP SHALL start from that version and keep every other one.
- WHEN a user reloads the page THE APP SHALL open the version they picked last, or the newest if they sent something after that.
- WHEN an ad has more than one version THE APP SHALL show them oldest first under the preview and say which one is open.
- WHEN an edit fails THE APP SHALL give its credit back once and offer Try again with the same tool and the same source.
- WHEN the same edit arrives twice THE APP SHALL make and charge it once.
- WHEN a user names an ad that is someone else's, unfinished or from another chat THE APP SHALL answer as if it didn't exist and save nothing.
- WHEN a version is finished THE APP SHALL have it as its own private picture, and the browser SHALL never see its bars.

## Verification

- `npm run lint`, `npm run typecheck` and `npm run build` pass, one at a time. `npm run check:uploads` still passes.
- `npm run check:credits` on the throwaway server, with new lines: an edit takes 1 and links to its source, a double click makes one, a failed one refunds once and keeps its tool and source on retry, a refused edit saves nothing (someone else's, unfinished, failed, another chat's and a sample), a send empties the open ad, and a version copies its parent's headline.
- **Proof of the principle:** two edits of the same old version at the same moment make two branches. The old version's row and its file's `etag` are the same before and after.
- **In the real app**, as a production build on the throwaway database with one Clerk test user, deleted at the end:
  - From the uploaded stock ad: edit → remove, then back to the first ad → background. The strip shows 4 versions, and the rows in `Asset` form that tree. [real]
  - Kill the server during a remove. After a restart, opening the chat saves or refunds it, and credits add up. [real]
  - A source that is missing in Cloudinary: it fails, refunds and offers Try again. [free]
  - Signed out, and with another user's ids: nothing is shown and nothing is saved.
- In Cloudinary: every version is `authenticated` at `generations/<id>`, and its public address is refused.
- Screenshots at 1440 and 390 px of each tool, waiting, done, failed, a branch, and more than four versions, compared with `prompt-assets/admuse-studio.png`.
- `npx prisma migration status` is clean. The hosted database gets no test rows.

## Risks and open questions

- Muse redraws the whole picture. One edit kept the label and shape. Many edits in a row are not tested, because each costs a credit. If labels drift, sending the product photo along as a second image is the first thing to try.
- Remove with something that isn't in the picture is not tested with Muse. It is told to change nothing, and the user then pays 1 credit for the same picture.
- Image credits run out first: 50 a month on the free Cloudinary plan are 50 edits, or 8 generated ads.
- A blurred result from a safety check counts as a success, because Cloudinary doesn't say so.
- If Muse often needs more than 90 seconds, the deadline in the data model has to change, and that is the user's decision.

## Result

Built on the branch `edits`, not pushed. No schema change, no new package, and no test rows in the hosted database.

- **Three real edits in one chat:** "warmer light" took 26.8 s, removing the glass ring from that version 26.6 s, and going back to version 1 for a new background 32.7 s. Each used 1 credit and 1 Cloudinary image credit. The label and the bottle kept their shape in all of them.
- **The tree:** the rows link ad 1 → edit → remove, and ad 1 → background. The strip showed versions 1 to 4, oldest first.
- **Proof of the principle:** two edits of one ad at the same moment make two versions. Both files the chat began with are byte for byte the same after four edits.
- **A killed server:** it was stopped while Cloudinary worked on a remove. The chat was still open in a browser tab, and 14 s after the restart that tab saved the picture. It was charged once.
- **A missing source:** the edit failed in 4 to 10 s, the credit came back, and Try again repeated the same tool on the same ad.
- **Refusals:** someone else's ad or chat, and an ad from another chat, answer "We can't find that ad." or "that chat." Signed out, an edit is sent to sign in. None of them saved a row.
- **Private:** every version is `authenticated`, its public address answers 404 and an unsigned one 401. Every address in the page is signed and starts with the 4:5 or 1:1 crop, and no picture shown has a bar. The model, the preset and our instructions are in none of the 21 browser files.
- **Checks:** `check:credits` 24 of 24, `check:uploads` 23 of 23, lint, types and build pass, and `migration status` is up to date.

Different from the plan:

- All three tools use Muse. Step 1 is why.
- While a version is being made, the line above the box says "You can edit it when it's finished." Without it, the box grew when the ad was done and covered the newest one.
- On phones under 384 px the three tools lose their icons, because the row was wider than the screen.
- With more than four versions, a piece of the next one shows at the edge, so people see that the row scrolls.
- The chat keeps more room above the box on phones, which is taller now.

Not tested:

- Remove with something that isn't in the picture, and more than two edits in a row.
- A new ad with Generate after this change, because it costs 6 image credits. Its request goes through the same function as before, and a missing photo still answers `service_error` for free.
- What Muse answers when it refuses the words. A failed task may come without a reason, and then the user reads "Didn't work" and not "Cloudinary refused these words". The credit comes back either way.
- Editing on the hosted database, which is slower than the local one used here.

**Spent:** 13 of the 13 approved image credits (9 in step 1 and 4 in step 7), so 37 of 50 are used this month. Plan credits went from 0.36 to 1.34, which is 0.98 and more than the 0.8 the plan expected. The five effect tests took about half.

The short prompt that would have done it in one pass: "Make Edit, Background and Remove work with `muse-image-edit`. Send the open ad cropped to 4:5 and padded to 3:4, ask for 3:4, and crop it back on every view. Each send saves a message, charges 1 and adds one job whose source is the open ad, and the result's `parentId` is that ad. Show an ad's versions under the preview, oldest first. Picking one only moves `selectedAssetId`."

## What we learned

- **Going back is free when nothing is overwritten.** Every edit adds a picture that points at the one before. "Undo" is then only a different pointer, and two edits can never destroy each other's work.
- **Test the cheap idea before building on it.** Cloudinary's own remove effect looked perfect on paper and deleted the product in the first test. Five small tests cost less than one wrong design.
- **Fit the picture to the tool, and undo it afterwards.** The model can't make 4:5, so the ad gets bars before and a crop after. The product keeps its shape, and nobody sees the detour.
- **An exit code belongs to the last command.** `migrate | tail` said 0 while the migration had done nothing. Look at the result, here the tables, and not at the code.
- **Hidden things measure zero.** The strip scrolled to the open version while the preview was hidden on phones, so it scrolled nowhere. Watching the size fixed it.

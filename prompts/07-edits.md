# 07 · Edit, Background and Remove

Status: approved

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

- Decision: Background and Remove use **Cloudinary's own effects**, `e_gen_background_replace` and `e_gen_remove`, because they change only what was asked and leave the product alone. They use the normal plan credits (0.23 and 0.05 of 25 a month) and not the scarce image credits (6 of 50 for one Flare picture).
- Decision: the **Edit model is picked after a comparison** in step 1. `muse-image-edit` is described as "precise edits that change only what you ask, coherent across turns" and cost 1 image credit in Cloudinary's example. `gpt-image-2.5-flare-edit` is proven here and costs 6. The user sees both pictures and chooses.
- Decision: **every drawn button stays**, and Background and Remove join the row, which wraps to two lines.
- Decision: once an ad has edits, the tiles under the preview show **its versions, oldest first**. Until then they show its set, as today.

Defaults picked:

- Decision: the pills choose a tool, and the arrow and Enter use it on the open ad. Edit is the default, as the design's "Describe your next edit…" says. Generate still makes two new ads from the photo.
- Decision: after a send the tool goes back to Edit, because "make it warmer" sent with Remove still on would waste a credit.
- Decision: **a send opens what it makes.** The save empties `Chat.selectedAssetId`, and the newest ad then shows by itself. Today, someone who had picked an ad and then pressed Generate kept looking at the old one. This fixes that too.
- Decision: while the open ad is still being made, the three pills and the arrow are off, because there is no picture to edit yet. Generate still works.
- Decision: when the open ad is an edit that failed, the pills work on the version it came from, so other words can be tried at once.
- Decision: a new product photo in the box still means a new set, so it turns the three pills off.
- Decision: Remove takes several things with commas between them, removes every match, and takes their shadows too. "The petals" should not leave half of them.
- Decision: only letters, numbers, spaces and `. ' -` reach the two effects. `; : , / ( )` are commands in Cloudinary's syntax, and could otherwise add paid effects or another picture. Commas in Remove are split first.
- Decision: versions get no saved number. "Version 3 of 4" is counted from the tree on each read, as the data model says.

## Context

- Skills: `cloudinary-transformations` and `cloudinary-docs` 1.2.0, `cloudinary-upload` 1.0.3, `prisma-8`.
- Docs, all under https://cloudinary.com/documentation/: `image_generation_addon`, `generative_background_replace`, `generative_remove`, `eager_and_incoming_transformations`, `transformation_counts`, `image_upload_api_reference_upload`.
- Repo: `docs/data-model.md`, `prisma/contract.prisma`, `lib/**`, `app/studio/**`, `components/ui/**`, `scripts/check-*.ts`, plans 02, 05 and 06, and `prompt-assets/admuse-studio.png`.

Facts:

| Fact | From |
|---|---|
| The tables already allow this: `edit`, `background` and `remove` are actions, `parentId` links versions, and an edit has position 1 | the contract |
| Both effects can run while a picture is uploaded, and the result is stored as the original | docs |
| Such an upload can answer 420 `pending` until the picture is ready. 420 also means too many requests | docs and skill |
| Remove works only on pictures without transparency, and may miss very small or very large things | docs |
| A blurred result means Cloudinary's safety check stepped in. There is no error | docs |
| Background replace is in beta | docs |
| Used this month: 24 of 50 image credits, 0.36 of 25 plan credits | the account, 31 December 2026 |
| A photo id that doesn't exist answers `MG_00706` even for a model name that doesn't exist. So it proves nothing about a model or a size, and plan 06 was wrong to read it that way | tested, free |

Not known until step 1: whether Muse makes exactly 1024 × 1280, what Remove does when the thing isn't in the picture, how long the effects take, and how the errors look.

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

**Flow (the job):** claim, start, wait, save, as in plan 06. Only the start differs:

- **Edit** [network call] uses the same Image Generation call as Generate. Image [1] is the open ad and not the photo.
- **Background and Remove** [network call] upload the open ad's signed address as a new picture, with the effect in `transformation`. The answer is the finished picture, so there is no task to ask about.

```ts
cloudinary.uploader.upload(signedOriginalUrl(source.publicId), {
  public_id: `generations/${id}`, // known before the start, so a lost answer can be found
  type: "authenticated",          // private from the first second
  resource_type: "image",
  asset_folder: "generations",
  overwrite: false,
  format: "png",
  transformation: [{ effect: "gen_remove:prompt_the glass;multiple_true;remove-shadow_true" }],
});
```

**What each answer to that upload means** (step 1 checks the 400 lines, and this table is corrected if they differ):

| Answer | What we do |
|---|---|
| 200 with the picture | succeeded |
| 400 about the words or a thing that isn't there | failed, `refused` |
| 400 because the source can't be read, 401, 403, 429 | failed, `service_error` |
| 420, 5xx, no answer in 60 s, or an answer we can't read | unknown, so look at its address every 10 s until 90 s after the claim |

**Flow (go back):** picking a version calls `selectAd`, which exists. It only moves `Chat.selectedAssetId`. The next edit starts from that one and makes a new branch.

**Flow (try again):** the same as today, but the new row keeps the action and the source of the failed one.

**Invariants:**

- 1, ownership. The source is found by `userId`, `chatId` and ad id together. Someone else's ad, an ad from another chat and an unfinished ad all answer "We can't find that ad."
- 2 and 3, credits and repeats. The same `saveOnce`, `charge` and `<requestId>:1` key as Generate.
- 4, status. Unchanged. Every move names the status it expects.
- 5, no transaction across a network call. See the flow.
- 6, pixels never change. An edit is a new picture at a new address with `overwrite: false`.
- 7, store the expensive result. The effect runs once, during the upload. It is never in an address the browser gets, so a crop can't run and bill it again.
- 8, fixed addresses. `generations/<Generation id>`, as for every ad.
- 9 and 10. zod checks the input and every answer, and every call has a time limit. A start is never sent twice.

**Failure modes:**

- The server dies after the save: the row is `queued`, and the owner's open chat picks it up after 30 s.
- It dies during the effect: the row is `running`. After 105 s the open chat looks at the address, and saves the picture or refunds.
- The source picture is missing in Cloudinary: `service_error`, refunded.
- The effect finishes after the deadline: the user has the refund, and a private file stays until the sweep plan.
- Two tabs edit the same version: two branches, both kept, and 1 credit each.
- The chat is deleted meanwhile: as in plan 06.

**Trade-offs:**

- Effects during an upload, over effects in the picture's address. An address runs on first view, fails silently and bills again for each size. The price is one long call per edit, which is why it has a time limit and a way to find the result.
- Emptying the open ad on send, over saving the new version as the open one when it finishes. The second would take the screen away from someone who picked another ad while waiting.
- Edit gets only the open ad, and not the product photo as a second image. It keeps "change only what I asked" simple. If labels drift after many edits, adding the photo is the first thing to try.

### What the user sees

- **Under the prompt box:** GENERATE, EDIT, BACKGROUND, REMOVE, then RESIZE and NEW CHAT. The active pill is mint, because yellow is only for the main action. Icons are lucide's `Pencil`, `Wallpaper` and `Eraser`. Pressing a pill puts the cursor in the box.
- **Above the box:** one 32 px line with the open ad's picture and "Edits ad 2, 1 credit" or "Edits version 3, 1 credit".
- **In the box:** "Describe your next edit…", "Describe the new background…" or "What should go?". Without an ad to edit it stays "Describe your ad…", and the arrow generates.
- **Sent without words:** "Describe the edit first.", "Describe the background first." or "Say what should go first."
- **In the chat:** the user's bubble has a small sage pill with the tool's name and a small picture of the version it started from. The answer is "Working on your edit.", "Here's your edit." or "That edit didn't work.", with one tile.
- **Preview:** its Edit button picks the Edit tool and moves to the box, on phones too. Under the ad: "VERSION 3 OF 4" and the versions as tiles. More than four scroll sideways, with the open one in view. Versions that failed are left out, unless one is open.
- **Refused:** "Cloudinary couldn't do that with these words. Try other words. No credit used."
- **A sample ad:** "This is a sample picture. Make an ad from your own photo to edit it."
- **Phones:** the three tools in one row, and Generate and Resize below. New chat stays in the drawer.
- No new tokens or colors.

## Cost

In the app, each edit, background or remove uses 1 credit, and Try again uses 1. Going back uses 0.

This plan's tests, at most:

| | Image credits (26 left) | Plan credits (24.6 left) |
|---|---|---|
| Step 1: the same edit with Muse and with Flare | about 7 | |
| Step 1: 1 background and 2 removes | | 0.33 |
| Step 7: 1 edit | 1 to 6 | |
| Step 7: 1 background and 3 removes | | 0.38 |
| **Total** | **13 at most** | **about 0.8** |

The build stops and asks before going over either total. Both steps start from a stock ad in `public/samples/ads`, uploaded as a private test picture. In step 7 the throwaway database gets rows that point at it. Making a real ad first would cost 12 more image credits, and plan 06 already proved that part.

## Steps

On a new branch, `edits`, made from `main`, and not pushed. The nine `public/samples/samples (n).png` files are the user's and are never staged.

- [ ] 1. Commit this plan. Run both models, one background, one remove, and one remove of something that isn't there, from a throwaway script outside the repo. Write price, time, size and errors down here. **Stop, show the pictures, and let the user pick the Edit model.** (check: every "not known" above has an answer, and the test files are deleted)
- [ ] 2. Write `lib/actions/` for the three tools and extend `lib/cloudinary/ads.ts`. Let `check:provider` take a tool's name. (check: a missing source answers `service_error` for free, and words like `x;multiple_true/l_logo` come out as plain words)
- [ ] 3. Add `editAd` to `lib/data/chats.ts`, and actions, sources and headlines to `lib/data/generations.ts`. Extend `check:credits`. (check: every line passes on a throwaway PostgreSQL 16 server)
- [ ] 4. Connect the job, the `editAd` action and Try again. (check: types pass, and an edit with a missing source fails and refunds in the real app, for free)
- [ ] 5. Build the pills, the line above the box and the bubble's pill. (check: screenshots at 1440 and 390 px)
- [ ] 6. Build the versions under the preview, and add the new states to `/design-system`. (check: a tree with a branch shows in the right order)
- [ ] 7. Run the whole Verification section, delete the test user and its pictures, and close out.

## Files

- Create: `lib/actions/index.ts` (cost, label and call for each action), `lib/actions/edit.ts`, `lib/actions/effects.ts` (background and remove), `lib/studio/tools.ts` (the words for each tool)
- Change: `lib/cloudinary/ads.ts`, `lib/jobs/ads.ts`, `lib/data/chats.ts`, `lib/data/generations.ts`, `lib/data/types.ts` (an ad knows its parent, a message knows its tool), `lib/studio/ads.ts` (versions of an ad), `lib/studio/schemas.ts`, `app/studio/actions.ts`, `app/studio/_parts/chat-workspace.tsx`, `composer.tsx`, `conversation.tsx`, `preview.tsx`, `components/ui/chat-bubble.tsx`, `app/design-system/_parts/studio-states.tsx`, `scripts/check-credits.ts`, `scripts/check-provider.ts`, `docs/data-model.md` (a send empties the open ad), `prompts/README.md`

No new packages.

## Acceptance criteria

- WHEN a user sends an edit, background or remove THE APP SHALL add one new version linked to the open ad, open it, and leave the old one unchanged.
- WHEN a user picks an older version and sends an edit THE APP SHALL start from that version and keep every other one.
- WHEN a user reloads the page THE APP SHALL open the version they picked last, or the newest if they sent something after that.
- WHEN an ad has more than one version THE APP SHALL show them oldest first under the preview and say which one is open.
- WHEN an edit fails THE APP SHALL give its credit back once and offer Try again with the same tool and the same source.
- WHEN the same edit arrives twice THE APP SHALL make and charge it once.
- WHEN a user names an ad that is someone else's, unfinished or from another chat THE APP SHALL answer as if it didn't exist and save nothing.
- WHEN a version is finished THE APP SHALL have it as its own private picture, and the browser SHALL never get an address with an effect in it.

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

- **Remove may answer with an unchanged picture** when it can't find the thing. If step 1 shows that, the job compares the two pictures' fingerprints, and refunds when they are the same. If they differ although nothing visible changed, the build stops and asks.
- Background replace is in beta, and decides by itself what the foreground is. Flowers next to the product may stay.
- If Muse can't make 1024 × 1280, it loses the comparison, unless a crop of its nearest size is good enough. The user decides with the pictures.
- A blurred result from the safety check counts as a success, because Cloudinary doesn't say so.
- If an effect often needs more than 90 seconds, the deadline in the data model has to change, and that is the user's decision.

## Result

Filled at close-out.

## What we learned

Filled at close-out.

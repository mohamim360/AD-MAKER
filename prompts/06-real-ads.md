# 06 · Real ads

Status: done

<!-- review → approved → done, or dropped. Only the user approves. -->

**Request:** Generate real ads with Cloudinary's image generation using the Cloudinary skills and the GPT image 2.5 model. Whenever the user sends a prompt in a chat or in one they already have, make two variations from that chat's product photo, Save each one as its own private image in Cloudinary and show each one in the chat as its goes from waiting to generating to done or failed with a way to retry the failed ones.

## Goal

A signed in user sends a prompt, in a new chat or in one they already have, and AdMaker makes two real ads from that chat's product photo with GPT Image 2.5. Each ad shows in the chat as Waiting, Generating, and then Done or Didn't work. Each finished ad is its own private picture in Cloudinary. A failed ad gives its credit back, and Try again makes a new one in its place.

## Out of scope

- Editing an ad, headlines, backgrounds, removing things, and the 16 by 9 fill.
- Plans and payments. Everyone gets the same limits until the billing plan.
- `npm run sweep` and `npm run audit:credits`, and deleting leftover files. This plan rescues a stuck ad when its owner opens the chat, and the sweep will later cover chats nobody opens.
- Turning the sample chats into real ads.

## Decisions

Answered in the question panel:

- Decision: the model is **`gpt-image-2.5-flare-edit`**, because it is the fast version and should fit in the 90 second limit. The other one, Sunburst, keeps more fine detail and takes longer. The `-edit` ending is the only form Cloudinary accepts when an ad starts from a photo.
- Decision: **credits count from now on**, 1 per ad, with today's limit of 200 a month for everyone. This moves the charging forward from the billing plan, because the rules are already agreed in `docs/data-model.md` and an ad row without its charge would break the credit check. Billing later only changes where the limit comes from.
- Decision: **Try again is in the chat and in the preview.** The one in the chat retries every failed ad in that set, and the one in the preview retries one. This replaces the plan 02 decision to have it only in the preview, where a failed ad next to a finished one is easy to miss.

Defaults picked:

- Decision: **always two ads.** The limit for everyone becomes 2, so the picker on New chat shows 2, with 3 and 4 greyed out as they are for a Free user. A chat saved with 3 also makes 2. Billing opens 3 and 4 again.
- Decision: **every send makes two new ads from the photo**, with the arrow and with Generate, as the request says. Today the arrow means "edit the open ad", which isn't built, so both Edit buttons are greyed out and the box says "Describe your ad…" until the edit plan.
- Decision: a chat uses its **newest photo**, as the data model says. A sample chat has only a stock picture that isn't in Cloudinary, so it asks for a product photo first.
- Decision: ads are made at **1024 × 1280 (4:5)**, the studio's default shape. The 1:1 version is a free crop of the same picture. Bigger pictures cost more Cloudinary credits.
- Decision: **16:9 is greyed out on real ads.** Cropping a 4:5 picture that wide would cut off more than half of it, and the proper way is the paid fill, which is its own plan. The samples keep their 16:9.
- Decision: the two ads get the same words from the user and a different composition from us, one with the whole product centred and one closer and more dramatic. Otherwise they can look almost the same.
- Decision: the prompt tells the model to keep the product's shape, colours and label as they are, and to add text only when the user asks for it, because AdMaker will draw headlines itself.
- Decision: pictures are stored as PNG, because later edits start from them. The browser gets a small automatic format, and Download gives the stored quality.
- Decision: when Cloudinary refuses the words or the photo, the preview says so, because trying again with the same words would fail again.

## Context

- Skills: `cloudinary-docs` 1.2.0, `cloudinary-next` 1.2.3 (the current version). `prisma-8` is loaded when the build starts.
- Docs: https://cloudinary.com/documentation/image_generation_addon and the API description behind https://cloudinary.com/documentation/image_generation_api_reference, version 1.8.0 (`/documentation/schemas/media-generation-api/schema.yml`). Next.js, bundled: `app/api-reference/functions/after.md`, `app/api-reference/file-conventions/route-segment-config/maxDuration.md`, `app/guides/background-jobs.md`.
- Repo: `docs/data-model.md`, `prisma/contract.prisma`, `lib/**`, `app/studio/**`, `components/ui/ad-tile.tsx`, `prisma/seed.ts`, plans 02, 04 and 05.
- Cloudinary doesn't publish a price per picture. One of its credits is about one US cent.

Facts tested on the account on 31 December 2026, with no picture generated and every test file deleted:

| Test | Answer |
|---|---|
| Image Generation on this account | ready, 0 of 50 monthly credits used |
| Flare and Sunburst at 1024 × 1280 with a photo id that doesn't exist | 422 `MG_00706`, so the model and the size pass the first checks and nothing starts |
| A request without a prompt | 400, at once, even with `async` |
| Default upload preset `ml_default` | `overwrite: true`, so without our own preset a repeat could replace a picture |
| Moving a public picture to private (`rename` with `to_type`) | 1.8 s, same `asset_id`, and it returns size and format |
| Moving it a second time | 404 |
| Its old public address, when nobody had opened it | refused at once |
| Its old public address, when it had been opened | still opened for 5 s and was refused at 15 s, because of the cache |
| Its private address, unsigned and signed | 401 and 200 |
| Signed 4:5 crop, and signed 1:1 download with a file name | 200 and 200 |

The first real picture, made in step 3 from a private photo: **6 Cloudinary credits**, 28.7 s, exactly 1024 × 1280, PNG. Its public address answered 404 after the move, and its private one 401 without a signature. So the free 50 credits make 8 pictures a month. What a failed task looks like is still unknown.

## Design

- **Principle:** write down what you owe before you do the work. The ad rows are saved and paid for first, so any crash leaves a row that says what to finish or refund.
- **Data:** no schema change and no migration. It writes `Generation`, `Usage`, `Asset` (kind `generated`) and `Chat.lastMessageAt`, which all exist.
- **Addresses:** each ad is `generations/<Generation id>`. We know it before the work starts, so a lost answer can still be found.

**Flow (send):**

1. `requireUserId()`, then zod, then `confirmPhoto` if there is a new photo. [network call]
2. [transaction] Lock the user → add or move the chat → save the photo and the message → find the chat's newest photo → charge 2 with one conditional update → add 2 `queued` rows. Too few credits throws, so nothing at all is saved.
3. `after()` starts the jobs, then `refresh()`, and `redirect()` for a new chat. The page shows both ads as Waiting.

**Flow (one job, both run side by side):**

1. [transaction] Claim it: `queued` → `running`, with the model and the time. 0 rows means someone else has it or the chat was deleted, so stop.
2. Start it at Cloudinary with `async: true`, at most 20 s. [network call] Never sent twice.
3. Ask about the task every 2 s, until 90 s after the claim. [network calls]
4. Move the picture from public to private and check the answer. [network call]
5. [transaction] `running` → `succeeded`, and add the `Asset`. Or `running` → `failed`, and refund to the month that paid.

**Flow (retry):** `retryAds` takes 1 to 4 ids of failed ads from one message. [transaction] Lock the user and the chat → read the failed rows → charge → add new `queued` rows at the same places. The failed rows stay as history. Then the same job as above.

**Flow (show):** the page asks `/api/messages/<id>` every 2 s, as today. If that message has an ad that should have finished, the route also calls `rescueAds` in `after()`.

**What each answer from Cloudinary means:**

| Answer | What we do |
|---|---|
| 202 with a task id | save the id and wait |
| 422, except `MG_00706` | failed, `refused` |
| any other 4xx (no credits, no access, too many requests, photo gone) | failed, `service_error`, with the code in the log |
| 5xx, no answer, or an answer we can't read | unknown, so look for the picture every 10 s until the deadline |
| the task failed | failed, `refused` for a `user_error`, otherwise `service_error` |
| finished, but only as a temporary picture | failed, `service_error`, because the key may not upload |
| nothing after 90 s | one last look, then failed with `timeout` |

**Invariants:**

- 1, ownership. Every query filters by `userId`, and the jobs get it too. Someone else's failed ad and a missing one look the same.
- 2, credits. The charge and the rows are one transaction, and so are the failure and the refund.
- 3, idempotency. The key is `<requestId>:<place>`. A repeat finds the first one and charges nothing. The database also allows only one living ad per place, so two tabs can't retry the same one.
- 4, status. Every move names the status it expects, so only one worker wins, and there is one refund.
- 5, no transaction across a network call. See the flows.
- 6 and 8, pixels and names. The preset says `overwrite: false`, and the address comes from the row's id.
- 7 and 9 and 10. Crops are signed addresses, zod checks every answer, and every call has a time limit.

**Failure modes:**

- The server dies after the save and before the start: the rows are `queued`. After 30 s the owner's open chat claims and runs them.
- It dies while Cloudinary works: the rows are `running`. After 105 s the open chat looks for the picture, and saves it or refunds.
- It dies between the move and the save: the picture is private already, and the next look finds it there.
- The chat is deleted meanwhile: waiting ads are refunded, and running ones finish and keep their charge, as the data model says.
- The picture arrives after the deadline: the user has the refund, and a file nobody knows about stays at a public address with a random name, until the sweep plan deletes it.
- Nobody opens the chat again: the ad stays unfinished and paid for until then.

**Trade-offs:**

- `after()` and asking every 2 s, over a webhook from Cloudinary. A webhook needs a public address, and this app also runs on localhost. The price is that `after()` dies with the server, which is why the rescue exists.
- Making the picture public first and moving it, over asking for a temporary one and uploading it privately. The first one can always be found again by its name, and a lost temporary picture would be paid for and gone. The price is about 2 seconds at an address nobody is given.

### The code that matters

```ts
// lib/actions/generate.ts
export const generate = {
  cost: 1,
  model: "gpt-image-2.5-flare-edit",
  label: "gpt-image-2.5-flare-edit/1", // saved on the row, and changed with any setting
  size: { width: 1024, height: 1280 },
};

// lib/cloudinary/ads.ts: POST https://api.cloudinary.com/v2/generate/<cloud>/image_to_image
{
  prompt, // our rules, the composition for this place, and then the user's words
  reference_images: [{ source_type: "managed_asset", asset_id: photo.cloudinaryId }],
  model: { id: generate.model },
  image_size: generate.size,
  format: "png",
  target: { target_type: "managed_asset", public_id: `generations/${id}`, upload_preset: "admaker_ads" },
  async: true,
}

// lib/data/generations.ts: the charge. 0 rows means there are too few credits.
Usage.where({ userId, month })
  .where((usage) => usage.used.lte(limit - cost))
  .updateAndCount((usage, { fns }) => ({ used: fns.add(usage.used, cost) }));
```

The API isn't in the SDK, so it is called with `fetch` and the key from `CLOUDINARY_URL`, on the server only.

### What the user sees

- **Chat:** the reply says "Making 2 ads.", then "Here are 2 ad concepts." or "Here's 1 ad concept. 1 didn't work.", with the tiles the studio already has. When the set is finished and something failed, a small outlined Try again button with the turning arrow icon sits 14 px under the tiles, lined up with their left edge.
- **Preview:** a failed ad says "No credit used.", or "Cloudinary refused these words or this photo. Try other words. No credit used."
- **Too few credits:** "You need 2 credits and have 1 left this month." under the box, and the words stay in it.
- **Header:** the number goes down on send and back up when an ad fails, without a reload.
- **Gone:** the line "Saved. Making ads isn't connected yet, so no credits were used."
- No new tokens, colours or components. The phone layout is the same, one below the other.

## Cost

Each send uses 2 AdMaker credits, and Try again 1 per failed ad. Crops and downloads use 0.

This plan's tests make **4 real pictures at most**: 1 in `check:provider`, 2 in a normal send, and 1 in a retry with a crash. The build stops and asks if the first one uses more than 10 of the 50 Cloudinary credits, or takes more than 60 seconds.

## Steps

On a new branch, `real-ads`, made from `main`, and not pushed. The nine `public/samples/samples (n).png` files are the user's and are never staged.

- [x] 1. Commit this plan. Write `scripts/setup-cloudinary.ts` and run it once. It adds one signed upload preset, `admaker_ads`, to the Cloudinary account and changes nothing else. (check: a second run says it is already right)
- [x] 2. Write `lib/actions/generate.ts` and `lib/cloudinary/ads.ts` (`startAd`, `checkAd`, `findAd`, signed addresses). Write `scripts/check-provider.ts`. (check: a photo that doesn't exist answers `service_error`, for free)
- [x] 3. Run `npm run check:provider`. **1 real picture.** (check: private, 4:5, and its price and time are written down here. The user sees the picture)
- [x] 4. Write `lib/data/ledger.ts` (charge, refund) and `lib/data/generations.ts` (add, claim, complete, fail, retry, abandoned) and use it in `lib/data/chats.ts`. Write `scripts/check-credits.ts`. (check: every line passes on a throwaway PostgreSQL 16 server)
- [x] 5. Write `lib/jobs/ads.ts` (`runAds`, `rescueAds`) and connect `startChat`, `generateAds`, `retryAds` and the message route. (check: types pass, and a send with a missing photo fails and refunds in the real app, for free)
- [x] 6. Change the studio: signed pictures in the ad tile and the preview, Try again in the chat, the greyed out Edit and 16:9, the messages above, and no more "Saved" line. (check: screenshots at 1440 and 390 px)
- [x] 7. Run the whole Verification section. **3 real pictures.** Delete the test user and its pictures, and close out.

## Files

- Create: `lib/actions/generate.ts`, `lib/cloudinary/ads.ts`, `lib/data/generations.ts`, `lib/jobs/ads.ts`, `scripts/setup-cloudinary.ts`, `scripts/check-provider.ts`, `scripts/check-credits.ts`
- Change: `lib/data/chats.ts`, `lib/data/images.ts`, `lib/data/types.ts` (16:9 can be missing, and an ad can say it was refused), `lib/studio/schemas.ts`, `app/studio/actions.ts`, `app/studio/page.tsx`, `app/studio/[chatId]/page.tsx`, `app/api/messages/[messageId]/route.ts`, `app/studio/_parts/conversation.tsx`, `chat-workspace.tsx`, `composer.tsx`, `preview.tsx`, `use-live-messages.ts`, `components/ui/ad-tile.tsx`, `components/ui/image-tile.tsx`, `package.json`, `docs/data-model.md` (the answered question about Generate and the limit), `prompts/README.md`
- Remove: the empty `editAd` action and its schema, which nothing would call. The edit plan writes the real one.

No new packages.

## Acceptance criteria

- WHEN a user sends a prompt with a photo on New chat THE APP SHALL open the chat with two ads that go from Waiting to Generating to Done or Didn't work, without a reload.
- WHEN a user sends a prompt in a chat they already have THE APP SHALL make two new ads from the chat's newest photo.
- WHEN an ad is finished THE APP SHALL have it as its own private picture in Cloudinary, and show it only through a signed address.
- WHEN an ad fails THE APP SHALL give its credit back once, and offer Try again in the chat and in the preview.
- WHEN a user presses Try again THE APP SHALL make new ads only in the failed places and keep the finished ones.
- WHEN the same send or retry arrives twice, or from two tabs at once, THE APP SHALL make and charge it once.
- WHEN there are too few credits THE APP SHALL save nothing, start nothing and say how many are left.
- WHEN the server stops while ads are being made THE APP SHALL finish or refund them the next time their owner has the chat open.
- WHEN a user names someone else's ad THE APP SHALL answer as if it didn't exist.

## Verification

- `npm run lint`, `npm run typecheck` and `npm run build` pass, one at a time, and no Cloudinary key or address of the API is in the browser's files. `npm run check:uploads` still passes.
- `npm run check:credits`, on the throwaway server, in under a minute. It refuses to run on any other database than one on this computer. It proves: a double click makes one set, 10 sends at once with 6 credits left make 3 sets, two tabs retrying the same ad make one, a job claimed twice runs once, an ad failed twice refunds once, a refund goes to the month that paid, a finished ad can't fail, another user's ad can't be retried, and `used` always equals the cost of the ads that didn't fail.
- **In the real app**, as a production build on the throwaway database, with one Clerk test user (`ads+clerk_test@example.com`), created for this and deleted at the end:
  - A normal send, watched from Waiting to Done. [2 pictures]
  - A send whose photo row points at no picture: both ads fail, both credits come back, and Try again shows in both places. [free]
  - **Proof of the principle:** the photo row is repaired, one ad is retried, and the server is stopped once Cloudinary has started. After a restart, opening the chat finds the picture, saves it, and charges 1. [1 picture]
  - Signed out, and with another user's ids: nothing is shown and nothing is saved.
- In Cloudinary: each ad is `authenticated`, at `generations/<id>`, and its public address is refused.
- Screenshots at 1440 and 390 px of waiting, generating, done, one failed, all failed and too few credits, compared with `prompt-assets/admuse-studio.png`.
- `npx prisma migration status` is clean. The hosted database gets no test rows.

## Risks and open questions

- **The price isn't known until step 3.** At 10 Cloudinary credits a picture, the free 50 would be 5 pictures a month, and after that every ad fails with a refund until next month or a paid plan.
- If Flare often needs more than 90 seconds, the deadline in the data model has to change, and that is the user's decision.
- A host that ends requests early stops the jobs too. The pages ask for 120 seconds (`maxDuration`). Check this before the first deploy.
- The rescue waits for the owner to open the chat. The sweep plan closes that gap, and it also deletes leftover pictures.
- Cloudinary writes the full prompt into the picture's own details. It is private like the picture and is deleted with it.
- The hosted database is 0.29 s away per trip, and a send now makes about three more trips. Expect Generate to take about a second longer before the chat opens. Step 7 measures it.

## Result

Built as planned on the branch `real-ads`, not pushed. No schema change, and no test rows in the hosted database. It made the 4 approved real pictures, which used 24 of the 50 free Cloudinary credits.

- **Price and time:** one picture costs 6 Cloudinary credits and takes about 30 seconds (28.7, 30 and 34). The free 50 a month are 8 pictures, so 4 sends.
- **A normal send:** Waiting, Generating after 4.5 s, the first ad after 31 s and the second after 35 s, without a reload. It used 2 credits.
- **Private:** each ad is `authenticated` at `generations/<id>`, the page holds only signed addresses, an unsigned one answers 401 and the public one 404.
- **Proof of the principle:** the server was killed 3 seconds into a retry. After a restart, opening the chat found the picture Cloudinary had finished, saved it and charged 1. Credits used always equalled the ads that didn't fail.
- **Failing:** with a photo Cloudinary can't find, both ads failed within 4 s, both credits came back, and the header followed. Try again showed in the chat and in the preview, and made two new attempts.
- **`npm run check:credits`:** 17 of 17 pass on a throwaway PostgreSQL 16 server, and it refuses the hosted database.
- **Refusals:** too few credits saves nothing and keeps the words. Another user's chat, message and failed ad don't exist for the caller. Signed out, everything is closed.
- **Speed:** Generate opened the chat after 10.6 s the first time. That never came back. Later requests, stopped just before the save, took 1 to 4 s, also straight after a restart. All of this was with a database on the same computer. The hosted one wasn't measured.
- **`npm run check:uploads`:** 23 of 23 pass. No key, secret or provider address is in the 34 browser files.
- Lint, types and build pass, and `migration status` is clean. The screens at 1440 and 390 px match the design.

Different from the plan:

- `lib/data/ledger.ts` also holds the limit of 200 and the double click guard, and `components/ui/signed.ts` is new. It tells the picture components when to skip Next.js's image optimizer.
- The chat now scrolls to Try again when the newest ads fail. The button was hidden below the edge at 1440 px.
- The header says "1 credit" and not "1 credits". A retry can now leave an odd number. This was built but not looked at in the browser.

Not tested:

- What Cloudinary answers when it refuses the words of a prompt, or fails after it has started. The code treats any end that isn't a picture as a failure and refunds it.
- A successful send in a chat that already had ads. Its failing twin and a successful retry ran there, on the same code.
- How long a host lets a request run. The pages ask for 120 seconds.

Outside the code: the upload preset `admaker_ads` stays in Cloudinary. The test user and all test pictures there are deleted.

The short prompt that would have done it in one pass: "Real ads with `gpt-image-2.5-flare-edit`. Each send saves the message, charges 2 credits and adds two job rows in one transaction, then `after()` starts them at `generations/<id>`, checks every 2 s, makes the picture private and saves it, or fails and refunds after 90 s. The poll route finishes what a stopped server left, and Try again adds new rows in the failed places."

## What we learned

- **Choose the address before you ask.** The picture's address comes from the job's id, so a server that dies loses nothing. The next one knows where to look, and never has to pay twice to find out.
- **The row is the truth, the running code is only a helper.** Any process can finish a job, because each step first checks that the job is still where it expects it.
- **Charge first, refund on failure.** Charging and adding the jobs in one transaction means ten sends at once can't spend the same credit.
- **Break it on purpose.** A photo id that doesn't exist fails for free, so the whole failure path could be tested without buying a picture.
- **Look at the failure screen too.** Every test line passed while Try again was hidden below the edge. Only the screenshot showed it.

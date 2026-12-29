# 02 · Studio

Status: done

<!-- review → approved → done, or dropped. Only the user approves. -->

**Request:** @prompt-assets/admuse-studio.png Build the studio from the attached design. Using only our design system components. Include that chat sidebar with new chat, a conversion with variation, the preview, resize and download, and how an ad look like while waiting, generating, done or failed. The design shows one page, so build the empty state with product upload and prompt box from the same components and show me what you choose. Use sample data with a small data layer for now so we can swap in real database layer later without touching the components. And make it work on the phones.

("conversion with variation" is read as "conversation with variations".)

## Goal

In development, a user opens `/studio`, adds a product photo, describes the ad, and picks 2 to 4 variations. The chat opens at `/studio/<chatId>`, where each ad moves from waiting to generating to done or failed. They pick an ad, see it large, ask for edits, make new variations, switch between 1:1, 4:5 and 16:9, and download it. Every chat is listed in the sidebar. It works at 1440 px and 390 px. The data is sample data behind `lib/data/chats.ts`, the one file the database plan will rewrite.

## Out of scope

- Real sign in, database, uploads, image generation, credits and billing.
- Headline editing. The design has no control for it on this page. The headline on the first sample ad is part of its photo.
- Background and Remove. The design has no pills for them.
- Renaming chats, notifications, the account menu and `/pricing`. The bell and avatar stay as drawn and do nothing yet, and the Pricing tab leads to a 404 until its plan is built.

## Decisions

Answered by the user:

- Decision: photos are **cropped from the design image** as placeholders, because that matches it exactly. (Replaced later, see "Update" under Result.)
- Decision: Generate **plays the states on a timer**, because the live flow can then be tried. `AGENTS.md` says there is no fake image provider, so the timer lives only in `lib/data/sample/` and is deleted with it. Nothing in it is a test of the real flow.
- Decision: the **arrow edits the selected ad, and Generate makes new variations**, because the drawn text is "Describe your next edit…". In a chat with no ads yet, both generate.
- Decision: phones show **Chat and Preview as two tabs**, with the prompt box at the bottom and the chat list in a drawer.

Defaults picked:

- Decision: add **zod 4.6.7**, pinned, because the rules ask for zod at every boundary. This is the only new dependency.
- Decision: the studio **answers "not found" in production** until sign in exists, because the sample store is one memory shared by every visitor, and one person's photo would show to another. `requireUserId()` in `lib/auth.ts` does this, so the page files keep their normal names, are still built and type checked, and only that function changes when Clerk arrives.
- Decision: seven components are **added to the design system** and shown on `/design-system`, because plan 01 left them out on purpose (chat bubble, chat row, thumbnail picker) and the studio can't be built without them. They use only existing tokens.
- Decision: Edit and Resize appear twice in the design and do the same thing in both places. **Edit** moves the cursor to the prompt box. **Resize** opens the three formats under the preview buttons.
- Decision: the **…** menu holds one item, Delete chat, with a second tap to confirm, because a drawn button should do something. Rename can come later.
- Decision: the preview opens in **4:5**, the format closest to the drawing, which is 3:4 and not one of our formats.
- Decision: a new set of ads selects itself, showing its first finished ad, or its waiting state until then.
- Decision: a failed ad has one **Try again**, in the preview. It makes a new job in the same place, so a status never moves backward.
- Decision: the credits pill shows a sample 240 and never moves, because charging belongs to the billing plan and is not faked.
- Decision: 16:9 is a plain crop here. The real one is an AI fill that costs 1 credit.
- Decision: buttons keep our pill shape. The image draws them with a 14 px radius, but the request says to use our components.

## Context

- Image: `prompt-assets/admuse-studio.png`, 1448 by 1086 px, 1 image px is 1 CSS px. Values below were measured from its pixels.
- Repo: tokens and 19 components from plan 01, a placeholder home page, no auth, database or zod. Lint, types and build pass before any change.
- Docs in `node_modules/next/dist/docs/app/`: `guides/server-actions.md`, `guides/instant-navigation.md`, `guides/authentication-with-cache-components.md`, `guides/preserving-ui-state.md`, `api-reference/functions/{refresh,connection,not-found}.md`, `api-reference/file-conventions/{route,error}.md`, `api-reference/components/image.md`.
- Facts from them: awaiting `params`, `connection()` or the session must sit inside `<Suspense>`. Pages are hidden, not unmounted, when you navigate, so effects clean up but state stays. Actions run one at a time per browser, so polling uses a route handler and not an action. `error.tsx` gets `retry`. `next/link` leaves links with `download` alone.

## Design

- **Principle:** depend on an interface, not on storage. Components know only the shapes in `lib/data/types.ts`. Pages and actions know only the functions in `lib/data/chats.ts`. What sits behind them can change.
- **Data:** no tables. The store is a `Map` on `globalThis`, seeded at start and lost on restart.
- **Flow (send):** the client makes a `requestId` → server action → `requireUserId()` → zod → `lib/data/chats.ts` → `refresh()` → for a new chat, `redirect()` to it.
- **Flow (watch):** while a message has unfinished ads, the client asks `GET /api/messages/<messageId>` every 2 s and stops when all are done or failed. In the sample store, status is worked out from the clock on each read, so nothing runs in the background.
- **Invariants:**
  - 1, ownership. Every data function takes `userId` first, and someone else's chat looks the same as a missing one. The seed holds one chat of another user to prove it.
  - 3, idempotency. Every paid action carries a `requestId`, and a repeat returns the first result.
  - 4, status moves forward only. Try again creates a new ad.
  - 6, edits create a new ad and never change the old one.
  - 9, zod in every action and in the route handler.
  - 2, 5, 7, 8 and 10 are not touched, because there is no money, database or outside call.
- **Failure modes:**
  - An action is refused: a short message under the prompt box, and the text stays.
  - Double click: the button is disabled while sending, and the `requestId` catches the rest.
  - Polling loses its connection: it says "Connection lost. Trying again." and keeps going.
  - The dev server restarts: new chats are gone, and their pages show "not found".
  - A page crashes: `app/studio/error.tsx` offers Try again.
- **Trade-offs:** a server side store behind actions and a route, over keeping sample data in the browser. The browser version is less code, but the swap would then rewrite every component.

### The data layer

```ts
// lib/data/types.ts, the only data file components may import
type AdStatus = "queued" | "running" | "succeeded" | "failed";
type AdFormat = "square" | "portrait" | "wide";                   // 1:1, 4:5, 16:9
type AdImage = { src: string; downloadUrl: string };
type Ad = { id: string; status: AdStatus; images: Record<AdFormat, AdImage> | null };
type Message = { id: string; author: "user" | "assistant"; text: string; photoUrl: string | null; createdAt: string; ads: Ad[] };
type ChatSummary = { id: string; title: string; thumbnailUrl: string | null; updatedAt: string };
type Chat = { id: string; title: string; variations: number; selectedAdId: string | null; messages: Message[] };
type Account = { name: string; photoUrl: string | null; credits: number; maxVariations: number };

// lib/data/chats.ts, the seam
getAccount(userId)                       listChats(userId)
getChat(userId, chatId)                  getMessage(userId, messageId)
startChat(userId, { requestId, prompt, photoRef, variations })
generateAds(userId, { requestId, chatId, prompt, photoRef })
editAd(userId, { requestId, chatId, adId, prompt })
retryAd(userId, { requestId, adId })
selectAd(userId, { chatId, adId })       deleteChat(userId, chatId)
```

Screen words: queued is **Waiting**, running is **Generating**, succeeded shows the image, failed is **Didn't work**.

Every format has its own address, because the real ones are separate signed URLs.

**Upload seam:** `lib/studio/upload.ts` has one browser function, `uploadPhoto(file)`, that returns `{ photoRef, previewUrl }`. For now it shrinks the photo to 512 px and returns it as text, which stays under the 1 MB limit for actions. Later it posts to Cloudinary, and `photoRef` becomes the asset id. It accepts JPG, PNG and WebP up to 10 MB.

**Swapping later** changes `lib/data/chats.ts`, `lib/auth.ts`, `lib/studio/upload.ts` and the `photoRef` rule in `lib/studio/schemas.ts`, and deletes `lib/data/sample/`. No file in `components/` or `app/studio/` changes.

### Sample chats

| Chat | Date | Shows |
|---|---|---|
| Perfume Campaign | today, 10:24 | the design's conversation, three finished ads |
| Sneaker Launch | Oct 26 | two generating, one waiting |
| Headphone Ad | Oct 25 | two failed |
| Skincare Product | Oct 24 | three waiting |
| Coffee Brand | Oct 22 | text only, no ads yet |

The middle three stay as they are, so each state can always be looked at. New ads wait 3 s, then generate for 4 to 8 s, and end as sample perfume photos whatever the product is. A prompt with the word "fail" makes its first ad fail.

### New and changed components (`components/ui/`)

| Component | What it is | States |
|---|---|---|
| `AdTile` (new) | one ad, as a small pick button or the large preview | waiting, generating, done, failed, selected, common |
| `ChatBubble` (new) | round icon, outlined bubble, time, optional photo | user, assistant |
| `ChatRow` (new) | 66 px photo, title, date, slot for the menu | default, hover, focus, active |
| `PromptBox` (new) | growing text field with a button at each end | default, hover, focus, filled, disabled, error |
| `UploadBox` (new) | pick or drop a product photo | empty, hover, dragging, filled, error |
| `Drawer` (new) | native `<dialog>` that slides in from the left | closed, open |
| `Menu` (new) | native popover opened by an icon button | closed, open |
| `Button` | adds `mint` (New chat) and `size="sm"` (toolbar) | as before |
| `IconButton` | adds a `plain` shape with no border (+, send, …) | as before |
| `Frame` | adds `omit`, because the pill replaces one corner in the middle panel | default |

How the four ad states look, since the design shows only done:

- **Waiting:** sage tile, clock icon, WAITING.
- **Generating:** soft mint tile, a teal glow streak sweeping across, sparkle icon, GENERATING. With reduced motion the streak stands still.
- **Done:** the photo. The selected one has a 3 px brand ring with a 4 px gap, as drawn.
- **Failed:** cream tile, red outline and warning icon, DIDN'T WORK. The large one adds "No credit used." and Try again.

Each state has an icon and a word, so it never depends on color alone. A hidden live line reads progress out ("2 of 3 ads done").

### Layout, desktop

At 1448 px: page padding 22 px, header 75 px, then three panels 309, 576 and 490 px wide with 15 px gaps, filling the window height. Panels have a 1 px `line` outline and corner brackets 12 px in.

- **Chats:** NEW CHAT, mint, 260 by 48. RECENT in muted Kode Mono, a divider, then rows 80 px high with dividers. The active row is mint with a `panel` radius. Barcode at the bottom left.
- **Conversation:** the sage pill AI PRODUCT AD GENERATOR with a bolt at the top left, in place of that bracket. Bubbles 452 px wide next to a 42 px round icon (user: mint-soft with a person, assistant: outlined with the logo mark). Times at the bottom right. Ads in a row, 135 by 148 px, 14 px gaps. Prompt box 548 by 50. Below it GENERATE (yellow), EDIT, RESIZE, NEW CHAT. The messages scroll and the prompt box stays.
- **Preview:** the ad, 430 px wide with a `panel` radius, a vertical barcode at its right, the same set as small tiles, then EDIT, RESIZE, DOWNLOAD (yellow). Resize shows 1:1, 4:5 and 16:9 below the buttons. The image shrinks to fit shorter windows, and the buttons don't move when the format changes.

### Layout, empty state (`/studio`)

The same three panels, so nothing jumps when the first chat starts:

```text
+------------+-----------------------------+----------------------+
| + NEW CHAT | AI PRODUCT AD GENERATOR     | +------------------+ |
| RECENT     |                             | |                  | |
| Perfume    | START WITH YOUR PRODUCT     | |   Your ad shows  | |
| Sneaker    | Add a photo, describe the   | |   up here.       | |
| Headphone  | ad, pick how many you want. | |                  | |
| Skincare   | +- - - - - - - - - - - - -+ | |                  | |
| Coffee     | |  Drop a product photo   | | +------------------+ |
|            | |     [ CHOOSE PHOTO ]    | |                      |
|            | |  JPG, PNG or WebP, 10 MB| | EDIT RESIZE DOWNLOAD |
|            | +- - - - - - - - - - - - -+ |  (all turned off)    |
|            | ( + Describe your ad…   > ) |                      |
|            | VARIATIONS (2)(3)(4)  GENERATE                     |
+------------+-----------------------------+----------------------+
```

After a photo is picked, the box shows it with Change and Remove. The default is 3 variations, as in the design. Missing photo or text gives a short message where it is missing. On phones there are no tabs here, only the middle panel.

### Layout, phone

One column with a 16 px gutter. The header scrolls away. A bar with the menu button, the chat title and the CHAT and PREVIEW pills stays at the top, and the prompt box with GENERATE, EDIT and RESIZE stays at the bottom. NEW CHAT moves into the drawer. Panel outlines, brackets and barcodes are hidden. Tapping an ad opens Preview, and Edit goes back to Chat. Touch targets are 44 px.

## Cost

0 generations and 0 Cloudinary credits. In the real app Generate costs 1 per variation, Edit and Try again 1, and Resize to 1:1 or 4:5 and Download 0.

## Steps

Commits go on a new branch, `studio`, and are not pushed.

- [x] 1. Add zod. Write `lib/data/types.ts`, `lib/studio/schemas.ts`, `lib/auth.ts`, the sample store, seed and photos, and `lib/data/chats.ts`. (check: types pass, no cream edges on the crops)
- [x] 2. Add the actions and the message route. (check: the route answers 200 for own, 404 for unknown and for another user's message)
- [x] 3. Build the new components and extend `Button`, `IconButton` and `Frame`. Show every state on `/design-system`. (check: every row of the table is on the page)
- [x] 4. Build the studio layout, header and sidebar with New chat, active row and delete. (check: moving between chats keeps the sidebar)
- [x] 5. Build the conversation, prompt box and polling. (check: a new set goes waiting, generating, done without a reload)
- [x] 6. Build the preview, Resize, Download and Try again. (check: the downloaded file has the chosen shape)
- [x] 7. Build the empty state with upload. (check: photo and prompt start a chat that shows that photo)
- [x] 8. Compare with the image at 1448 and 1440 px, then fix and repeat. (check: only listed differences remain)
- [x] 9. Build the phone layout. (check: no sideways scroll at 390 px)
- [x] 10. Run the whole Verification section. (check: all pass)

## Files

- Create: `lib/auth.ts`, `lib/data/{types,chats}.ts`, `lib/data/sample/{store,seed}.ts`, `lib/data/sample/photos/*`, `lib/studio/{schemas,upload,formats}.ts`, `app/studio/{layout,page,error,not-found}.tsx`, `app/studio/[chatId]/page.tsx`, `app/studio/actions.ts`, `app/studio/_parts/*`, `app/api/messages/[messageId]/route.ts`, `components/ui/{ad-tile,chat-bubble,chat-row,prompt-box,upload-box,drawer,menu}.tsx`
- Change: `components/ui/{button,icon-button,frame}.tsx`, `app/design-system/_parts/states.tsx`, `app/globals.css` (the generating animation and any missing sizes), `package.json`, `package-lock.json`, `prompts/README.md`

## Acceptance criteria

- WHEN the user opens the Perfume Campaign chat at 1448 px THE APP SHALL match the image apart from the listed differences.
- WHEN a photo and a prompt are sent from `/studio` THE APP SHALL open a new chat at the top of the sidebar with the chosen number of ads waiting.
- WHEN an ad's status changes THE APP SHALL show it within about 2 s without a reload.
- WHEN an ad fails THE APP SHALL say so, say no credit was used, and offer Try again.
- WHEN a format is picked THE APP SHALL show and download the ad in that shape.
- WHEN the same request arrives twice THE APP SHALL create one message.
- WHEN a chat is missing or belongs to someone else THE APP SHALL show the same "not found" page.
- WHEN the app runs in production THE APP SHALL not serve sample data.

## Verification

- `npm run lint`, `npm run typecheck` and `npm run build` pass, run side by side.
- Screenshots of the perfume chat, each state, the empty state and the phone tabs and drawer at 1440 and 390 px, taken with the installed Chrome.
- One scripted browser run: upload, generate, watch the states, edit, resize, download, a "fail" prompt, Try again, delete. The console stays free of errors.
- Keyboard only: reach every control, send with Enter, close the drawer and menu with Escape.
- **Proof of the principle:** replace `lib/data/chats.ts` for one run with a second, empty version. The studio must still compile and show its empty state with no change to any component. A search must also find no import of `lib/data/sample` outside `lib/data/chats.ts` and `lib/auth.ts`.
- **Proof of idempotency:** send the same `requestId` twice at once and count one new message.
- **Proof for production:** `next start` serves no sample chat on `/studio`, and the message route answers 404.
- A search for raw colors in `app/` and `components/` finds them only in `globals.css`.

## Risks and open questions

- The second and third perfume photos exist only as 135 px thumbnails, so they look clearly blurry in the large preview. Sharper files with the same names in `lib/data/sample/photos/` fix it. (Fixed by the new sample pictures.)
- "Not found" pages inside `<Suspense>` may answer with status 200 and not 404, because streaming has already started. The content is still the "not found" page.
- The … menu is placed with CSS anchor positioning. In browsers without it, the menu opens in the middle of the screen.
- `Chat.selectedAssetId` in the real model can only hold a finished ad, so picking an unfinished one stays in the browser.

## Result

Shipped: `/studio` (empty state) and `/studio/<chatId>` (the design), seven new design system components with every state on `/design-system`, and a sample data layer behind `lib/data/chats.ts`. It works at 1440 and 390 px. Lint, types and build pass.

Different from the plan:

- New ads wait 3 s and not 2 s, because a slow dev server could answer after the wait was over, and Waiting was never seen.
- Three small files were added: `lib/studio/limits.ts`, `lib/studio/ads.ts` and `lib/data/sample/photos.ts`. The design system page got `state-grid.tsx` and `studio-states.tsx`.
- `ImageTile` gained a `radius`, because a radius class passed in from outside can lose to the component's own.
- The prompt box reacted to taps on only 24 px of its height. It now uses the full height.
- The timed browser checks ran on a production build with the production guard lifted for that build only, because this computer runs out of memory with a dev server and a browser together. The guard was put back, and the final build was checked with it on.
- The work landed in six commits and not one per step.

Accepted differences from the image: buttons are pills. The preview is 4:5 and not 3:4, so it is about 43 px shorter, and everything below it sits higher. The logo mark has one color. Kode Mono is wider and lighter than the drawn letters. The chat row shows 10:25, the time of its last message, where the image shows 10:24.

Update, 29 Dec 2026: the user supplied new sample pictures, so the crops from the design are gone. `public/samples/ads` holds three framings (full, close, low) of one ad per product in all three formats, `public/samples/products` holds the thumbnails, and each chat now ends with ads of its own product. The skincare thumbnail is cut from its ad, because there is no separate product photo.

Known limits: variations are framings of one ad, not different ads. Missing chats show the "not found" page with status 200. The Pricing tab logs a 404 until its page exists.

One prompt that would have done it: "Build /studio from this image with our design system, adding the missing components to it. The arrow edits the selected ad and Generate makes a new set. Phones get Chat and Preview tabs. Keep sample data behind lib/data/chats.ts, play the ad states on a timer there, and answer not found in production."

## What we learned

Depend on an interface, and the storage behind it can wait. Components know only the shape of a chat, and pages know only ten functions, so a completely different data layer dropped in and nothing on screen had to change. The proof is doing the swap once before you need it. The other lesson is that a status worked out from the clock on each read needs no background work, and the screen only has to keep asking.

# 10 · Pricing page

Status: done

<!-- review → approved → done, or dropped. Only the user approves. -->

**Request:** Build the pricing page from the attached design using our design system components. Show the free plan with $10 generation a month, and two variations, Pro at $19 a month with 200 generation, 4 variations. HD downloads and full chat history, and team at $49 a month for up to 5 people sharing 600 generations with everything in Pro. @prompt-assets/admuse-pricing.png . Keep the plan details in one place so Billy can use them later. Make it work on phones and don't connect payment yet.

("$10 generation" is read as "10 generations" on a $0 plan, as in the design, and "Billy" as "billing".)

## Goal

Anyone can open `/pricing`, signed in or not, and compare Free, Pro and Team on a desktop or a phone. Free starts them off. Pro and Team show their price and what they include, and say "Coming soon". Every price and limit is written once, in `lib/plans.ts`, where the billing plan will read it.

## Out of scope

- Payment, Clerk Billing, plans in Clerk, and `lib/entitlements.ts`.
- Changing what anyone can use. Until billing, everyone keeps `UNTIL_BILLING` (200 credits, 2 variations), so the page describes the plans and enforces nothing.
- The shared pool of 600 for a team, HD downloads, and hiding older chats on Free. None of them is built.
- Marking someone's current plan, because nobody has one yet.
- Yearly prices, a comparison table and questions and answers. The design has none.

## Decisions

Answered in the question panel:

- Decision: **three cards in one row**, next to the title and photo, because it keeps the drawn composition. The cards become 300 px wide where the design has 402 and 462.
- Decision: **the perfume photo we already have**, in rounded corners inside the drawn brackets, because the drawn cutout isn't in the project.
- Decision: **Pro and Team buttons say "Coming soon" and are disabled**, because nobody can buy yet.

Defaults picked:

- Decision: the request wins over the image, so Pro has 200 generations and not the drawn 1,000.
- Decision: the numbers on the cards are worked out from `lib/plans.ts` and never typed on the page, so a changed limit can't leave an old one on a card.
- Decision: Free also shows two lines from the design, "Exports in 1:1, 4:5 and 16:9" (true today) and "Limited chat history" (agreed in `docs/data-model.md`). Without them the card is almost empty, and "Full chat history" on Pro has nothing to compare with.
- Decision: **"Priority generation", "Advanced AI editing" and "Basic AI editing" are left out**, because there is no priority queue and editing is the same on every plan.
- Decision: Get started leads to `/sign-up`. Signed in, the same button says "Open studio" and leads to `/studio`.
- Decision: the header shows a signed in person's credits, as drawn, and none to visitors. The avatar stays out, because the account menu lives in the studio's sidebar (plan 03).
- Decision: if the credits can't be read, the header leaves them out and the page still works. Prices shouldn't depend on the database.
- Decision: buttons keep our Kode Mono capitals. The image draws them in Inter, but the request asks for our components.
- Decision: the photo is hidden below 768 px, so the first plan is on the first screen, as on the sign in page.
- Decision: the photo file moves from `app/(auth)/_photos/` to `app/_photos/`, because two pages now use it.

## Context

- Image: `prompt-assets/admuse-pricing.png`, 1448 by 1086 px, 1 image px is 1 CSS px. The values below were measured from its pixels.
- Repo: `components/ui/**`, `app/globals.css`, `app/(auth)/**`, `app/studio/layout.tsx`, `lib/auth.ts`, `lib/data/{chats,ledger}.ts`, `lib/links.ts`, `proxy.ts`, `docs/data-model.md`, plans 01, 03, 08 and 09.
- Next.js docs, in `node_modules/next/dist/docs/app/`: `guides/authentication-with-cache-components.md`, `guides/public-static-pages.md`, `guides/adopting-partial-prefetching.md`, `api-reference/components/image.md`.
- Skill: `clerk-billing`, only to give the plan data a shape billing can use.

What exists already:

- `/pricing` is on the proxy's open list and in the header, and answers 404 until this plan is built.
- `requireCaller()` sends visitors to sign in, so an open page can't use it. There is no way yet to ask "is someone signed in?".
- `Header` has the active Pricing tab, the credits pill and `prefetch={false}` for pages that visitors see.

## Design

- **Principle:** one source of truth. Each fact about a plan is written once, and everything that shows or enforces it reads it from there.
- **Data:** no tables and no migration. One new file without imports, so pages, server code and scripts can all read it:

```ts
// lib/plans.ts
/** What each plan costs and includes. The pricing page shows it, and billing will enforce it. */
export type Plan = {
  name: string;
  /** One sentence for the card. */
  summary: string;
  /** US dollars a month. */
  price: number;
  /** Generations a month, shared by everyone on the plan. */
  generations: number;
  /** The most ads one prompt can make. */
  variations: number;
  /** How many people share the plan. */
  people: number;
  hdDownload: boolean;
  fullHistory: boolean;
};

export const PLANS = {
  free: { name: "Free", price: 0, generations: 10, variations: 2, people: 1, hdDownload: false, fullHistory: false, … },
  pro: { name: "Pro", price: 19, generations: 200, variations: 4, people: 1, hdDownload: true, fullHistory: true, … },
  team: { name: "Team", price: 49, generations: 600, variations: 4, people: 5, hdDownload: true, fullHistory: true, … },
} as const satisfies Record<string, Plan>;

export type PlanKey = keyof typeof PLANS;
```

- **Flow:** GET `/pricing` → the proxy lets everyone in → the title, photo and three cards come ready made from the build → the header's credits and the Free button wait behind `<Suspense>` for the session → signed in: one read of this month's `Usage` row.
- **Session:** `lib/auth.ts` gets `findCaller()`, which returns the caller, or null when signed out. Its comment says it is only for open pages and protects nothing. While it waits, the page shows the signed out header and "Get started".
- **Prefetch:** visitors get `prefetch={false}` on the header links, so the router doesn't remember "sign in first" for the studio.
- **Invariants:** 1, ownership. The only saved data read is the person's own `Usage`, through the existing `getAccount(caller)`. The others aren't touched, because nothing is written, charged or sent.
- **Failure modes:**
  - The database doesn't answer: the header has no credits, and everything else works.
  - The session is slow: visitors already see the right page, and signed in people see the credits and "Open studio" appear.
  - Someone enables the button in the browser's tools: nothing happens, because it has no action.
- **Trade-offs:** our own cards over Clerk's `<PricingTable />`. Clerk's table needs billing switched on, can't match the design, and shows user plans and team plans in two separate tables. The price: Clerk will hold its own copy of each price, so the billing plan needs a check that both agree.

### Words

- Pill PRICING with an arrow, title "Choose your plan" on two lines, and "Generate, edit, and create high-impact product ads with AI."
- Tab title: "Pricing · AdMaker". Bottom line: "AdMaker / Pricing".

| | Free | Pro | Team |
|---|---|---|---|
| Price | **$0** / month | **$19** / month | **$49** / month |
| Summary | Try AdMaker and create stunning ads. | Unlock the full power of AdMaker for creators and businesses. | One pool of generations for your whole team. |
| Lines | **10** generations / month | **200** generations / month | **600** generations / month, shared |
| | **2** variations per prompt | **4** variations per prompt | Up to **5** people |
| | Exports in 1:1, 4:5 and 16:9 | HD downloads | Everything in Pro |
| | Limited chat history | Full chat history | |
| Button | Get started, or Open studio | Coming soon | Coming soon |

### Layout, desktop

Measured at 1448 px. The page gutter and header are the ones from the sign in layout.

| Part | In the image | We use |
|---|---|---|
| Page brackets | x 59 to 1387, y 175 to 956, none at the bottom left | `Frame omit="bottom-left"` |
| PRICING pill | 152 × 41, sage, arrow after the word | `Pill variant="sage" size="xl"` |
| Title | two lines, 86 px apart, 335 px wide | `text-title` (64/70), because the column is narrower. `text-h1` from 1280 to 1399 px |
| Line below | Inter 20 px, 28 px apart | new token `text-body-lg` |
| Photo | x 77 to 454, y 651 to 956, four brackets | `Frame` around a `rounded-photo` picture |
| Streak | teal, above the photo's right edge | `Glow` |
| Cards | y 225 to 895, dark outline, corners about 28 px | `border-line-strong`, `rounded-header`, 24 px padding |
| Plan name | 98 × 45 pill, sage for Free and mint for Pro | `Pill size="xl"`. Team is `outline` |
| Price | digits 64 px high, then "/ month" in Inter | `text-title` and `text-body` |
| Summary, lines | Inter 20 px | `text-body`, because the cards are narrower |
| Line between | 1 px, `#eceae6` | `Divider` |
| Checks | 22 px, ink | lucide `Check` |
| Button | 58 px high, full width, at the bottom of the card | new `Button size="xl"`. Free is `secondary`, Pro `action`, Team `secondary` |
| Pro's corner glow | soft teal band across the top right | new `Glow variant="corner"`, cut off by the card |
| Bottom line | y 998 to 1061, open at the top, barcode left, label and three 12 px squares right | `border-line`, `Barcode`, `text-pill-sm` in `muted`, squares in `line` |

- Columns at 1440 px: 372, 300, 300 and 300 px, with 16 px between them. The cards are equally tall, so the buttons line up.
- Proposed additions to the design system, all shown on `/design-system`: the token `--text-body-lg` (1.25rem, line 1.75rem, tracking -0.01em), `Button size="xl"` (58 px, full width, centered) and `Glow variant="corner"`.
- `PlanCard` stays in `app/pricing/_parts/`, because only this page uses it.

### Layout, smaller screens

- **1024 to 1279 px:** title on the left and photo on the right, and the three cards in a row below.
- **768 to 1023 px:** the same top, and the cards in one column, at most 576 px wide and centered.
- **Below 768 px:** one column with a 16 px gutter: header, pill, title in `text-h1`, line, then Free, Pro and Team. No photo, page brackets or streak. Buttons are 58 px high.

## Cost

0 generations and 0 Cloudinary credits.

## Steps

Commits go on a new branch, `pricing`, made from `main`, and are not pushed.

- [x] 1. Write `lib/plans.ts`. (check: typecheck passes, and the numbers match the table above)
- [x] 2. Add `text-body-lg`, `Button size="xl"` and `Glow variant="corner"`, and show them on `/design-system`. (check: the new states show, and the old ones look as before)
- [x] 3. Add `findCaller()`. Move the perfume photo and fix its import. (check: the sign in page still shows it)
- [x] 4. Build the page, the card, the header with credits and the Free button. (check: the page opens signed out and signed in)
- [x] 5. Compare with the image at 1448 and 1440 px, then check 390 px and the sizes between, fix and repeat. (check: only listed differences remain)
- [x] 6. Run the whole Verification section and close out. (check: all pass)

## Files

- Create: `lib/plans.ts`, `app/pricing/page.tsx`, `app/pricing/_parts/plan-card.tsx`
- Move: `app/(auth)/_photos/perfume.jpg` to `app/_photos/perfume.jpg`
- Change: `app/globals.css`, `components/ui/{button,glow}.tsx`, `lib/auth.ts`, `app/(auth)/sign-in/[[...sign-in]]/page.tsx`, `app/design-system/_parts/states.tsx`, `prompts/README.md`

## Acceptance criteria

- WHEN a signed out visitor opens `/pricing` THE APP SHALL show the three plans without sending them to sign in, and no credits in the header.
- WHEN a signed in person opens `/pricing` THE APP SHALL show their own credits, and "Open studio" on Free.
- WHEN a visitor presses Get started THE APP SHALL open sign up, and the studio after it.
- WHEN anyone reaches the Pro or Team button THE APP SHALL show "Coming soon" and do nothing.
- WHEN a number changes in `lib/plans.ts` THE APP SHALL show it on the card with no other edit.
- WHEN the credits can't be read THE APP SHALL still show the plans.
- WHEN the window is 1440 by 900 px THE APP SHALL show all three buttons without scrolling.
- WHEN the window is 320 px wide or more THE APP SHALL not scroll sideways.

## Verification

- `npm run lint`, `npm run typecheck` and `npm run build`, one at a time, because this computer runs out of memory otherwise. The build lists `/pricing` as partly prerendered.
- Screenshots at 1440 and 390 px next to the image, then 320, 768, 1024 and 1280 px, with a measured check that nothing is wider than the window.
- Signed out: `/pricing` answers 200, with no redirect and no credits in the page.
- Signed in with one test user in Clerk's development app, `ada+clerk_test@example.com`, deleted at the end: the credits match the studio's header, and Open studio works. Nothing is written to the database.
- On a production build: from `/pricing` signed out, go to sign in, sign in, and land in the studio and not on an empty page.
- With a database address that doesn't answer, for one run: the plans show, and the header has no credits.
- Keyboard: Tab reaches the header and Get started, and skips the two disabled buttons. A screen reader hears each plan's name as a heading and its lines as a list.
- **Proof of the principle:** change Pro to 250 generations and $29, and see both on the card with no other edit. Then change them back. A search finds none of the prices or limits in `app/pricing/`.

## Risks and open questions

- **The page promises more than the app does today.** Free says 10 generations while every account still gets 200 a month and 2 variations, and a signed in person can see "200 credits" above it. HD downloads and full history don't exist yet. "Coming soon" keeps anyone from paying for them. Don't launch before the billing plan.
- **A shared pool changes the data model.** `Usage` belongs to one person, and AGENTS.md says the sender pays. Team needs a pool for each workspace, so the billing plan has to change that table, the charge and the refund.
- **Team has to be an organization plan in Clerk**, while Free and Pro are user plans. Clerk's guide says a plan's seat limit, 5 here, can't be changed after the plan is made.
- "Limited chat history" has no number yet. The billing plan decides it.
- The photo in a frame is the biggest difference from the image. A cutout with a clear background can replace it later by changing one file and its frame.

## Result

Built as planned on the branch `pricing`, in small commits and not pushed. No generations and no Cloudinary credits were spent.

Every check in Verification was run:

- **Lint, types, build:** all pass. `/pricing` is partly prerendered and answers a visitor in 0.11 s.
- **Signed out:** 200, no redirect, no credits. Get started opens the sign up form, and both paid buttons are disabled.
- **Signed in:** the header shows the same 200 credits as the studio, and Open studio leads there. The test user left no rows in `User`, `Usage` or `Chat`, and is deleted.
- **Journey on the production build:** pricing, Studio tab, sign in form with password and email code, and then the studio with its prompt box.
- **No database:** with an address that never answers, the three plans show and only the credits are missing.
- **Proof of the principle:** with Pro at $29 and 250 generations in `lib/plans.ts`, the card showed both with no other edit. It is changed back, and no price or limit is typed in `app/pricing/`.
- **Layout:** no sideways scroll at 320, 390, 768, 1024, 1280, 1440 and 1448 px. At 1440 by 900 the buttons end at 754 px.
- **Keyboard:** Tab goes Studio, Pricing, Notifications, Get started, and skips the disabled buttons. The plan names are headings and their lines are lists.

Different from the plan:

- The streak shows only from 1400 px. Below that it crossed the text or the header.
- On a tall window the bottom line sits at the bottom of the page, as drawn.
- The credits get 5 seconds to load, with the existing `withTimeout`, and then the header goes without them.

Different from the image, and still so: the photo is framed and not a cutout, the cards are narrower with smaller text, buttons use our Kode Mono capitals, the barcode is our 34 px one and not 20 px, and there is no avatar.

One prompt that would have done it: "Build plan 10 from `admuse-pricing.png` with three equal cards in one row, the perfume photo in a frame, paid buttons as a disabled Coming soon, and every price and limit read from `lib/plans.ts`."

## What we learned

- **Write a fact once, and work out the sentence.** The card says "200 generations / month" because the plan says 200. When billing enforces the same number, the page can't promise something else.
- **An open page shouldn't need what it only decorates itself with.** The credits are a nice extra, so they wait on their own and may fail on their own, and the prices always show.
- **Check the check.** Two failures looked like an empty sign in page, and both were mistakes in the test script. Comparing with an older page that does the same thing showed it in one run.

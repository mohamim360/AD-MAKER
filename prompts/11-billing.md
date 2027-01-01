# 11 · Billing

Status: done

<!-- review → approved → done, or dropped. Only the user approves. -->

**Request:** Now connect real billing with clerk billing using the clerk billing skill, where a person buys pro and a team admin buys team. The upgrade button opens clerk's checkout and limit and feature from the plan of whatever is open, personal or team. Checked on the server every time. An unpaid team can invite people but not generate. Every paid action spends those monthly generations, give them back when a job fails, and can never change twice or go over the limit. Even with a double click, a retry, or 5 requests at once. Show the plan and generations left in the studio.

("never change twice" is read as "never charge twice".)

## Goal

A person upgrades to Pro, and a team's admin upgrades the team, in Clerk's checkout. What you can do comes from the space that is open: personal uses your own plan, and a team uses the team's plan and its shared pool. Every ad, edit, retry and 16:9 takes from that space's monthly generations, exactly once, and a failed one goes back. A team without a plan can invite people and use the ads it has, but can't make new ones. The studio always shows the plan and how many generations are left.

## Out of scope

- HD downloads. The cards say "coming soon", and a later plan builds them.
- Real money. This uses Clerk's shared test gateway in the development app. Production needs your own Stripe account.
- Yearly prices, free trials, coupons, extra packs and refunds of money.
- Webhooks and our own copy of anyone's plan. See Trade-offs.
- The jobs `npm run sweep` and `npm run audit:credits`. They belong to failure handling.

## Decisions

Answered in the question panel:

- Decision: **chat history is limited now, and HD comes later.** The cards say "HD downloads, coming soon", so nobody pays for something that is missing.
- Decision: **Free shows chats with a message in the last 30 days.** Older ones are hidden and never deleted. A team without a plan gets the same rule.

Needs approval with this plan:

- Decision: **the open space pays, and no longer the sender.** This follows from the request and replaces "the sender pays" from plan 08. `Usage` belongs to a workspace, so a team has one pool of 600. A team without a plan has 0, so making more teams still never makes more generations.
- Decision: **invariants 1 and 4 change their wording.** Credits are filtered by `workspaceId` and not by `userId`, and a refund goes to the space that paid.
- Decision: **a migration on the hosted database, which holds real rows.** It renames one column. It is backed up first, to a file outside the project.
- Decision: **two plans and two features in the Clerk development app**, and new names for its two free plans. Previewed first. The exact change is under Design.
- Decision: **three test users, two test teams and purchases with Clerk's test card** in the development app. No real money moves. The users and teams are deleted at the end.

Defaults picked:

- Decision: you buy for the space that is open. With a team open, the session doesn't say if you have Pro yourself, so the Pro card then offers "Switch to personal".
- Decision: the plan is read from the signed session with `has()`, on every request. See Trade-offs for the 60 seconds this costs.
- Decision: every check names its scope, `user:pro` or `org:team`. Without one, `has({ plan: "pro" })` is also true for a plan of the other kind.
- Decision: our own cards with Clerk's `<CheckoutButton />`, because plan 10 chose them and Clerk's table can't match the design.
- Decision: the number of generations comes from the plan, and `four_variations` and `full_history` are Clerk features, as AGENTS.md says. There is no `hd_download` feature in Clerk until HD exists, because Clerk would show it in its own windows.
- Decision: teams stay at 5 people through Clerk's default limit, which is 5 already. Clerk's own seat limit can't be changed once a plan is made, and the default also covers teams without a plan.
- Decision: changing a plan, cards, invoices and cancelling stay in Clerk's windows. "Manage plan" opens them, and so does Billing in the account menu.
- Decision: the app says "generations" and no longer "credits", because that is what the plans sell.
- Decision: headline, crop, download, picking a version, and deleting stay free, also for a team without a plan.
- Decision: limits stay per calendar month in UTC.

## Context

- Skills: `clerk-billing` with its four references, and `prisma-8`.
- Docs under https://clerk.com/docs/: `guides/billing/overview`, `guides/billing/seat-limit-plans`, `nextjs/guides/billing/for-b2b`, `nextjs/reference/components/billing/checkout-button`, `.../subscription-details-button`, `guides/sessions/session-tokens`, `nextjs/guides/development/webhooks/billing`.
- Repo: `lib/{plans,auth}.ts`, `lib/data/**`, `lib/jobs/ads.ts`, `app/studio/**`, `app/pricing/**`, `scripts/check-*.ts`, `docs/data-model.md`, plans 06, 08 and 10, and `prompt-assets/admuse-studio.png`. No design shows billing in the studio.

Facts:

| Fact | From |
|---|---|
| Billing is already on for people and teams, with two free plans (`free_user`, `free_org`) and no features. At most 5 members, and nobody has to pick a team | the Clerk app, 1 January 2027 |
| The session holds only the open space's plan, as `pla` (`u:pro` or `o:team`) and `fea` | Clerk's session token page |
| `has()` without a scope looks at user and team plans together. With one it looks at that kind only | `@clerk/shared` 4.55.0, `authorization.mjs` |
| `<CheckoutButton />` throws when signed out, and for a team when none is open. It needs Clerk's plan id, which differs per app | `@clerk/react` 6.22.4 |
| `clerkClient()` refuses to run inside `"use cache"`. `createClerkClient()` from `@clerk/nextjs/server` works | `@clerk/nextjs` 7.15.3 |
| Upgrades start at once. A cancelled plan lasts until the end of its period | Clerk's FAQ and webhook page |
| The server calls for billing are marked experimental | `@clerk/backend` 3.41.0 |
| Hosted rows: 1 user, 5 chats, 11 attempts, and `Usage` of 3 (December) and 6 (October). All are personal, and they add up | the database, read only |
| `migration plan --rename` keeps a renamed column's values | the Prisma skill |

**A bug this plan has to avoid.** Today the first charge of a month looks for the `Usage` row and creates it when missing. That is safe only because one person's sends wait for each other. In a team, two people can both find no row, and the second create breaks the unique rule. `saveOnce` reads that as a repeat of the same send, and answers "That photo is already in a chat". So the row has to exist and be locked before anything is added to it.

## Design

- **Principle:** the limit, the space and the person all come from one signed session, and one SQL statement checks the limit and spends. Nothing in between can go stale or be skipped.

### Plans in Clerk

Sent once to the development app, after a dry run:

| Plan | Who pays | Price | Features | Shown as |
|---|---|---|---|---|
| `pro` | a person | $19 a month | `four_variations`, `full_history` | Pro |
| `team` | a team | $49 a month | `four_variations`, `full_history` | Team |
| `free_user` | a person | $0 | none | Free, "10 generations a month." |
| `free_org` | a team | $0 | none | No plan, "Invite people now. Making ads needs the Team plan." |

`npm run check:plans` reads Clerk's plans and compares price, payer, features, "monthly only" and "no trial" with `lib/plans.ts`. It is free and changes nothing.

### What the open space may do

```ts
// lib/entitlements.ts, no imports from the server, so the browser can use it too
export type Allowed = {
  /** Null for a team without a plan. */
  plan: PlanKey | null;
  /** A month, shared by everyone in the space. */
  generations: number;
  variations: number;
  /** How far back chats are shown, or null for all of them. */
  historyDays: number | null;
};

export function allowedFor(session: { orgId?: string | null; has: Has }): Allowed;
```

| Open | The session says | `plan` | Generations | Variations | History |
|---|---|---|---|---|---|
| personal | no `user:pro` | `free` | 10 | 2 | 30 days |
| personal | `user:pro` | `pro` | 200 | 4 | all |
| a team | no `org:team` | `null` | 0 | 2 | 30 days |
| a team | `org:team` | `team` | 600 | 4 | all |

`Caller` in `lib/auth.ts` gets `allowed: Allowed`, worked out in `toCaller` from the same `auth()` answer as `workspaceId`. Every page, action and route already starts with `requireCaller()` or `requireApiCaller()`, so the plan is checked on every request, and a limit can't belong to another space than the one it is used on. `UNTIL_BILLING` is deleted.

In `lib/plans.ts`, `fullHistory: boolean` becomes `historyDays: number | null`, and `hdDownload` stays as a promise the card marks "coming soon".

### Data

The migration is `pools`.

| Table | Change |
|---|---|
| `Usage` | `userId` is renamed to `workspaceId`. The key is (`workspaceId`, `month`). The link to `User` goes away, because a team isn't a user |
| `Generation` | the index `generation_month` is on (`workspaceId`, `chargedMonth`) instead of (`userId`, `chargedMonth`) |

Every `Usage` row today is personal, and a personal `workspaceId` is the user's id, so the rename keeps every row right without a fill step. `Generation.userId` still says who asked. `Generation.workspaceId` now says who paid.

### Charging

In `charge(tx, caller, cost)`, inside the transaction that saves the work:

1. No plan, so a limit of 0: refuse with `no plan`.
2. Upsert the month's `Usage` row with `used: 0`. It is one `INSERT … ON CONFLICT DO UPDATE`, so two people can't both create it, and it locks the row until the transaction ends.
3. Add the cost `where used <= limit - cost`. 0 rows means too few are left, and the whole save is undone.

Repeats are caught by the unique `requestId` and `idempotencyKey`, as today. They fail after the charge, and the charge is undone with them.

Locks are always taken in the same order, so two saves can't wait for each other: the person, the chat, the attempts, and the space's `Usage` last.

### Flows

**Send, edit, try again or 16:9:**

1. `requireCaller()` reads the space and its plan from the session, and zod checks the input. A team without a plan stops here, before the photo is looked up.
2. Ask Cloudinary for the photo, if there is a new one [network call].
3. [transaction] Lock the person → lock the chat → save the message → charge the space → add the attempts.
4. `after()` starts the jobs [network call]. A failure sets `failed` and gives the cost back to the space and month that paid [transaction].

**Buy:**

1. The server draws the button for the open space. It looks up the plan id by name in Clerk [network call, 3 s, kept for an hour] and compares the price with `lib/plans.ts`. If Clerk is down or the prices differ, the button says "Not available right now", so nobody pays a price the page doesn't show.
2. Pressing it opens Clerk's checkout. Cards and prices never touch our server.
3. After paying, the browser asks Clerk for a new session token, and the page is drawn again with the new plan.

**The plan changes while a page is open.** A teammate's page learns about an upgrade by itself: Clerk renews the tab's token every minute, and `SameWorkspace` already redraws a page that was drawn for another space. It now also redraws one that was drawn for another plan. That covers upgrades, cancelled plans that end, and a purchase in another tab.

**History.** `chatsOf(caller)` is the one filter that reads of chats start from. It adds `lastMessageAt >= now - 30 days` when `historyDays` is set. The writes that lock a chat (send, edit, try again, 16:9) use the same rule, so a hidden chat can't be continued by its link. Jobs and deleting don't use it, so an ad always finishes and old chats can always be deleted. The sidebar counts what is hidden.

### Invariants

- 1, ownership: **changed wording**, credits are filtered by `workspaceId`.
- 2, credits move only in a transaction: kept, with the upsert added before the conditional increment.
- 3, repeats: unchanged. The keys stay per person, because a repeat comes from one browser.
- 4, status: **changed wording**, the refund goes to the space that paid. The compare and set is the same, so it happens once.
- 5, no transaction across a network call: Clerk is never asked inside one.
- 9, validation: zod checks Clerk's plan list.
- 10, time limits: 3 s for the plan list.

### Failure modes

- **Two people send the first ads of the month at once:** the upsert makes one row, and the second waits for the first.
- **5 requests at once with 3 left:** three pass and two are refused. The limit is in the `where` of the statement that spends.
- **A double click, or the same request 5 times:** one is saved, and the others find it.
- **The server dies after charging:** the attempts are saved, so they are finished or refunded when someone opens the chat, as today.
- **An ad fails after midnight on the 1st, or after the plan ended:** the refund goes to `chargedMonth` of the space that paid, whatever its plan is now.
- **A plan ends with more used than the new limit:** nothing is taken back, 0 are left, and the next month starts fresh.
- **The browser closes right after paying:** the next token has the plan.
- **The token is up to 60 s old:** someone whose plan just ended can keep spending for that long, inside the old limit. Someone who just paid isn't affected, because the browser asks for a new token.
- **Clerk is down:** nobody can buy. Everyone with a valid session keeps working with the plan in it.
- **Someone is removed from a team:** as today, up to 60 s, and then the team is not found.
- **Someone calls an action by hand:** it reads the session like every other request. The plan, the space and the price are never taken from the browser.

### Trade-offs

- **`has()` from the session, over asking Clerk on every request.** The session is signed, checked on our server, and can't be changed by the browser. Asking Clerk would be fresh to the second, but adds a call to every page and every send, uses an experimental API, and stops everyone when Clerk is down. The price is 60 seconds at the end of a plan.
- **No webhook and no plan in our database.** A copy can arrive late, twice or not at all, and then we would have two answers to "is this paid?". The price: we can't email people about failed payments ourselves. Clerk does that.
- **A pool row per space, over counting attempts.** Counting needs no `Usage` row, but two requests can count the same number at the same moment. A row gives the database one thing to lock.
- **Calendar months, over the payment's own month.** One row per month, nothing to reset, and no question to Clerk. The price is under Risks.

### What the user sees

**Header, in the studio and on pricing.** The sage pill keeps its place and its zap, and becomes a link to `/pricing`:

| Open | 1280 px and wider | Smaller |
|---|---|---|
| personal | `PRO · 187 GENERATIONS LEFT` | `PRO · 187 LEFT` |
| a team | `TEAM · 412 GENERATIONS LEFT` | `TEAM · 412 LEFT` |
| a team without a plan | `NO PLAN` | `NO PLAN` |

The plan's name is ink, and the rest is as today. A screen reader always hears the long form.

**Pricing, the button of each card.** One line in `text-small` and `muted` under every button says what it is for, so the buttons still line up.

| Who | Free | Pro | Team |
|---|---|---|---|
| Signed out | Get started | Get Pro, to sign up and back | Get Team, the same |
| Personal on Free | Open studio, "Your plan" | **Upgrade to Pro**, opens checkout | Choose a team |
| Personal on Pro | Open studio | Manage plan, "Your plan" | Choose a team |
| Admin, team without a plan | Open studio | Switch to personal | **Upgrade team**, opens checkout, "For Lumière Studio" |
| Admin, paid team | Open studio | Switch to personal | Manage plan, "Your team’s plan" |
| Member | Open studio | Switch to personal | Disabled: "Ask an admin" or "Your team’s plan" |

"Choose a team" opens a small box with the teams you are an admin of, and "Create a team". Picking one opens it in the session, and the card is drawn again for that team. With no teams, the button is "Create a team". Everyone lands on `/studio` after paying.

**Studio, a team without a plan.** The new chat form and the message box are replaced by one notice:

> **This team needs a plan**
> You can invite people now. Making ads needs the Team plan, with 600 generations a month for everyone.

Admins get "Upgrade team", which opens the checkout right there. Members read "Ask an admin of Lumière Studio to upgrade." Edit, Try again and the 16:9 button are left out of the preview. Headline, crops and download stay.

**Studio, nothing left.** The same notice, with "You’ve used all 10 generations this month. You get new ones on 1 February." Personal on Free also gets "Upgrade to Pro".

**Too few left for this send:** "This needs 2 generations and 1 is left this month."

**Hidden chats.** Under the list, `text-small` and `muted`: "3 older chats are hidden. Upgrade to see them.", with a link to `/pricing`. The not found page adds "or it’s older than your plan shows".

**Cards.** "30 days of chat history" on Free, and "HD downloads, coming soon" on Pro.

No new tokens. Clerk's checkout takes its colors from `lib/clerk/look.ts`.

## Cost

No action costs more or less than today: 1 generation per ad, edit, retry and 16:9, and 0 for everything else.

This plan's tests use at most 2 Cloudinary image credits, for one real edit in a paid team and one spare. Everything else runs against the database or uses requests that Cloudinary refuses for free (`MG_00706`).

## Steps

On a new branch, `billing`, made from `pricing`, because that one isn't merged yet. Not pushed. The nine `public/samples/samples (n).png` files are the user's and are never staged.

- [x] 1. Commit this plan. (check: only `prompts/` changed)
- [x] 2. Dry run the Clerk change, read it, and send it. Then try the risky part on a bare page before anything depends on it: buy Pro with the test card, buy Team as an admin, and open both Billing windows from the account menu. (check: the session holds `u:pro` and `o:team` without signing in again. If not, stop and ask)
- [x] 3. Write `lib/entitlements.ts`, `allowed` on `Caller`, `lib/clerk/plans.ts` and `check:plans`. (check: types pass, and `check:plans` fails when a price is changed by hand)
- [x] 4. Change the contract and plan the migration `pools` with `--rename Usage.userId:Usage.workspaceId`. Read its SQL. (check: on a throwaway PostgreSQL 16 server with rows made by the old code, every row keeps its month and number, and `db verify` is clean)
- [x] 5. Move the charge and the refund to the space, and add `no plan` and the history rule. Extend `check:credits` and `check:teams`. (check: every line passes on the throwaway server, and the new race line fails with the old "find, then create")
- [x] 6. Build the pricing buttons and the line under them. (check: every row of the table above, at 1440 and 390 px)
- [x] 7. Build the header pill, the notice, the hidden chats line and the new words, and add the states to `/design-system`. (check: screenshots at 1440 and 390 px, and no "credit" is left in the interface)
- [x] 8. Back up the hosted database, restore the backup to an empty one and try the migration there. Then migrate the real one. (check: the same rows and numbers, and `migration status` is clean)
- [x] 9. Run the whole Verification section, delete the test users and teams, update `docs/data-model.md`, and close out.

## Files

- Create: `lib/entitlements.ts`, `lib/clerk/plans.ts`, `app/_parts/plan-actions.tsx` (checkout and manage, the only file that uses `@clerk/nextjs/experimental`), `app/pricing/_parts/plan-buttons.tsx`, `app/studio/_parts/plan-notice.tsx`, `scripts/check-plans.ts`, `migrations/app/<time>_pools/`
- Change: `prisma/contract.prisma` (and its two generated files), `prisma/seed.ts`, `lib/{auth,plans}.ts`, `lib/data/{ledger,chats,generations,types}.ts`, `lib/clerk/words.ts`, `app/studio/{actions.ts,layout.tsx,page.tsx,not-found.tsx}`, `app/studio/[chatId]/page.tsx`, `app/studio/_parts/{same-workspace,chat-sidebar,chat-workspace,composer,new-chat,preview}.tsx`, `app/pricing/page.tsx`, `app/pricing/_parts/plan-card.tsx`, `components/ui/header.tsx`, `app/design-system/_parts/*`, `scripts/{check-kit,check-credits,check-teams}.ts`, `package.json` (one script), `docs/data-model.md`, `prompts/README.md`

No new packages.

## Acceptance criteria

- WHEN a person presses Upgrade to Pro with personal open THE APP SHALL open Clerk's checkout for $19 a month, and after paying show Pro and 200 minus what is used.
- WHEN an admin presses Upgrade team THE APP SHALL open Clerk's checkout for $49 a month for that team, and a member SHALL have no way to buy.
- WHEN a team has no plan THE APP SHALL let its admins invite people, and refuse every paid action, also when it is called directly.
- WHEN someone with Pro opens a team without a plan THE APP SHALL give that team nothing from their Pro plan.
- WHEN anyone in a space makes an ad, edit, retry or 16:9 THE APP SHALL take it from that space's generations and from nowhere else.
- WHEN a job fails THE APP SHALL give its generation back once, to the space and month that paid.
- WHEN the same request arrives 5 times at once THE APP SHALL save and charge it once.
- WHEN 5 different requests arrive at once with 3 generations left THE APP SHALL accept exactly 3.
- WHEN a plan starts or ends THE APP SHALL use the new limits within 60 seconds, without signing in again.
- WHEN Free or a team without a plan is open THE APP SHALL hide chats older than 30 days everywhere, count them, and show them again after an upgrade.
- WHEN the studio is open THE APP SHALL show the plan and the generations left of the open space.
- WHEN a price in Clerk differs from `lib/plans.ts` THE APP SHALL not open the checkout.

## Verification

- `npm run lint`, `npm run typecheck` and `npm run build` pass, one at a time. `check:uploads` still passes.
- **Proof of the principle:** `npm run check:credits` and `npm run check:teams`, on the throwaway server, with these new lines:
  - 5 teammates send at once in a month without a row: 5 sets, one row, and the right total.
  - 5 edits at once with 3 left: 3 pass, 2 are refused, and `used` equals the limit.
  - The same edit 5 times at once: one version and one charge.
  - A failed ad in a team goes back to the pool once, also when it was charged last month and when the team has no plan any more.
  - Ada has Pro and is in a team: spending in one never changes the other.
  - A team without a plan is refused by every paid function, and nothing is saved.
  - For every space and month, `used` equals the cost of the attempts that didn't fail.
  - A chat of 31 days is missing from every read and every paid function on Free, and is back on Pro. It can still be deleted, and its ad still finishes.
  - `allowedFor` with Clerk's real parser, for `u:free_user`, `u:pro`, `o:free_org`, `o:team`, an empty and a broken claim, and `u:pro` while a team is open.
- **In the real app**, as a production build on the throwaway database, with three Clerk test users:
  - Ada buys Pro with the test card, and the header says Pro and 200 without a reload. A declined test card changes nothing.
  - Ada creates a team, which says "No plan". She invites Max, who joins. Neither can generate, and both see the right notice.
  - Ada buys Team. Max's open page changes within 60 seconds. Max edits an ad [real, 1 credit], and both see 599.
  - One captured request is sent 5 times at once, and then 5 different ones with 3 left. Their pictures are missing in Cloudinary, so they fail for free and come back.
  - The team's plan is ended at once through Clerk's server API. Within 60 seconds the studio says "No plan", and the same captured request is refused.
- **Called by hand:** every paid action, as a member of a team without a plan, and signed out.
- **Prices:** with Pro at $29 in `lib/plans.ts`, `check:plans` fails and the button says "Not available right now". Then it is changed back.
- **Hosted database:** rows and numbers before and after, and the credit check adds up.
- Screenshots at 1440 and 390 px of each button state, the three notices, the pill, the hidden chats line and Clerk's checkout.

The Playwright MCP isn't connected in this session, so the browser checks use the `playwright` package in a folder outside the project, with the Chrome or Edge that is installed.

## Risks and open questions

- **One paid month can touch two calendar months.** Someone who pays on 20 January gets 200 for January and 200 more on 1 February, so up to 400 for $19. That is the agreed rule in AGENTS.md. Counting from the payment date would fix it, and needs a question to Clerk on each charge.
- **Your own account changes.** It goes from 200 to 10 generations a month and 2 variations, and its five sample chats from October are hidden. Upgrading it with the test card 4242 4242 4242 4242 brings both back.
- **A failed renewal.** Clerk's docs don't say how long a plan stays active when a renewal payment fails, and the test gateway can't move time. Whatever Clerk decides is in the session, so we follow it.
- **Before real customers.** Clerk Billing takes only US dollars, adds no tax or VAT, can't do cards that ask for 3D Secure (common in the EU and UK), and doesn't work in Brazil, India, Malaysia, Mexico, Singapore and Thailand. It is also still a beta.
- **The checkout window comes from Clerk's servers** and follows its newest version 6, while our package stays pinned. Its look can change without a change here.
- **The pool is one row, so a team's sends wait for each other** for about a second on the hosted database. That is fine for 5 people.

## Result

Built on the branch `billing`, in small commits and not pushed. Spent: 1 Cloudinary image credit of the 2 allowed, and no real money.

**The database checks**, on a throwaway PostgreSQL 16 server:

- `check:credits` passes 38 of 38 and `check:teams` 21 of 21, also on a migrated copy of the real data.
- They can fail. With the old "find, then create", three team lines fail. With the charge before the attempts, the repeat line and the deadlock line fail.
- `check:plans` passes, and with Pro at $29 in the code it says "it costs $19 and not $29".

**The real app**, as a production build with Clerk's test card and four test people:

- **Buying.** Pro showed in the header 4.2 s after paying, without a reload or a new sign in. A declined card changed nothing. Team showed after 9 s for the admin who paid, and after 40 s on a teammate's open page.
- **A team without a plan** could invite someone, who joined. Neither could make an ad, and one of them had Pro.
- **One pool.** A member's real edit took the team from 600 to 599 on both screens.
- **5 requests at once.** The same one 5 times: one saved, one charge. Five different ones with 3 left: three saved, two refused, and exactly 600 used. All of them failed on purpose and came back.
- **The plan ended** on Clerk's side: the open page said "No plan" after 42 s. Every paid action called by hand was refused and saved nothing, for a member and signed out.
- **Free.** Two variations, older chats hidden, and a hidden chat's link gives the not found page and a 404. With nothing left, the notice names the day new ones come.
- **A visitor** who pressed Get Pro signed up and landed back on pricing, with Upgrade to Pro ready.
- **Price $29 in the code:** the button says "Not available right now".

**The hosted database** was backed up, and the backup was restored and migrated as practice. After the real migration every row and number is the same, and all four migrations are applied.

**Different from the plan:**

- The attempts are added before the charge, not after. The lock order in this plan already said so, and the flow contradicted it.
- `lib/clerk/plans.ts` asks Clerk's API with `fetch`, because `@clerk/nextjs/server` can't be loaded in `check:plans`.
- `use-tab.ts` and `same-workspace.tsx` moved to `app/_parts/`, because the pricing page needs them too.
- On phones the signed in header shows the mark without the word AdMaker, or the longer pill broke it into three rows.
- Steps 6 and 7 are one commit, because they share files.

**Not checked:** the pricing buttons for teams were looked at only at 1440 px, and a renewal that fails can't be tried with the test gateway.

One prompt that would have done it: "Build plan 11: Clerk Billing with Pro for a person and Team for a team, the open space pays from one `Usage` row per month, `has()` with its kind in one file, and prove 5 requests at once on a throwaway database."

## What we learned

- **Look, then create, is two steps.** Two teammates can both look and find nothing. Adding the row with 0 and locking it in one statement leaves no gap, and then one more statement checks the limit and spends.
- **Two saves that lock the same things in a different order wait for each other forever.** Always take them in one order, with the busiest one last. The shared month is the busiest here.
- **A check that never failed proves nothing.** The first deadlock line passed with the broken order too. It counted only after the old code made it fail.
- **The plan belongs in the session.** One signed answer says who you are, which space is open and what it paid for, so these can't disagree. The price is up to a minute of delay when a plan ends.
- **A limit in the browser is a courtesy.** Hiding a button helps people, and only the server's refusal protects the credits. So every action was also called by hand.
- **Preloading runs your page early, and then stops it on purpose.** A `catch` around everything reported that as an error 76 times. `unstable_rethrow` lets it pass.

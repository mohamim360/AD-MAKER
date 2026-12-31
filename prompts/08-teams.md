# 08 · Teams

Status: done

<!-- review → approved → done, or dropped. Only the user approves. -->

**Request:** Add teams with Claude organization using the Claude skills. From the account menu, a user can create a team, invite people, accept invitations, and switch between personal and their teams. Everything they make belongs to whichever one is open in their session, teammates see and continue team's chat with each prompt showing who sent it, and chats from anywhere else are not found. Keep everyone's existing chat as their personal ones.

("Claude organization" and "Claude skills" are read as "Clerk Organizations" and "Clerk skills".)

## Goal

A signed in user opens the account menu, creates a team, invites people, accepts invitations, and switches between their personal space and their teams. The studio shows only the chats of the one that is open, and everything made there belongs to it. Teammates see the same chats, continue them, and read who sent each prompt. A chat from anywhere else is "not found". Every chat that exists today stays in its owner's personal space.

## Out of scope

- Billing, team plans and a shared credit pool. See "Credits" under Trade-offs.
- Moving a chat between spaces, and sharing one chat with one person.
- Private chats inside a team. Every member sees every team chat.
- Deleting a team or an account with everything in it. Clerk's setting that lets admins delete a team is off, and stays off until the cleanup job exists.
- Showing who is typing or who is online, and a sidebar that updates by itself.
- Roles besides Clerk's Admin and Member.

## Decisions

Answered in the question panel:

- Decision: **the sender pays.** An ad made in a team uses the monthly credits of the person who asked for it. The user left open to change this later, so every attempt saves both who asked and which space it was for, and a team pool can then be added without guessing.
- Decision: **one combined menu**, Clerk's `<Switcher />` from `@clerk/nextjs/preview`. It is the only Clerk part that does everything in the request in one menu. It is a preview, and Clerk may change it in minor versions, so `@clerk/nextjs` stays pinned to 7.15.3 and the menu stays in one file.
- Decision: **a team chat can be deleted by the person who started it and by team admins.** Others don't see the option, and the server refuses them.
- Decision: **a teammate's prompt shows up within about 5 seconds** in a chat that is on screen.

Needs approval with this plan:

- Decision: **invariant 1 changes.** Today every read and write filters by the caller's `userId`. It becomes the caller's `workspaceId`, which is the open team's id, or the user's own id when no team is open. Both still come only from the verified session.
- Decision: **a migration on the hosted database, which holds real chats.** It is backed up first, to a file outside the project.
- Decision: **two Clerk settings in the development app**, `paths.sign_in` to `/sign-in` and `paths.sign_up` to `/sign-up`. Without them, an invitation email opens Clerk's hosted pages and not ours. Previewed first, and nothing else changes.
- Decision: **three test users and two test teams** in the Clerk development app, with `+clerk_test` addresses, deleted at the end.

Defaults picked:

- Decision: the app says "team" everywhere, and Clerk's "organization" is replaced through its text settings.
- Decision: no `Team` table. A team is only an id from Clerk, and its name, logo and members are never copied, as with users.
- Decision: names and photos of senders are read from Clerk on each load, for the people in that chat only. If Clerk doesn't answer in 3 seconds, the chat still opens and those prompts say "Teammate". Someone whose account is gone is "Former teammate".
- Decision: someone without a name shows as the part of their email before the @.
- Decision: personal chats look exactly as today. In a team, every prompt has the sender's photo and name, and your own say "You".
- Decision: switching always opens `/studio`, because the open chat belongs to the space you left.
- Decision: the open version of a team chat (`Chat.selectedAssetId`) is shared. The next person to load the chat sees what was picked last. Someone who already has it on screen is never moved.
- Decision: a photo keeps its address, `users/<uploader's id>/uploads/<photo id>`, in teams too. No file moves, and the server still builds the address from the caller's own id.
- Decision: the header keeps showing your own credits.
- Decision: teams keep Clerk's current limit of 5 members. It can go to 20 for free, and needs a paid add on above that.

## Context

- Skills: `clerk-orgs`, `clerk-nextjs-patterns`, `prisma-8`.
- Docs under https://clerk.com/docs/: `guides/organizations/overview`, `/configure`, `/add-members/invitations`, `guides/sessions/session-tokens`, `nextjs/reference/components/organization/organization-switcher`. In the Prisma skill: `references/migrations.md`.
- Repo: `docs/data-model.md`, `prisma/contract.prisma`, `lib/**`, `app/studio/**`, `app/api/**`, `components/ui/chat-bubble.tsx`, `scripts/check-credits.ts`, plans 03, 04 and 07, and `prompt-assets/admuse-studio.png`. No design shows teams.

Facts:

| Fact | From |
|---|---|
| Organizations are on, nobody is forced to pick one, there are 0 teams and 2 users, at most 5 members, slugs are off, and admins can't delete a team | the Clerk app, 1 January 2027 |
| **Each browser tab keeps its own open team, but the session cookie is shared and always holds the focused tab's team.** A request from a background tab can carry the wrong team, so it must send `getToken()` in the `Authorization` header | Clerk's overview page |
| Clerk's server code uses a token in the header before the cookie | `@clerk/backend` 3.41.0 |
| While a team is open, the session holds the team's plan and not the user's | Clerk's session token page |
| An invitation email opens the sign in page from Clerk's `paths` setting, and a signed in person goes to `/` | Clerk's invitations page |
| Switching with the menu calls `setActive`, and Clerk's provider then refreshes the page's data | `@clerk/mosaic` 0.24.0, `@clerk/nextjs` 7.15.3 |
| `<Switcher />` takes no `appearance`. Its colors are CSS variables (`--cl-color-*`, `--cl-radius-*`), and its stylesheet can go in a CSS layer | `@clerk/mosaic` 0.24.0 |
| A migration can fill a new column from another column of the same row, and one `db migrate` is one transaction | the Prisma skill |
| `init` is the only migration, and the hosted database is up to date | `migration status` |
| Free for up to 50 teams with 2 or more people in development, and 100 in production | Clerk's overview page |

## Design

- **Principle:** one owner key on every row, taken from the session and checked by the database. "Whose is it" and "who did it" are two questions, so they get two columns: `workspaceId` is the owner, and `userId` is the person.

### Data

The migration is `teams`. `Chat`, `Message`, `Asset` and `Generation` get `workspaceId text not null`, filled from `userId`. That is what keeps every existing chat personal. `User` and `Usage` don't change.

| Table | `userId` now means | Changes |
|---|---|---|
| `Chat` | who started it | unique (`id`, `workspaceId`) replaces (`id`, `userId`). `chat_sidebar` is on `workspaceId`, `lastMessageAt` |
| `Message` | who sent it | the link to `Chat` uses (`chatId`, `workspaceId`) |
| `Asset` | who uploaded it or asked for it | the same |
| `Generation` | who asked for it and pays | the same. `generation_month` stays on `userId` |

Every one of the four also gets this check:

```sql
"workspaceId" = "userId" OR starts_with("workspaceId", 'org_')
```

So the database itself refuses a row that puts one person's work in another person's personal space. The pair (`chatId`, `workspaceId`) refuses a message, picture or attempt whose space differs from its chat's.

`requestId` and `idempotencyKey` stay unique per person, because a repeat comes from one browser.

### Who is asking

```ts
// lib/auth.ts
/** Who is asking, and whose work is open. Both come from the session, never from the browser. */
export type Caller = { userId: string; workspaceId: string; isAdmin: boolean };

export async function requireCaller(): Promise<Caller>;     // pages, layouts and actions
export async function requireApiCaller(): Promise<Caller>;  // route handlers, answers 404
```

`workspaceId` is `orgId ?? userId`, and `isAdmin` is `orgRole === "org:admin"`. Both functions build on today's checks. `requireUserId()` stays for `signUpload` and pages without data.

Every function in `lib/data/` takes `caller` where it took `userId`, and filters by `workspaceId`. Jobs run without a session, so they get the `workspaceId` that the save used.

### Flows

**Send in a team:**

1. `requireCaller()`, then zod, then `confirmPhoto` with the caller's own id [network call].
2. [transaction] Lock the sender's `User` row → lock the chat by id and `workspaceId` → save the photo and message with both ids → charge the sender → add the attempts.
3. `after()` starts the jobs. A refund goes to the attempt's `userId`, so always to the person who paid.

**Start a chat:** the page also sends the `workspaceId` it was drawn for. The server only compares it with the session. If they differ, it saves nothing and answers "You switched teams in another tab. Reload this page." Everything else names a chat, and a chat from another space is simply not found.

**Read a team chat:** load the chat and its messages by `workspaceId`, then ask Clerk for the senders' names and photos in one call [network call, 3 s limit].

**See a teammate's prompt:** while a team chat is visible, the browser asks `GET /api/chats/<id>?seen=<n>` every 5 s, with this tab's token in the header. `n` is the number of attempts the page knows, and every send or retry adds at least one. The same number answers 204 with one small query. A different one answers all messages, and the page swaps them in. It is a count and not a time, because two sends at once can be saved in a different order than they started.

**Delete a team chat:** the update names the chat, the space, and either the starter or an admin. It refunds each waiting ad to the person who paid for it, in a fixed order of person and month, so two deletes can't wait for each other.

**Switch:** the menu changes the session, and Clerk refreshes the page's data and opens `/studio`. The sidebar and the new chat page are drawn again for the new space.

**Two tabs with different teams:** background requests carry the tab's own token, so a tab never asks for another tab's team. A page refresh uses the cookie, so it waits until the tab has the focus. If the server still drew another space than the tab has open, the page refreshes once more.

### Invariants

- 1, ownership: **changed**, see Decisions. Not yours and not found still look the same.
- 2 and 3, credits and repeats: the same code. The payer is always the caller. A repeat is looked up by person and space, so it can't reveal a chat from another space.
- 4, status: unchanged. Every move still names the expected status.
- 5, no transaction across a network call: Clerk is only asked for names after the reads.
- 6, pixels, and 8, fixed addresses: unchanged.
- 9, validation: zod checks `seen`, the chat id, the space sent by the page, and what Clerk answers.
- 10, time limits: 3 s for Clerk, 10 s for the browser's requests.

### Failure modes

- **Clerk doesn't answer for names:** the chat opens, and those prompts say "Teammate".
- **Someone is removed from a team:** their token lasts up to 60 seconds. After that the team's chats are not found, and an open chat stops asking and says "This chat isn't available any more."
- **An admin loses the role:** they can delete for up to 60 more seconds.
- **Someone leaves while their ad is being made:** the job has its ids, so it finishes in the team, or refunds them.
- **Two teammates send at once:** the chat's lock puts them one after the other, and both are kept.
- **Two teammates press Try again on one ad:** the "one attempt per place" rule lets one through, and only that person pays.
- **The server dies halfway:** as today. Any teammate with the chat open finishes the work, not only the sender.
- **The migration fails:** it is one transaction, so nothing changes.
- **The new code meets the old database, or the other way round:** both fail loudly. There is no deployed app, so the migration and the code go in together on this computer.

### Trade-offs

- **One `workspaceId`, over an optional `teamId` next to `userId`.** With an optional column, every query needs two shapes, and forgetting "and no team" would show someone their team prompts after they left. One column that is never empty has one shape, and the database can check it.
- **Credits: the sender pays, over a team pool.** No schema change to `Usage`, and making more teams never makes more credits. The price: someone without credits can't continue a team chat. **Decide again in the billing plan**, because while a team is open Clerk tells the server only the team's plan. Reading the sender's own plan there takes an extra call to Clerk, where a team pool would need none. A switch then means a `Usage` row per space, which can be worked out from the attempts.
- **Asking every 5 seconds, over a live connection.** A live connection needs a new service. The question is one small query, and only while a team chat is on screen.
- **Clerk's preview menu, over two stable ones.** If it can't take our look or doesn't work in the phone drawer, step 2 stops and asks.

### What the user sees

- **Bottom of the sidebar:** the open team's logo and name with your name below, or just you when no team is open. The menu lists the teams, invitations with Join, Create team, Invite, Settings and Sign out. On phones it is in the chats drawer, as today.
- **New chat in a team:** one line under the intro, "Everyone in Lumière Studio will see this chat."
- **Prompts in a team chat:** the sender's photo (42 px, or initials on mint) replaces the person icon, with the name above the text in `text-small` Kode Mono, `muted`. The studio's answers don't change.
- **A teammate's new prompt:** the chat scrolls only if you were at the end. Otherwise a small mint pill, "New message", appears above the box. The open ad and your typed words stay.
- **Chat options in the sidebar:** the three dots are left out where you can't delete.
- **Not found:** "It was deleted, the link is wrong, or it belongs to another team. Switch teams in the account menu." It is the same text in every case, so it reveals nothing.
- No new tokens.

## Cost

No new costs per ad. Teams, polling and names use 0 credits.

This plan's tests use at most 2 Cloudinary image credits, for one edit by a teammate and one spare. Everything else runs against the database or uses requests that Cloudinary refuses for free.

## Steps

On a new branch, `teams`, made from `main`, and not pushed. The nine `public/samples/samples (n).png` files are the user's and are never staged.

- [x] 1. Commit this plan. (check: only `prompts/` changed)
- [x] 2. Try `<Switcher />` in the account menu before anything depends on it: our colors, the sidebar, and the phone drawer. (check: create, invite, join, switch and sign out work at 1440 and 390 px. If not, stop and ask)
- [x] 3. Change the contract and plan the migration `teams`. Write its fill step, and read its SQL. (check: on a throwaway PostgreSQL 16 server with rows made by the old code, every row keeps all its values and gets its owner's id, and `db verify` is clean)
- [x] 4. Write `requireCaller()` and move `lib/data/`, `lib/jobs/`, the actions, the route and the seed to it. (check: types pass, and `check:credits` still passes)
- [x] 5. Add the delete rule, refunds per payer, and the space check on a new chat. Write `scripts/check-teams.ts`. (check: every line passes on the throwaway server)
- [x] 6. Show senders: `lib/clerk/people.ts`, the bubble and the new chat line. Add the states to `/design-system`. (check: screenshots at 1440 and 390 px)
- [x] 7. Add the chat route, the 5 second question, the token on background requests and the two tab rule. (check: two browsers in one chat, and two tabs in two teams)
- [x] 8. Set the two Clerk paths, after a preview. (check: an invitation link opens our sign up page and joins the team)
- [x] 9. Back up the hosted database, count its rows, migrate it, and count again. (check: the same counts, every `workspaceId` equals its `userId`, and `migration status` is clean)
- [x] 10. Run the whole Verification section, delete the test users and teams, update `docs/data-model.md`, and close out.

## Files

- Create: `migrations/app/<time>_teams/`, `lib/clerk/people.ts`, `app/api/chats/[chatId]/route.ts`, `app/studio/_parts/same-workspace.tsx`, `scripts/check-teams.ts`
- Change: `prisma/contract.prisma` (and its two generated files), `prisma/seed.ts`, `lib/auth.ts`, `lib/data/{chats,generations,ledger,types}.ts`, `lib/jobs/ads.ts`, `lib/studio/schemas.ts`, `lib/clerk/{look,words}.ts`, `app/studio/{actions.ts,layout.tsx,page.tsx,not-found.tsx}`, `app/studio/[chatId]/page.tsx`, `app/studio/_parts/{account-menu,chat-sidebar,chat-menu,chat-workspace,conversation,new-chat,use-live-messages}.tsx` and `.ts`, `app/api/messages/[messageId]/route.ts`, `components/ui/{avatar,chat-bubble}.tsx`, `app/design-system/_parts/studio-states.tsx`, `app/globals.css`, `next.config.ts` (pictures from `img.clerk.com`), `scripts/check-credits.ts`, `package.json` (one script), `docs/data-model.md`, `prompts/README.md`

No new packages. `@clerk/mosaic` already comes with `@clerk/nextjs`.

## Acceptance criteria

- WHEN a user opens the account menu THE APP SHALL let them create a team, invite people, join a team that invited them, and switch between personal and their teams, on desktop and phone.
- WHEN a user starts a chat THE APP SHALL save it, with its photos, messages and ads, in the space that is open in their session.
- WHEN a team is open THE APP SHALL list only that team's chats, and WHEN none is open only the user's personal ones.
- WHEN a teammate opens a team chat THE APP SHALL let them send, edit, try again and pick versions, and show each prompt's sender.
- WHEN a user opens, polls or changes a chat from any other space THE APP SHALL answer as if it didn't exist, even if they are a member there or started it.
- WHEN an ad fails or its chat is deleted THE APP SHALL give the credit back to the person who paid.
- WHEN a member who didn't start a team chat and isn't an admin tries to delete it THE APP SHALL refuse and change nothing.
- WHEN a teammate sends a prompt THE APP SHALL show it within 6 seconds in a visible chat, without moving the open ad or the typed words.
- WHEN two tabs have different teams open THE APP SHALL never show or save one team's work in the other.
- WHEN the migration has run THE APP SHALL show every user the same chats as before, as personal ones.

## Verification

- `npm run lint`, `npm run typecheck` and `npm run build` pass, one at a time. `npm run check:uploads` and `npm run check:credits` still pass.
- **Proof of the principle:** `npm run check:teams`, on the throwaway server. Ada (admin) and Max (member) are in one team, and Eve is outside.
  - Every function in `lib/data/` that takes an id is called for one team chat by Max in the team, and must work. It is then called by Max with personal open, by Ada with another team open, and by Eve, and must act as if the chat is missing.
  - Rows written straight into the database with a wrong space are refused by the constraints.
- **Races:** two teammates send at once, both retry one ad, and two chats with each other's waiting ads are deleted at once. For every person and month, `used` equals the cost of their attempts that didn't fail.
- **Migration:** row counts and a checksum of all old columns, before and after, on the throwaway server and then on the hosted database.
- **In the real app**, on the throwaway database with three Clerk test users: Ada creates a team and invites Max, Max joins from the menu, and a third person joins from the invitation link. Ada starts a chat, Max edits its ad [real, 1 credit], and Ada sees it within 6 seconds with Max's name. Max's credits go down and Ada's don't.
- **Two tabs:** one on personal and one on the team, with an ad being made in the one in the background. It finishes there, and neither tab shows the other's chats.
- **With the proxy's redirect off:** signed out, every page, action and both routes refuse.
- Max is removed from the team, and within 60 seconds the chat is not found.
- Screenshots at 1440 and 390 px: the menu in personal, in a team and with an invitation, a team chat with three senders, the "New message" pill, and not found.

## Risks and open questions

- `<Switcher />` is a preview. Its menu, texts or CSS variables may change with any Clerk update, so check the account menu after each one.
- The build may show that Prisma plans the constraint changes differently than expected. The migration is read before it runs, and dropping a column is never accepted.
- Clerk limits invitation emails per sender. Test addresses get no email, so the email itself is for the user to check once.
- Every member sees every team chat. If someone wants a private draft, they make it in their personal space, and it can't be moved yet.
- Team files stay in the uploader's folder. Whoever builds account deletion must delete by rows and never by folder, or a team would lose photos. `docs/data-model.md` will say so.

## Result

Built on the branch `teams`, not pushed. One migration, no new package, and no test rows in the hosted database.

- **The hosted database:** 1 user, 5 chats, 6 messages, 8 pictures and 11 attempts. Counts and checksums of every old column are the same before and after, 0 rows have a wrong owner, and `migration status` is up to date. It took 62 s. The same migration was first tried on a copy restored from the backup.
- **Existing chats:** read through the app's own code, all 5 are listed and open as personal, and none of them from a team.
- **A teammate's real edit:** Ada saw Max's prompt with their name after 4.9 s, and both saw the finished ad after 18.9 s. Max's credits went from 186 to 185, and Ada's stayed at 183.
- **Proof of the principle:** `check:teams` 16 of 16. With one owner filter taken out, it failed as it should.
- **Signed out, with the proxy's redirect off:** 3 pages and 7 actions go to sign in, and both routes answer 404. The same requests work for someone signed in, and both routes answer 404 for them too with personal open.
- **Invitations:** accepted from the menu, and from the link, which opens our sign up page, asks only for a password and opens the studio in the team.
- **Someone removed from the team:** their open chat was gone after 55.8 s, and their tab was back in personal.
- **Two tabs in two spaces:** an ad finished in the tab in the background, and neither tab ever showed the other's chats.
- **Clerk silent or down:** the chat opens after 3 s at most, and the names say "Teammate".
- **Checks:** `check:credits` 24 of 24, `check:uploads` 23 of 23, lint, types and build pass.

Different from the plan:

- The backup is a file per table and not a `pg_dump`, because the hosted server is version 17 and this computer only has the tool for 16, which refuses newer servers. It was restored into an empty database and matched. It is kept outside the project.
- An open chat of a removed person goes back to personal and says "No chat here". Clerk stops giving that tab a token, so the page couldn't ask any more, and at first the chat stayed on screen.
- One fix the plan didn't have. On a production build, people sometimes ended on an empty sign in page right after signing in, 1 time in 3, and after an invitation link too. The header loaded the studio early while they were signed out, and the router remembered "sign in first". Early loading is now off on those two pages, and 6 of 6 landed in the studio.
- The invitation page says "Almost there", because Clerk's own words were "Fill in missing fields".

Not tested:

- The invitation email itself. Test addresses get none.
- A new ad with Generate in a team, because two cost 12 image credits. The real edit used the same jobs, credits and owner checks, and Generate is covered against the database.

**Spent:** 1 of the 2 approved image credits, so 38 of 50 are used this month. The 3 test users, 2 test teams and their 7 files are deleted.

The short prompt that would have done it in one pass: "Add teams with Clerk Organizations and `<Switcher />` in the account menu. Give `Chat`, `Message`, `Asset` and `Generation` a `workspaceId`, which is the session's `orgId ?? userId`, and filter every read and write by it. `userId` stays the person who did it and who pays. Fill it from `userId` in the migration. Let the starter and admins delete, show the sender on each prompt, ask for news every 5 s with the tab's own token, and send a tab back to personal when Clerk refuses it a token."

## What we learned

- **Whose it is and who did it are two questions.** One column used to answer both. With a column for each, teams became one filter that is the same everywhere, and "who pays" and "who sent it" needed no change at all.
- **Make the wrong row impossible, not just unlikely.** The database refuses a message whose space differs from its chat's. A forgotten filter in new code can then hide data, but it can't mix two teams.
- **Test being thrown out, not only being let in.** Everything worked for members. The bug was in what a removed person's open tab does when nobody answers it any more.
- **A backup is only a backup once it has been restored.** Putting it into an empty database took a minute, and gave us a copy of the real rows to practise the migration on.
- **"Who is signed in" belongs to a tab, and a cookie belongs to the browser.** Two tabs in two teams share one cookie, so anything a tab asks in the background has to carry its own token.

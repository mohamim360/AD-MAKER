# 12 · Profile, and deleting for good

Status: done

<!-- review → approved → done, or dropped. Only the user approves. -->

**Request:** @prompt-assets/admuse-profile.png Build the profile page from the attached design with the user details from Clerk, Their plan, this month,s usage and when it resets, plus links to the Clerk's account and subscription screens, add delete chat and delete account. Deleting an account removes the user's personal images, data, and clerk account in an order where a failed step can simply be tried again with clerk last. Chats they wrote in a team stay with the team, and a team's only admin cannot delete their account.

## Goal

A person opens `/profile` and sees who they are, their plan, what is used and left this month, and when it starts again. From there they reach Clerk's account and billing windows, sign out, or delete their account. Deleting a chat or an account now really removes the images and the rows. If anything fails halfway, pressing the button again finishes the job. What they made in a team stays with the team.

## Out of scope

- The jobs `npm run sweep` and `npm run audit:credits`. This plan writes the code that the sweep will call.
- Noticing an account that is deleted in Clerk's dashboard. That needs a webhook, and its rows would stay.
- Deleting a team that still has other people, or a button to delete only a team.
- Downloading your data before you delete it, and undoing a delete.
- Money back for the rest of a paid month.

## Decisions

Answered in the question panel:

- Decision: **a team with nobody else in it is deleted with the account**, because its only person could otherwise never leave: there is nobody to make admin, and Clerk is set so that admins can't delete a team. The dialog names it first. A team with other people still blocks until someone else is an admin.
- Decision: **the page shows the plan and usage of the space that is open**, the same numbers as the header pill.
- Decision: **the delete in the sidebar becomes final.** Today it only hides a chat, and its images and rows stay forever. No new button on the profile page.

Needs approval with this plan:

- Decision: **chats that were deleted before are removed for good too**, the next time anyone in that space makes an ad or deletes a chat. They are hidden today, and nothing can bring them back after this.
- Decision: **deleting an account starts on our page and not with Clerk's event.** This replaces "Clerk sends `user.deleted`" in `docs/data-model.md`. Clerk goes last, so the person can still sign in and press again.
- Decision: **you turn off Clerk's own "Delete account" button**, in the dashboard. It is on today. It would delete the login first and leave every image and row behind. Clerk's config API has no key for it, so I can't do it for you.
- Decision: **three test people and two test teams** in the Clerk development app, and one Pro purchase with the test card. The test deletes them itself. The two real users there are never touched.

Defaults picked:

- Decision: deleting an account needs the word DELETE, and Clerk asks for the password or an email code when the last sign in is more than 10 minutes old. An open laptop should not be enough.
- Decision: a paid plan ends at once and without money back, and the dialog says so. We cancel it ourselves first, because Clerk's docs don't say what happens to a plan when its payer is deleted.
- Decision: while an ad is being made in the personal space, the account can't be deleted yet: "An ad is still being made. Try again in a minute." Nothing has changed then. Cloudinary can't stop a started ad, and its picture would arrive after we cleaned up.
- Decision: an ad that timed out less than 10 minutes ago counts as still being made, for the same reason.
- Decision: the `User` row stays with its `deletedAt`. It holds the Clerk id and two dates. It stops a tab that is still signed in from starting over, and a team's rows point at it. The sweep removes it later when no team needs it.
- Decision: name, photo, email and sign in methods come from Clerk's `useUser()` in the browser, because the page then changes by itself when Clerk's window saves. The plan and the usage come from the server.
- Decision: the next billing date comes from Clerk's `useSubscription()`. When it doesn't answer, a dash is shown.
- Decision: the avatar returns to the header as a plain link to `/profile`, on every signed in page. The drawn arrow is left out, because the account menu stays the only menu (plan 03).
- Decision: the large picture is the person's own Clerk photo, as drawn. Without one, both pictures show the initials on mint. No stock photos are needed.
- Decision: the drawn ∞ becomes the real number that is left, and "240 credits" stays our plan pill.
- Decision: buttons keep the design system's capitals, because every other page has them.

## Context

- Skills: `clerk-billing`, `prisma-8`.
- Docs: https://clerk.com/docs/guides/secure/reverification, https://clerk.com/docs/nextjs/reference/hooks/use-reverification, https://clerk.com/docs/reference/backend/user/delete-user, https://cloudinary.com/documentation/admin_api_resources_delete_resources_by_public_id, and the bundled `app/api-reference/functions/after.md`.
- Repo: `lib/data/**`, `lib/jobs/ads.ts`, `lib/cloudinary/**`, `lib/auth.ts`, `lib/clerk/**`, `app/_parts/**`, `app/studio/**`, `app/pricing/**`, `components/ui/**`, `scripts/check-*.ts`, `docs/data-model.md`, and plans 03, 04, 08 and 11.

Facts:

| Fact | From |
|---|---|
| `deleteChat` sets `deletedAt` and refunds waiting ads. Nothing deletes files or rows | `lib/data/chats.ts` |
| Foreign keys have no delete rule, so Postgres checks them at the end of each statement. One `DELETE` can take all of a chat's versions | `migrations/app/*/ops.json` |
| `User.deletedAt`, receipts and every rule they need are in the database already | `prisma/contract.prisma` |
| People can delete themselves in Clerk's window (`delete_self_enabled: true`), and admins can't delete teams (`admin_delete_enabled: false`) | the Clerk app, 1 January 2027 |
| The new owner of a team is its admin, and a team has at most 5 people | the same |
| Reverification takes a password or an email code, so it also works for someone who only uses Google | Clerk's reverification page |
| `delete_resources` takes 100 public ids of one delivery type a call. Ids that don't exist are no error | Cloudinary's Admin API page |
| Cloudinary reads a photo's folder from its public id, so a folder can be listed by prefix | plan 05 |
| `after()` is not retried and stops with the server | the bundled Next.js docs |

## Design

- **Principle:** mark first, then delete in steps that can each run again, and delete the thing that lets you press again last.
- **Data:** no change to the schema and no migration. `docs/data-model.md` changes its "Deleting" section.

### Removing what is marked: `cleanSpace(workspaceId)`

Both deletes use this one function, in `lib/jobs/cleanup.ts`. It works on the chats of one space that have a `deletedAt`, 20 at a time:

1. Finish ads that a stopped server left running, with the `settle` that exists [network call].
2. Skip chats that still have a running ad. Nobody can add a new one, because every send refuses a marked chat.
3. Delete the files [network call, 10 s each]: every photo and ad of those chats, as `authenticated`, 100 ids a call, with `invalidate`. Attempts that failed after they started may have a late picture, so `generations/<id>` is deleted for them too, as `authenticated` and as `upload`. Sample pictures aren't in Cloudinary and are skipped.
4. [transaction] Lock the chats. Empty `selectedAssetId`, turn the attempts into receipts, then delete the messages, the assets and the chats.

Files go before rows, because the rows are the only list of the files. Running it twice, or twice at once, does no harm: a missing file is no error, and the second one finds no chats.

### Delete a chat

1. `deleteChat` marks it and refunds its waiting ads, as today [transaction]. The chat is gone for everyone.
2. `after(() => cleanSpace(workspaceId))`.
3. If an ad was still running, the chat is skipped. So `runAds` also calls `cleanSpace` when its ads are finished. Whoever finishes last cleans up, and both read only saved rows, so one of them always sees the other's.

### Delete an account

Opening the dialog calls `checkAccount()`, which reads the teams from Clerk and answers with the teams that block and the teams that will go too.

`deleteAccount({ word, teamIds })` runs these steps in order, in `lib/jobs/delete-account.ts`. Each one looks at what is left and does only that.

| # | Step | When it runs again |
|---|---|---|
| 1 | Ask Clerk for the teams [network call]. Refuse if this person is the only admin of a team with other people. Refuse if the teams they are alone in aren't exactly the ones the dialog named | asked again |
| 2 | [transaction] Lock the `User`. Refuse if an ad is running in the personal space or those teams. Set `deletedAt`, mark every chat of those spaces, and refund waiting ads | the mark is there, and nothing is refunded twice |
| 3 | `cleanSpace` for each space: files, then rows | takes the chats that are left |
| 4 | List `users/<id>/uploads/` and delete the photos that no row names [network call]. That is every photo that was never sent | lists again |
| 5 | [transaction] Delete the spaces' receipts and `Usage` rows | finds none |
| 6 | For each team they are alone in: end its paid plan, then delete it in Clerk [network call] | 404 counts as done |
| 7 | End the person's paid plan [network call] | none is active |
| 8 | Delete the Clerk user [network call]. **Last** | 404 counts as done |

The browser then goes to `/sign-in`.

From step 2 on, nothing new can be saved by this person, in any space. If a later step fails, the page says "Your account is partly deleted. Try again to finish." They can still sign in, and `/profile` shows that notice with the same button. The studio's "This account was deleted" becomes "This account is being deleted. Finish it on your profile."

**What stays in a team:** the chats, prompts, photos and ads, which show "Former teammate" (this exists). Their photos stay in `users/<id>/uploads/`, and step 4 keeps them because rows name them. The attempts stay too, so the team's pool still adds up.

**Time:** the action may take 120 s. It starts no new group of chats after 90 s, and then answers "There is a lot to delete. Press again to continue."

### Invariants

- 1, ownership: the spaces come from the session and from Clerk's own list of teams, never from the browser. `teamIds` is only compared.
- 2, credits: receipts and `Usage` of a space are deleted in one transaction, so the credit check holds before and after.
- 4, status: waiting ads move to `failed` with a compare and set, so a second try refunds nothing.
- 5, no transaction across a network call: kept, every step is one or the other.
- 8, known addresses: this is how late pictures are found.
- 9 and 10: zod checks Clerk's and Cloudinary's answers. Clerk gets 5 s a call and Cloudinary 10 s.

### Failure modes

- **Cloudinary is down:** the rows stay, so the files can still be found. Press again.
- **The server dies during a chat's cleanup:** the mark stays, and the next ad or delete in that space finishes it.
- **Clerk is down at step 1:** nothing has changed. At steps 6 to 8: the data is gone, the login still works, and pressing again finishes.
- **Two tabs press Delete:** both run the same steps, and each finds what is left.
- **A send arrives at the same moment:** it and step 2 both lock the `User` row. It is either saved first and deleted with the rest, or refused.
- **Someone is made the only admin after step 2:** step 1 refuses on the next try, until there is another admin.
- **The answer of step 8 is lost:** the account is gone, and the next click leads to sign in.

### Trade-offs

- **Steps in one request, over a background job.** The person sees the result and can press again, and that needs no queue. The price is the 120 s limit, which only very large accounts reach.
- **Deleting rows by space, over `ON DELETE CASCADE`.** A cascade is less code, but it would delete the list of files before the files, and the receipts with them.
- **Our page first, over Clerk's event first.** With the event, a failure is left to retries we can't see, and the person can't sign in to try again.

### What the user sees

Drawn at 1448 px. Nothing needs a new token.

**Page.** The studio's outer width and header, with no active tab. Below it two columns, 418 and 882 wide with 42 between, starting 50 px under the header. Top right and bottom right corners of the page have brackets, and a vertical barcode stands under the top one. A streak `Glow` and a thin `line-soft` arc sit behind the title's right side.

**Left column.**

- The photo: 377 × 447, `rounded-panel`, in a `Frame` 22 px larger. Bottom left, in white `font-display text-tab`, three lines: ADMAKER / CREATIVE / PROFILE. Bottom right, the logo mark in white. The photo gets a soft ink shade at the bottom, or white words are lost on a light photo.
- The menu, 36 px lower, in a frame with only the bottom brackets and thin `line-soft` sides. Items are 50 px high, `rounded-panel`, `font-display text-label`, 12 px apart: **Profile** (`UserRound`, yellow, active), **Plan & Billing** (`CreditCard`, opens Clerk's billing page), **Account Settings** (`SlidersHorizontal`, opens Clerk's account window), and 42 px lower **Sign Out** (`LogOut`). A barcode sits at the bottom left.

**Right column.**

- "My Profile" in `font-display text-title`, and "Manage your account and subscription" in `text-body-lg`.
- The person: a 124 px photo, `rounded-header`, with a round 42 px pencil on its corner. The name in `font-display text-logo`, the email in `text-body-lg`, and `CalendarDays` with "Member since Oct 2026". At the right **Edit profile** (`Pencil`, secondary). Both pencils open Clerk's account window.
- The plan card, 128 high, `rounded-header border-line-strong`, three parts with vertical dividers:

| Open | Pill | Under it | Middle | Button |
|---|---|---|---|---|
| personal, Free | FREE, sage | Your current plan | Price, $0 a month | Upgrade to Pro |
| personal, Pro | PRO, mint | Your current plan | Next billing date, Feb 1, 2027 | Manage plan → |
| Pro, cancelled | PRO, mint | Your current plan | Ends on, Feb 1, 2027 | Manage plan → |
| team, admin | TEAM, mint | The plan of Lumière Studio | Next billing date | Manage plan → |
| team, member | TEAM, mint | The plan of Lumière Studio | Managed by, your team's admins | none |
| team without a plan, admin | NO PLAN, sage | Lumière Studio | Making ads, needs the Team plan | Upgrade team |
| team without a plan, member | NO PLAN, sage | Lumière Studio | Making ads, ask an admin to upgrade | none |

  The buttons are yellow, and are the ones from plan 11 with a new look.
- The usage card, the same shape: "Usage" in `font-display text-logo` with "Resets on Feb 1, 2027" under it, then `Layers` with the number used and "Generations used", then the number left and "Generations left". In a team it says "Shared by your team".
- "Account" in `font-display text-logo`, and a card with rows 54 px high and `line-soft` dividers:
  - `Mail`, Email, the address.
  - `LockKeyhole`, Password, eight dots and **Change**, or "Not set" and **Add**.
  - `Link2`, Connected accounts, a pill for each with Clerk's icon and its name, or "None".
  - `Trash2`, Delete account, "Your chats, images and login", and **Delete**. The design doesn't draw this row.

**Delete account** opens under its row and not in a dialog, because Clerk's own window has to open over it.

- It can go: "This can't be undone. Your personal chats, photos and ads are deleted, and your login with them. What you made in a team stays with the team." On Pro also "Your Pro plan ends now, without money back." For a team you are alone in also "**Lumière Studio** is deleted too, because nobody else is in it." Then a field "Type DELETE to confirm", **Delete my account** in ink, and **Cancel**.
- Blocked: "You're the only admin of **Lumière Studio**. Make someone else an admin first." with **Manage team**, which opens that team in Clerk's window.

**Phones.** One column: title, person, plan, usage, account, and then the menu. The large photo is left out below 1024 px, because the same photo is right there. The cards stack their parts, with horizontal dividers. The header shows the mark, the pill, the bell and the avatar.

**Loading, error and empty.** `sage` blocks in the shape of the cards. Without the database, the plan still shows and the numbers are dashes. Without Clerk, the person's part stays on its blocks.

## Cost

0 generations and 0 Cloudinary image credits. The tests upload small photos, which is free, and make no ads.

## Steps

On a new branch, `profile`, made from `billing`, because that one isn't merged yet. Not pushed. The nine `public/samples/samples (n).png` files are the user's and are never staged.

- [x] 1. Commit this plan. (check: only `prompts/` changed)
- [x] 2. Try the risky parts on a bare page with test people, before anything depends on them: Clerk asks for the password or a code again and the action then runs, the two start pages of Clerk's windows open, a Pro plan is ended and its user deleted from a server action, and the browser lands on sign in. Then you turn off Clerk's own delete button. (check: each works, and the button is gone from Clerk's window. If not, stop and ask)
- [x] 3. Write `lib/cloudinary/remove.ts` and `cleanSpace`, and call it from `deleteChat` and `runAds`. (check: `npm run check:delete` on the throwaway PostgreSQL 16 server and real Cloudinary files: files and rows are gone, receipts stay, and the credits add up)
- [x] 4. Write the steps of the account, without the page. (check: stopped after each step and run again, it ends the same every time)
- [x] 5. Build the page, the header avatar and the small parts they need, and add the states to `/design-system`. (check: screenshots at 1440 and 390 px beside the design, differences listed and fixed)
- [x] 6. Build the delete row and its two states. (check: every line of Acceptance criteria about accounts, in the browser)
- [x] 7. Run the whole Verification section, update `docs/data-model.md`, and close out.

## Files

- Create: `app/profile/{page.tsx,actions.ts,error.tsx}`, `app/profile/_parts/{person,plan-card,usage-card,account-rows,profile-menu,delete-account,fallbacks}.tsx`, `lib/jobs/{cleanup,delete-account}.ts`, `lib/data/deleting.ts`, `lib/cloudinary/remove.ts`, `lib/clerk/leaving.ts` (teams, plans and the user, the only file that deletes in Clerk), `scripts/check-delete.ts`
- Change: `lib/auth.ts` (a check for a recent sign in), `lib/jobs/ads.ts`, `lib/data/{chats,types}.ts` (`Account.used`), `lib/links.ts`, `app/studio/actions.ts`, `app/_parts/plan-actions.tsx` (the look of the buttons, and the billing date), `components/ui/{header,nav-item,avatar,logo}.tsx` (the avatar link, a tall item that can be a button, a large size, and a white mark), `app/design-system/_parts/*`, `package.json` (one script), `docs/data-model.md`, `prompts/README.md`

No new packages.

## Acceptance criteria

- WHEN a signed in person opens `/profile` THE APP SHALL show their name, photo, email, sign in methods and join date from Clerk, and the open space's plan, generations used and left, and the day they reset.
- WHEN they change their name or photo in Clerk's window THE APP SHALL show it without a reload.
- WHEN a signed out visitor opens `/profile` THE APP SHALL send them to sign in and back.
- WHEN a chat is deleted THE APP SHALL hide it at once, and within a minute of its last ad have none of its images, messages or assets.
- WHEN a chat is deleted THE APP SHALL keep its used generations counted.
- WHEN a person is the only admin of a team with other people THE APP SHALL refuse to delete their account and change nothing, also when the action is called directly.
- WHEN a person is alone in a team THE APP SHALL name that team, and delete it only together with the account.
- WHEN any step fails THE APP SHALL leave the login working and finish when the button is pressed again.
- WHEN an account is deleted THE APP SHALL have no personal chat, message, asset, attempt, usage row or image left, and no Clerk user.
- WHEN an account is deleted THE APP SHALL leave every team chat, photo and ad as it was, and show "Former teammate".
- WHEN the last sign in is more than 10 minutes old, or the word is missing, THE APP SHALL not delete anything.
- WHEN an account is being deleted THE APP SHALL refuse everything that person tries to save.

## Verification

- `npm run lint`, `npm run typecheck` and `npm run build` pass, one at a time. `check:credits`, `check:teams` and `check:uploads` still pass.
- **Proof of the principle:** `npm run check:delete`, only on a database on this computer, with real small files in Cloudinary that it makes and removes. Its lines run side by side, in about a minute:
  - An account stopped after each step and then run again ends with the same empty result.
  - The files step is made to fail, and the rows are still there to try again.
  - Two deletes of one account at once, and a send at the same moment as the delete.
  - Ada leaves a team: her team chats, their files and the pool are the same before and after.
  - A photo that was never sent is gone, and one that a team uses still opens.
  - A chat with a running ad is kept until the ad finishes, and is then cleaned up once.
  - An ad that timed out 5 minutes ago blocks the account, and one from an hour ago doesn't.
  - For every space and month, `used` equals the cost of the attempts that didn't fail.
  - Another person's and another team's rows and files are untouched.
- **In the real app**, as a production build on the throwaway database, with three Clerk test people:
  - Ada buys Pro with the test card, and the page shows the date. She deletes her account: the plan, the rows, the files and the user are gone, and her email can't sign in.
  - Max is the only admin of a team with Eve, and is refused, also by calling the action by hand. He makes Eve an admin, and then it works. Eve still sees his chats, from "Former teammate".
  - Eve, now alone in that team, sees it named, and both go.
  - With the call of step 8 made to fail once, Eve's first try stops there, she can still sign in and sees the notice, and the second try finishes.
- **The signed address of a deleted image** stops opening. Cloudinary's copies can take a few minutes, and the time is written down.
- **The hosted database** isn't touched by any test.
- Screenshots at 1440 and 390 px of every row of the plan table, a person without a photo and with a long name, both delete states and the half deleted notice.

The Playwright MCP isn't connected in this session, so the browser checks use the `playwright` package in a folder outside the project, as in plan 11.

## Risks and open questions

- **Two admins who delete their accounts in the same second** can both be told that the other one is still there. The team then has no admin, and only the Clerk dashboard can fix that.
- **Someone who accepts an invitation** while the only person in that team is deleting it loses the team again.
- **An upload ticket works for an hour.** A photo sent to Cloudinary after the account is gone stays there until the sweep.
- **Backups.** If Cloudinary's automatic backup is on, a deleted image can still be restored from it. Please check Settings, Upload, in the Cloudinary console.
- **Cloudinary limits these calls per hour.** I have not checked the number on your plan. An account with thousands of ads uses about 1 for every 100 files.
- **Clerk's billing calls are experimental**, here and in plan 11. Check them after every update.

## Result

Built on the branch `profile`, in small commits and not pushed. Spent: 0 generations, 0 Cloudinary image credits and no real money. The hosted database was never touched, and nothing of the tests is left in Clerk or Cloudinary.

**The database checks**, on a throwaway PostgreSQL 16 server with real small files:

- `check:delete` passes 18 of 18 in 31 s. `check:credits` passes 38 of 38, `check:teams` 21 of 21 and `check:uploads` 23 of 23.
- It can fail. With rows deleted before files, and without the wait for a running ad, three of its lines fail.

**The real app**, as a production build with Clerk's test card:

- **Ada, on Pro.** Her sign in was 28 minutes old, so Clerk asked for the password. Cancelling the question changed nothing. Then her plan ended, her login went last, and her rows and 4 files were gone. Her email can't sign in any more. A signed address of her photo stopped opening within 13 s.
- **Max, the only admin of a team with Eve.** Refused on the page and when the action was called by hand. After Eve became an admin it worked. Eve still sees his chat and its pictures, from "Former teammate".
- **Eve, then alone in that team, which had the Team plan.** The page named the team and its plan. She confirmed with an email code. The last step was made to fail: the team's plan and the team were gone, she could sign in again, and `/profile` showed the notice. With a second team she pressed the same button twice, and the second press finished.
- **The sidebar's delete** removed the chat's rows, photo and ads. Its 4 attempts stay as receipts and its generations stay counted.
- **Without the database** the plan still shows, and the numbers are dashes.

**What the tests found and this fixed:**

- Pressing the same button again was refused after a team was deleted, because the page still named it. Now only a team that the page did *not* name stops it.
- The "partly deleted" read ran before `connection()` and logged errors on preloading.
- The seed crashed for someone who deleted a sample chat, because its receipts keep the seed's ids. It now skips those.
- **Clerk's switch "Allow users to delete their accounts" only counts for people who sign up later.** Everyone who exists already keeps the button until their own `delete_self_enabled` is turned off.

**Different from the plan:**

- One Team purchase with the test card was added, after asking. Ada was made more than once, and never more than three test people existed at a time.
- The busy message says "Try again in a few minutes", because an ad that a stopped server left can block for up to 10.
- The blocked state also has **Check again**, because nothing tells the page when Clerk's window closes.
- The menu uses the `tab` text size and not `label`, to match the drawing. Without a photo the picture has no shade and ink words. The glow and the barcode hide where the column is too narrow for them.
- `lib/jobs/settle.ts` moved out of `ads.ts`, or the two would import each other. Small new files in `app/_parts/`: `account.ts`, `use-person.ts` and `profile-link.tsx`.
- Steps 5 and 6 are one commit, because they share files.

**Not checked:** a person who really only has Google (the rows were checked by changing what the page believed, and the email code with someone who also has a password), "Ends on" with a plan that was really cancelled, an account so large that it needs a second press, and two admins who leave in the same second.

One prompt that would have done it: "Build plan 12: a profile page with Clerk's `useUser()` and the open space's plan and usage, and delete an account in steps that each look at what is left, mark first, files before rows, login last. Make each step fail once in a test and press the button again."

## What we learned

- **Delete the thing that lets you try again last.** Files go before the rows that list them, and the login goes after everything. Then every failure leaves a way back, and the fix is always the same button.
- **A step that can run again asks "what is left?", and not "where was I?".** No progress has to be saved, and two tabs, a crash and a lost answer all end the same.
- **Test the second press, and not only the first failure.** Every step could run again on its own, and the button still refused, because one check in front of them compared with the world from before the first try.
- **A switch in a dashboard is a claim.** It was off, and the button was still there for everyone who already had an account. Only looking at the page showed that.

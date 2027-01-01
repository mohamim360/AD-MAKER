# Data model

Status: agreed on 29 December 2026 and built by the migration `init`. Teams were added on 1 January 2027 by the migration `teams`, the headline’s color and length by `headline`, and credits per space by `pools`. All are in `migrations/app/`, and the contract is `prisma/contract.prisma`.

This is what AdMaker saves, how it connects, and the rules it follows. Change it only with the user, and with a migration once the tables exist.

## The short version

A workspace has chats. It is either a team or one person's personal space. A chat has messages. A message starts one or more generations, which are attempts to make an ad. Each generation that works makes one asset, which is a picture. Usage counts the credits each workspace spends in a month. One credit is one generation, which is the word the app shows.

Four tables say both whose a row is and who did it:

- **`workspaceId`** is the owner, a team's Clerk id or the person's own id. Every read and write filters by it, and it pays for the ads made in it.
- **`userId`** is the person who did it.

| Table | One row is |
|---|---|
| `User` | a person, known only by their Clerk id |
| `Chat` | one conversation about one product |
| `Message` | one thing someone sent |
| `Asset` | one picture, either a product photo or a finished ad |
| `Generation` | one attempt to make one picture, and what it cost |
| `Usage` | the credits one workspace spent in one month |

Not saved, on purpose:

- **Name, email, plan and payments.** Clerk owns them, and copies go out of date.
- **Teams, members and invitations.** Clerk owns them too. There is no team table, and names are looked up when a team chat is opened.
- **Image files.** Cloudinary keeps them. We save only where they are.
- **Crops and download links.** They are worked out each time.
- **Credits left.** This is the plan's limit minus `Usage.used`.
- **The studio's replies.** "Here are 3 ad concepts" is worked out from the ads, so it can't go out of date.

## Diagram

```mermaid
erDiagram
    User ||--o{ Chat : "starts"
    User ||--o{ Generation : "asks for"
    Chat ||--|{ Message : "contains"
    Chat ||--|{ Asset : "contains"
    Chat |o--o| Asset : "has open"
    Asset |o--o{ Message : "is attached to"
    Message |o--o{ Generation : "starts"
    Asset |o--o{ Generation : "is the source of"
    Generation |o--o| Asset : "makes"
    Asset |o--o{ Asset : "is the parent of"

    User {
        text id PK "Clerk user id"
        timestamp createdAt
        timestamp deletedAt "empty unless deleted"
    }
    Chat {
        uuid id PK
        text workspaceId "the owner, a team or a person"
        text userId FK "who started it"
        text title
        int variations "2, 3 or 4"
        uuid selectedAssetId FK "the open ad, or empty"
        timestamp createdAt
        timestamp lastMessageAt
        timestamp deletedAt "empty unless deleted"
    }
    Message {
        uuid id PK
        uuid chatId FK
        text workspaceId FK "same as the chat"
        text userId FK "who sent it"
        text prompt "1 to 500 characters"
        uuid photoAssetId FK "or empty"
        uuid requestId "unique per user"
        timestamp createdAt
    }
    Asset {
        uuid id PK
        text workspaceId FK "same as the chat"
        text userId FK "who added it or asked for it"
        uuid chatId FK
        text kind "upload or generated"
        uuid parentId FK "empty for photos"
        uuid generationId FK "empty for photos"
        text publicId UK "address in Cloudinary"
        text cloudinaryId "Cloudinary's own id"
        text fingerprint "same file, same code, empty for ads"
        int width
        int height
        text format
        text headline "or empty"
        text headlineTone "dark or light, or empty"
        timestamp createdAt
    }
    Generation {
        uuid id PK
        text workspaceId FK "who pays, same as the chat"
        text userId FK "who asked for it"
        uuid chatId FK "empty on a receipt"
        uuid messageId FK "empty on a receipt"
        uuid sourceAssetId FK "empty on a receipt"
        text action
        int position "1 to 4, or empty"
        text status
        text failureReason "only when failed"
        int cost
        date chargedMonth
        text idempotencyKey "unique per user"
        text providerTaskId "Cloudinary's task id"
        text model "model and settings, empty until started"
        timestamp createdAt
        timestamp startedAt
        timestamp finishedAt
    }
    Usage {
        text workspaceId PK "a team or a person"
        date month PK "first day, UTC"
        int used
    }
```

`Message` and `Asset` also point at `User`, and `Generation` also points at `Chat`. Those lines are left out to keep the diagram readable. `Usage` points at nothing, because a team has no table here.

## The tables

"Checked" means the database refuses a row that breaks the rule. "In code" means our own code must hold it.

### Whose it is

These hold for `Chat`, `Message`, `Asset` and `Generation`.

- `workspaceId` is either the same as `userId` or starts with `org_`. So a row is personal to the person who made it, or it is a team's. (checked)
- Messages, pictures and attempts have the same `workspaceId` as their chat. (checked)
- `workspaceId` never changes. A chat can't move to another space. (in code)
- The server reads the space from the signed in session, and never from the browser. (in code)
- Someone who leaves a team loses its chats. What they made stays with the team. (in code)

### User

- The row is added with the user's first save, not at sign up, so nothing depends on an event from Clerk arriving first.
- It never holds a name, email or plan.
- A user with `deletedAt` set can't save anything new. (in code)

### Chat

- `userId` is the person who started it. In a team, only they and the team's admins can delete it. (in code)
- `title` is the first 40 or so characters of the first prompt.
- `variations` is 2, 3 or 4. (checked) Generate uses this number or the plan's limit, whichever is smaller, so a chat made on Pro still works on Free. (in code)
- `selectedAssetId` must be an asset of the same chat. (checked) It must be an ad and not a photo, a fill or an upscale. (in code)
- Every send empties `selectedAssetId`, so the studio opens the newest ads. Picking an ad fills it again. (in code)
- `lastMessageAt` moves only when a message is sent, and the sidebar sorts by it.
- The small sidebar picture is the newest photo in the chat, so it has no column.
- Without a paid plan, chats whose `lastMessageAt` is more than 30 days ago are hidden and not deleted. They can't be opened or continued, also not by their link. Upgrading brings them back. Jobs and deleting ignore this, so an ad always finishes. (in code)

### Message

- Its `userId` is the person who sent it. In a team that can be any member.
- `requestId` is made by the browser once per send, and is unique per user. (checked) It can't be unique per chat, because a double click on the first send would make two chats.
- `photoAssetId` must be a photo from the same chat. (checked for the chat, in code for the kind)
- The first message needs a photo. Later ones may leave it out and use the chat's newest photo. (in code)
- A message never changes after it is sent.

### Asset

- The picture never changes. An edit makes a new row. Only `headline` and `headlineTone` change in place, because they are text drawn on top.
- `headline` is 1 to 40 characters, and `headlineTone` is `dark` or `light`. Both are filled or both are empty. (checked) Two lines fit above a product, and a third one covers it.
- A fill has no headline of its own. It shows the one of its ad, so one change is right in every shape. (in code)
- An `upload` has a fingerprint, and has no parent, no generation and no headline. A `generated` asset has both a parent and a generation, and no fingerprint. (checked)
- A parent is in the same chat. (checked)
- `generationId` is unique, so one attempt can't save two pictures. (checked)
- `publicId` is unique, so a photo belongs to one chat only. (checked)
- `fingerprint` is Cloudinary's `etag`, a code worked out from the file, so identical files get the same code. It is not unique, because people may upload the same photo again. It shows how often they do, and lets us merge the copies if we add a photo library. It can't match two different photos of the same product.
- A photo's row is saved when the user sends the message, after the server confirms the file is in Cloudinary. Every fact in the row comes from that answer and never from the browser. The `etag` is only in it when the lookup asks for `media_metadata`.
- A photo's `publicId` is `users/<user id>/uploads/<photo id>`. The browser only ever sends the photo id, so it can't name another user's photo. (in code)
- In a team, a photo still lives in the folder of the person who uploaded it. **So a folder is not one owner's files.** Always find files through their rows.

### Generation

This table is both the to do list for Cloudinary and the record of every credit.

- `action` is `generate`, `edit`, `background`, `remove`, `fill` or `upscale`. (checked)
- `status` is `queued`, `running`, `succeeded` or `failed`. (checked) It only moves forward, and each move names the status it expects, so only one worker can make it. (in code)
- `failureReason` is set only when the status is `failed`. (checked) It is one of `refused`, `timeout`, `service_error` or `chat_deleted`. Full errors go to the server logs, because they can hold file addresses.
- `cost` is 1 for every action except `upscale`, which is 0.
- `workspaceId` pays, and gets the credit back if the attempt fails. `userId` is the person who asked for the ad, or who pressed Try again.
- `idempotencyKey` is the `requestId`, plus the position if there is one, and is unique per user. (checked)
- **One attempt per place.** Each `messageId` and `position` can have only one attempt that hasn't failed. (checked)
- **Try again** adds a new row with the same message and position. The studio shows the newest, and the failed one stays as history.
- **Fill and upscale** have no position and use the message of the ad they start from. (checked for the position) Their picture shows as another form of that ad and never as a new ad. Each ad can have only one of each that hasn't failed. (checked)
- `model` is a short label our code picks for the AI model and the version of our settings. It is saved in the same step that moves the status to `running`, so it names what was really used. An attempt that is `running` or `succeeded` always has one. (checked) Change the label whenever the model or the settings change.
- An attempt with no result after 90 seconds fails with `timeout` and is refunded.
- Several sets can run in one chat at the same time.

### Usage

- There is one row per workspace and month. (checked) A team's row is one pool that all its members spend from.
- `month` is the first day of the month in UTC. (checked) A new month starts a new row at 0, so nothing has to reset, and unused credits don't carry over.
- `used` is never below 0. (checked)
- It doesn't point at `User`, because a team isn't one.
- The limit is not saved here. It comes from the plan in the session at that moment, so someone who spent 10 on Free and moves to Pro has 190 of 200 left. A team without a plan has a limit of 0. When a plan ends, nothing is taken back.

## Versions

Edits form a tree through `parentId`. There is no versions table and no version number.

```text
photo ─┬─ ad 1 ─┬─ "make it warmer" ── "add flowers"
       │        └─ "make it blue"
       ├─ ad 2
       └─ ad 3
```

- Editing an older ad starts a new branch. Nothing the user paid for is removed.
- An edit starts from the clean picture without the headline, or the AI would try to redraw the letters.
- An edited picture is saved at 3:4, with bars above and below the 4:5 ad, because the edit model can't make 4:5. Everything that uses the file crops it to 4:5 or 1:1 first. (in code)
- The new version copies its parent's headline and its color when it finishes. Changing it later touches only that version.
- A fill belongs to one ad. An edited version needs its own fill, which costs 1 credit.

## Credits

### Sending a message

Steps 1 to 5 are one transaction. If any step is refused, none of them happen.

1. Add the `User` row if it is missing. Lock it for the rest of the transaction, and stop if it is marked deleted.
2. Add the `Chat`, or move `lastMessageAt` on the existing one. The update names the workspace and requires an empty `deletedAt`, so 0 rows means "not found".
3. Save the new photo, if there is one, and then the `Message`.
4. Add one `Generation` per ad, with status `queued`.
5. Charge the workspace. First add the month's `Usage` row with 0 if it is missing, in one statement that also locks it. Then add the cost in one statement, only if the total stays within the plan's limit. 0 rows means there are too few credits, so the whole request is refused and the user is told how many are left.
6. After the transaction, start the tasks at Cloudinary.

**Try again** and **Resize to 16:9** add no message. They skip step 3, and in step 2 they only lock the chat and check it, so the chat doesn't move up the sidebar.

**The order matters.** Every save locks the person, then the chat, then the attempts, and the month last. Finishing an ad takes its attempt and then the month, so two of them can't wait for each other. Charging before adding the attempts made a real deadlock in `npm run check:credits`.

**Never look for the month's row and then create it.** Two teammates can both find it missing, and the second create looks like a repeat of the same send.

**A repeat of the same request** breaks a unique rule, which cancels the transaction. That can be the photo's `publicId` and not only the `requestId`, because the photo is saved first. So after any unique violation, look for the `requestId` first, on the message or in the `idempotencyKey`, and return what it made. Only if there is none is it a real error.

### Finishing

- **It worked:** the status change and the new `Asset` are saved in one transaction.
- **It failed:** the status change and the refund are saved in one transaction. The status can change to `failed` only once, so there is only one refund.
- **The refund** goes to the workspace that paid, whatever its plan is now, and to `chargedMonth`, so a charge on 31 December that fails after midnight returns to December.

### The check

For every workspace and month, `Usage.used` equals the total `cost` of the attempts with that `chargedMonth` that didn't fail. If it doesn't, there is a bug. `npm run audit:credits` will run this.

## Deleting

Rows and files live in different places and can't be deleted in one step. So we mark first, delete the files next, and delete the rows last, because the rows are the only list of the files. Every step can run again. If the server stops halfway, the next ad or delete in that space finds the mark and continues (`lib/jobs/cleanup.ts`).

### A chat

1. In one transaction, set `deletedAt`, and fail and refund every `queued` attempt with the reason `chat_deleted`. The chat disappears for everyone right away, and each waiting attempt is refunded to the workspace that paid for it.
2. Wait for `running` attempts to finish. They keep their charge unless they fail, because Cloudinary bills us for them either way. The job of the last one then does the next steps.
3. Delete the files from Cloudinary, also at the address of every attempt that failed after it started, because its picture may have come too late.
4. In one transaction, in this order:
   1. Empty `selectedAssetId` on the chat.
   2. Turn its generations into receipts.
   3. Delete the messages, then the assets, then the chat.

The order matters, because assets and generations point at each other. This is also why `Asset.generationId` checks only that the generation exists, and our code makes sure that both are in the same chat.

**A receipt** is a finished generation with `chatId`, `messageId`, `sourceAssetId` and `providerTaskId` emptied. The first three are filled together or empty together, and only a finished attempt can be a receipt. (checked) It holds no prompt and no picture, and it keeps the credit check true. It also keeps `model`, which says nothing about the user.

Used credits are not given back. Otherwise people could generate, download and delete for free.

### An account

It starts on the profile page and not with Clerk's `user.deleted`, and **the login goes last**. So after a failure the person can still sign in and press again. Each step looks at what is left and does only that (`lib/jobs/delete-account.ts`, `lib/clerk/leaving.ts`).

1. Ask Clerk for the person's teams. Stop if they are the only admin of a team with other people. A team that nobody else is in is deleted too, but only if the page named it first.
2. In one transaction, lock the `User`, set `deletedAt`, mark every chat of the personal space and of those teams, and refund their waiting attempts. Stop with nothing changed if an ad is running, or timed out less than 10 minutes ago, because its picture could arrive after the cleanup.
3. Delete those chats as above. **Chats in other teams stay**, with their prompts, photos and ads, because the team still uses them. So never delete the folder `users/<user id>`, or teams would lose photos.
4. Delete the photos in the person's folder that no `Asset` names, which are the ones that were never sent, and every late picture.
5. In one transaction, delete the receipts and the `Usage` rows of those spaces.
6. In Clerk, end the plans of those teams and delete the teams, then end the person's own plan, and then delete the user.

The `User` row stays, with only an id and two dates. It stops a tab that is still signed in from starting over, and a team's rows point at it. Nothing removes it yet.

Nothing personal is kept. In team chats the person shows as "Former teammate". Someone can sign up again and get the free credits again, but a new email address already allows that.

### A team

A team goes together with the account of its only person, as above. There is no button for a team alone. When somebody deletes a team or a person in Clerk's own dashboard, nobody can open the chats any more, but the rows and files stay. Cleaning that up is not built.

### Leftover files

A file can exist with no `Asset` row in two cases. Deleting the chat or the account removes them, and the sweep, which is not built yet, will remove the others once they are a day old:

- A photo was uploaded and never sent.
- A result arrived after its attempt had timed out. Its address is `generations/<generationId>`, so it can be found from the failed row.

## Indexes

Each one serves a query the app makes often. Unique rules bring their own index and are not repeated here.

| Table | Columns | Used for |
|---|---|---|
| `Chat` | `workspaceId`, `lastMessageAt` (newest first), where `deletedAt` is empty | the sidebar |
| `Chat` | `deletedAt`, where it is set | the cleanup job |
| `Message` | `chatId`, `createdAt` | opening a chat |
| `Asset` | `chatId`, `createdAt` | the chat's newest photo, and deleting |
| `Generation` | `status`, `createdAt`, where unfinished | the cleanup job |
| `Generation` | `chatId` | deleting a chat |
| `Generation` | `workspaceId`, `chargedMonth` | the credit check |

## How the studio reads it

The shapes in `lib/data/types.ts` stay the same, so no component changes.

- **Messages.** One `Message` row becomes two bubbles, the user's words and the studio's reply. The reply uses the row's id, because that is the one the studio asks about every 2 seconds.
- **Ads.** `Ad.id` is the `Generation` id, because an ad needs an id before its picture exists. `selectedAdId` is found through the open asset's `generationId`.
- **Generations left.** `Account.left` is the limit minus `used`, and never below 0. After moving from Pro to Free, `used` can be above the limit.

## Why it is built this way

| Choice | Instead of | Because |
|---|---|---|
| Photos and ads in one table | two tables | an ad can start from either, so one link is enough |
| Attempts apart from pictures | one table | an attempt can fail and leave no picture, but still needs a refund |
| Replies worked out | saved replies | saved words go out of date when an ad finishes |
| Photo belongs to one chat | a photo library | deleting a chat can then safely delete its pictures, and the studio has no library yet |
| Save each photo's fingerprint | adding it later | this is the choice we are most likely to regret, and copies can't be matched later without it |
| Save the model on each attempt | adding it later | we can then compare quality and failures when the model changes, and past attempts can't be filled in |
| `workspaceId` on every table | looking it up through the chat | every query can filter by owner, and the database checks that it matches |
| One owner column for teams and people | an empty team column for personal rows | one filter is always the same, and a forgotten "is empty" can't show team chats in personal or the other way round |
| The open workspace pays | the sender pays | a team buys one pool for everyone. A team without a plan has 0, so making more teams still never makes more credits |
| Plans only in Clerk, read from the session | a copy kept up to date by webhooks | a copy can arrive late or twice, and then there are two answers to who has paid |
| Teams only in Clerk | our own team and member tables | one source of truth, and nothing to keep in step |
| Charge first, refund on failure | charge at the end | two tabs could otherwise spend the same credit |
| Mark, then delete | delete right away | a crash would otherwise leave files that nothing points to |
| Keep receipts for deleted chats | erase them | the credit check would otherwise stop adding up |

## Still open

None of these change a table today.

- **Photo library.** Look at this again when fingerprints show many people uploading the same photo in several chats. It would move photos from the chat to the user, and change the rules for the same chat and for deleting.
- **Merged accounts.** Clerk can merge two users and send `user.merged`. AdMaker never merges users, so this is not handled.

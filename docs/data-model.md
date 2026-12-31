# Data model

Status: agreed on 29 December 2026, and built by the migration `init` in `migrations/app/`. The contract is `prisma/contract.prisma`.

This is what AdMaker saves, how it connects, and the rules it follows. Change it only with the user, and with a migration once the tables exist.

## The short version

A user has chats. A chat has messages. A message starts one or more generations, which are attempts to make an ad. Each generation that works makes one asset, which is a picture. Usage counts the credits each user spends in a month.

| Table | One row is |
|---|---|
| `User` | a person, known only by their Clerk id |
| `Chat` | one conversation about one product |
| `Message` | one thing the user sent |
| `Asset` | one picture, either a product photo or a finished ad |
| `Generation` | one attempt to make one picture, and what it cost |
| `Usage` | the credits one user spent in one month |

Not saved, on purpose:

- **Name, email, plan and payments.** Clerk owns them, and copies go out of date.
- **Image files.** Cloudinary keeps them. We save only where they are.
- **Crops and download links.** They are worked out each time.
- **Credits left.** This is the plan's limit minus `Usage.used`.
- **The studio's replies.** "Here are 3 ad concepts" is worked out from the ads, so it can't go out of date.

## Diagram

```mermaid
erDiagram
    User ||--o{ Chat : "owns"
    User ||--o{ Usage : "has one per month"
    User ||--o{ Generation : "pays for"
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
        text userId FK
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
        text userId FK
        text prompt "1 to 500 characters"
        uuid photoAssetId FK "or empty"
        uuid requestId "unique per user"
        timestamp createdAt
    }
    Asset {
        uuid id PK
        text userId FK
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
        timestamp createdAt
    }
    Generation {
        uuid id PK
        text userId FK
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
        text userId PK, FK
        date month PK "first day, UTC"
        int used
    }
```

`Message` and `Asset` also point at `User`, and `Generation` also points at `Chat`. Those lines are left out to keep the diagram readable.

## The tables

"Checked" means the database refuses a row that breaks the rule. "In code" means our own code must hold it.

### User

- The row is added with the user's first save, not at sign up, so nothing depends on an event from Clerk arriving first.
- It never holds a name, email or plan.
- A user with `deletedAt` set can't save anything new. (in code)

### Chat

- `title` is the first 40 or so characters of the first prompt.
- `variations` is 2, 3 or 4. (checked) Generate uses this number or the plan's limit, whichever is smaller, so a chat made on Pro still works on Free. (in code)
- `selectedAssetId` must be an asset of the same chat. (checked) It must be an ad and not a photo, a fill or an upscale. (in code)
- Every send empties `selectedAssetId`, so the studio opens the newest ads. Picking an ad fills it again. (in code)
- `lastMessageAt` moves only when a message is sent, and the sidebar sorts by it.
- The small sidebar picture is the newest photo in the chat, so it has no column.
- On Free, older chats are hidden and not deleted. Upgrading brings them back.

### Message

- Its `userId` is the chat's owner. (checked)
- `requestId` is made by the browser once per send, and is unique per user. (checked) It can't be unique per chat, because a double click on the first send would make two chats.
- `photoAssetId` must be a photo from the same chat. (checked for the chat, in code for the kind)
- The first message needs a photo. Later ones may leave it out and use the chat's newest photo. (in code)
- A message never changes after it is sent.

### Asset

- The picture never changes. An edit makes a new row. Only `headline` changes in place, because it is text drawn on top.
- An `upload` has a fingerprint, and has no parent, no generation and no headline. A `generated` asset has both a parent and a generation, and no fingerprint. (checked)
- A parent is in the same chat. (checked)
- `generationId` is unique, so one attempt can't save two pictures. (checked)
- `publicId` is unique, so a photo belongs to one chat only. (checked)
- `fingerprint` is Cloudinary's `etag`, a code worked out from the file, so identical files get the same code. It is not unique, because people may upload the same photo again. It shows how often they do, and lets us merge the copies if we add a photo library. It can't match two different photos of the same product.
- A photo's row is saved when the user sends the message, after the server confirms the file is in Cloudinary. Every fact in the row comes from that answer and never from the browser. The `etag` is only in it when the lookup asks for `media_metadata`.
- A photo's `publicId` is `users/<user id>/uploads/<photo id>`. The browser only ever sends the photo id, so it can't name another user's photo. (in code)

### Generation

This table is both the to do list for Cloudinary and the record of every credit.

- `action` is `generate`, `edit`, `background`, `remove`, `fill` or `upscale`. (checked)
- `status` is `queued`, `running`, `succeeded` or `failed`. (checked) It only moves forward, and each move names the status it expects, so only one worker can make it. (in code)
- `failureReason` is set only when the status is `failed`. (checked) It is one of `refused`, `timeout`, `service_error` or `chat_deleted`. Full errors go to the server logs, because they can hold file addresses.
- `cost` is 1 for every action except `upscale`, which is 0.
- `idempotencyKey` is the `requestId`, plus the position if there is one, and is unique per user. (checked)
- **One attempt per place.** Each `messageId` and `position` can have only one attempt that hasn't failed. (checked)
- **Try again** adds a new row with the same message and position. The studio shows the newest, and the failed one stays as history.
- **Fill and upscale** have no position and use the message of the ad they start from. (checked for the position) Their picture shows as another form of that ad and never as a new ad. Each ad can have only one of each that hasn't failed. (checked)
- `model` is a short label our code picks for the AI model and the version of our settings. It is saved in the same step that moves the status to `running`, so it names what was really used. An attempt that is `running` or `succeeded` always has one. (checked) Change the label whenever the model or the settings change.
- An attempt with no result after 90 seconds fails with `timeout` and is refunded.
- Several sets can run in one chat at the same time.

### Usage

- There is one row per user and month. (checked)
- `month` is the first day of the month in UTC. (checked) A new month starts a new row at 0, so nothing has to reset, and unused credits don't carry over.
- `used` is never below 0. (checked)
- The limit is not saved here. It comes from the plan at that moment, so a user who spent 10 on Free and moves to Pro has 190 of 200 left.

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
- The new version copies its parent's headline when it finishes. Changing it later touches only that version.
- A fill belongs to one ad. An edited version needs its own fill, which costs 1 credit.

## Credits

### Sending a message

Steps 1 to 5 are one transaction. If any step is refused, none of them happen.

1. Add the `User` row if it is missing. Lock it for the rest of the transaction, and stop if it is marked deleted.
2. Add the `Chat`, or move `lastMessageAt` on the existing one. The update names the owner and requires an empty `deletedAt`, so 0 rows means "not found".
3. Save the new photo, if there is one, and then the `Message`.
4. Charge `Usage` with one statement that adds the cost only if the total stays within the plan's limit. 0 rows means there are too few credits, so the whole request is refused and the user is told how many are left.
5. Add one `Generation` per ad, with status `queued`.
6. After the transaction, start the tasks at Cloudinary.

**Try again** and **Resize to 16:9** add no message. They skip step 3, and in step 2 they only lock the chat and check it, so the chat doesn't move up the sidebar.

**A repeat of the same request** breaks a unique rule, which cancels the transaction. That can be the photo's `publicId` and not only the `requestId`, because the photo is saved first. So after any unique violation, look for the `requestId` first, on the message or in the `idempotencyKey`, and return what it made. Only if there is none is it a real error.

### Finishing

- **It worked:** the status change and the new `Asset` are saved in one transaction.
- **It failed:** the status change and the refund are saved in one transaction. The status can change to `failed` only once, so there is only one refund.
- **The refund** goes to `chargedMonth`, so a charge on 31 December that fails after midnight returns to December.

### The check

For every user and month, `Usage.used` equals the total `cost` of the attempts with that `chargedMonth` that didn't fail. If it doesn't, there is a bug. `npm run audit:credits` will run this.

## Deleting

Rows and files live in different places and can't be deleted in one step. So we mark first, delete the files next, and delete the rows last. If the server stops halfway, the cleanup job finds the mark and continues.

### A chat

1. In one transaction, set `deletedAt`, and fail and refund every `queued` attempt with the reason `chat_deleted`. The chat disappears for the user right away.
2. Wait for `running` attempts to finish. They keep their charge unless they fail, because Cloudinary bills us for them either way.
3. Delete the files from Cloudinary.
4. In one transaction, in this order:
   1. Empty `selectedAssetId` on the chat.
   2. Turn its generations into receipts.
   3. Delete the messages, then the assets, then the chat.

The order matters, because assets and generations point at each other. This is also why `Asset.generationId` checks only that the generation exists, and our code makes sure that both are in the same chat.

**A receipt** is a finished generation with `chatId`, `messageId`, `sourceAssetId` and `providerTaskId` emptied. The first three are filled together or empty together, and only a finished attempt can be a receipt. (checked) It holds no prompt and no picture, and it keeps the credit check true. It also keeps `model`, which says nothing about the user.

Used credits are not given back. Otherwise people could generate, download and delete for free.

### An account

1. Clerk sends `user.deleted`. We set `deletedAt` on the `User` row, and add the row if there is none.
2. Delete every chat as above.
3. Delete the receipts and the `Usage` rows. A receipt that timed out waits until its leftover file has been cleaned up, as described below.
4. Delete the `User` row one day later. By then it holds only an id and two dates. Without this wait, a tab that is still signed in could create the user again.

The event can arrive late or twice. A repeat finds the mark or finds nothing, and does no harm.

Nothing is kept. Someone can sign up again and get the free credits again, but a new email address already allows that.

### Leftover files

A file can exist with no `Asset` row in two cases, and the cleanup job removes both once they are a day old:

- A photo was uploaded and never sent.
- A result arrived after its attempt had timed out. Its address is `generations/<generationId>`, so it can be found from the failed row.

## Indexes

Each one serves a query the app makes often. Unique rules bring their own index and are not repeated here.

| Table | Columns | Used for |
|---|---|---|
| `Chat` | `userId`, `lastMessageAt` (newest first), where `deletedAt` is empty | the sidebar |
| `Chat` | `deletedAt`, where it is set | the cleanup job |
| `Message` | `chatId`, `createdAt` | opening a chat |
| `Asset` | `chatId`, `createdAt` | the chat's newest photo, and deleting |
| `Generation` | `status`, `createdAt`, where unfinished | the cleanup job |
| `Generation` | `chatId` | deleting a chat |
| `Generation` | `userId`, `chargedMonth` | the credit check |

## How the studio reads it

The shapes in `lib/data/types.ts` stay the same, so no component changes.

- **Messages.** One `Message` row becomes two bubbles, the user's words and the studio's reply. The reply uses the row's id, because that is the one the studio asks about every 2 seconds.
- **Ads.** `Ad.id` is the `Generation` id, because an ad needs an id before its picture exists. `selectedAdId` is found through the open asset's `generationId`.
- **Credits.** `Account.credits` is the limit minus `used`, and never below 0. After moving from Pro to Free, `used` can be above the limit.

## Why it is built this way

| Choice | Instead of | Because |
|---|---|---|
| Photos and ads in one table | two tables | an ad can start from either, so one link is enough |
| Attempts apart from pictures | one table | an attempt can fail and leave no picture, but still needs a refund |
| Replies worked out | saved replies | saved words go out of date when an ad finishes |
| Photo belongs to one chat | a photo library | deleting a chat can then safely delete its pictures, and the studio has no library yet |
| Save each photo's fingerprint | adding it later | this is the choice we are most likely to regret, and copies can't be matched later without it |
| Save the model on each attempt | adding it later | we can then compare quality and failures when the model changes, and past attempts can't be filled in |
| `userId` on every table | looking it up through the chat | every query can filter by owner, and the database checks that it matches |
| Charge first, refund on failure | charge at the end | two tabs could otherwise spend the same credit |
| Mark, then delete | delete right away | a crash would otherwise leave files that nothing points to |
| Keep receipts for deleted chats | erase them | the credit check would otherwise stop adding up |

## Still open

None of these change a table today.

- **Free history limit.** How many chats, or how many days, a Free user sees. Decide it in the billing plan.
- **Photo library.** Look at this again when fingerprints show many people uploading the same photo in several chats. It would move photos from the chat to the user, and change the rules for the same chat and for deleting.
- **Headline length.** Decide it in the headline plan, and check it in the database as well.
- **Merged accounts.** Clerk can merge two users and send `user.merged`. AdMaker never merges users, so this is not handled.

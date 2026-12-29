# 04 · Database

Status: done

<!-- review → approved → done, or dropped. Only the user approves. -->

**Request:** Create the database we planned using the Prisma skill exactly as written in our data model document in one first migration. Then move the sample chats into it as development data for my account and read them from the database instead of the sample file, so each user only ever see their own. If anything we planned does not fit Prisma, ask me before changing it.

## Goal

The six tables of `docs/data-model.md` exist in Postgres, made by one committed migration. The user signs in and sees the five sample chats, read from the database. Anyone else sees an empty studio. Opening an ad and deleting a chat are saved, and survive a restart.

## Out of scope

- Uploads, image generation, charging, and the plan limits from Clerk.
- The cleanup job (steps 2 to 4 of deleting a chat), account deletion, `npm run sweep` and `npm run audit:credits`.
- Any change to `docs/data-model.md`, apart from its status line and the answer to "Prisma 8 support".

## Decisions

**Does the model fit Prisma 8?** Yes, all of it, so nothing needs changing. The contract below was planned, applied and verified on a throwaway PostgreSQL 16 server. 40 attempts to break or use its rules all ended as the document says, including the deletion order.

Asked in the question panel, with the recommended answer written in:

- Decision: **sending is paused** until uploads and real ads exist. New chat, Generate, edit and Try again answer "Making new ads isn't connected yet." `AGENTS.md` says the timer goes with the swap, and a photo can't be saved without Cloudinary, because its row needs an address and a fingerprint. The rejected option keeps the timer in development and writes pretend results to the real tables.
- Decision: the samples go to **the one account in the Clerk development app**, which signed in with Google on 29 December 2026. Its email differs from the one in this session, so the user confirms it first.

Needs approval with this plan:

- Decision: add packages, each pinned to an exact version. For the app `@prisma/orm-postgres` 8.0.1, its required companions `@prisma/orm-framework`, `@prisma/orm-family-sql`, `@prisma/orm-target-postgres` and `@prisma/orm-toolchain` 8.0.1, `pg` 8.23.1, `temporal-polyfill` 1.0.9 and `dotenv` 17.4.2. For development `@types/pg` 8.23.1 and `tsx` 4.23.18. All but `tsx` are already in `node_modules`, because `prisma` brings them.
- Decision: run the migration and the seed on the hosted database in `.env`. It was empty on 30 December 2026 (PostgreSQL 17.2, no tables of ours).
- Decision: create one Clerk test user, `max+clerk_test@example.com`, to prove that a second account sees nothing, and delete it at the end.

Defaults picked:

- Decision: the studio's **made up replies go away**, because the document says replies are worked out and never saved. "Prefer any specific style or mood?" and "What should the scene feel like?" disappear, and "Perfect. Here are 3 ad concepts for your perfume." becomes "Here are 3 ad concepts."
- Decision: a message with no attempts shows only the user's bubble. This is the first perfume message and the coffee chat.
- Decision: the first perfume message gets the perfume photo, because the document says a first message needs one.
- Decision: the sneaker and skincare chats keep unfinished ads for good, so each state can still be looked at. Nothing sweeps them until the jobs plan.
- Decision: credits show 200 minus this month's `used`, and up to 4 variations, for everyone. These are the Pro numbers, in one constant that the billing plan replaces.
- Decision: sample pictures stay in `public/samples`. Their assets have `cloudinaryId` "sample" and a `publicId` that starts with `samples/`, and one small file turns that into addresses. The uploads plan replaces that file.
- Decision: `idSchema` becomes `z.uuid()`, because every id is one now, and Postgres answers an error and not "missing" for anything else.
- Decision: Prisma adds an index to every foreign key by default. They are turned off (`index: false`), so the database has only the indexes in the document. Those already serve the lookups when a chat is deleted.
- Decision: four extra unique rules (`id` with `chatId` or `userId`) exist only because Postgres needs them as the target of a foreign key on two columns.
- Decision: rules the document doesn't mark "(checked)" stay in code. These are the prompt's length, the position's 1 to 4, and the cost.
- Decision: the contract requires `+postgres16`, one below the hosted version, so it can also be tested on the PostgreSQL 16 on this computer.
- Decision: the skill files that Prisma installs for four agents are committed, because `prisma.config.ts` asks for them.

## Context

- Skill: `prisma-8` 8.0.1, installed by `prisma skills sync` (`references/contract.md`, `migrations.md`, `runtime.md`, `queries-postgres.md`, `build.md`, `database-connection.md`).
- Docs: https://www.prisma.io/docs/orm/contract-authoring/psl-syntax, `/orm/contract-authoring/advanced-postgresql`, `/orm/migrations/generating-a-migration`, `/orm/fundamentals/transactions`, `/orm/reference/orm-client`.
- Repo: `docs/data-model.md`, `lib/data/*`, `app/studio/*`, plans 02 and 03. Branch `main`, with the user's uncommitted Prisma setup.
- Facts tested on the throwaway server:
  - Unique, foreign key and check errors arrive as `error.sqlState` 23505, 23503 and 23514.
  - A chat with its messages, photos, attempts and results loads in one query with nested `include`.
  - `updateAndCount((u, { fns }) => ({ used: fns.add(u.used, 3) }))` is one conditional statement. Six at once with room for two gave exactly two, so raw SQL isn't needed for charging.
- Prisma keeps its own records in a separate `prisma` schema.
- There is no Next.js plugin, so `npx prisma contract emit` is run by hand and its files are committed.

## Design

- **Principle:** the database is the last line of defence. Code decides what should happen, and constraints make the wrong thing impossible, even for code with a bug.
- **Data:** all six tables, in the migration `init`. The contract is below.
- **Flow (read):** page → `requireUserId()` → `lib/data/chats.ts` with that id → one query filtered by `userId` and an empty `deletedAt` [network call] → the shapes in `lib/data/types.ts`.
- **Flow (open an ad):** find the asset made by that attempt, in that chat, for that user → update `selectedAssetId` where the chat is theirs.
- **Flow (delete a chat):** [transaction] set `deletedAt` where the chat is theirs and not deleted, 0 rows means missing → fail its `queued` attempts with `chat_deleted`, returning their cost and month → give those credits back.
- **Flow (seed):** `npx tsx prisma/seed.ts <Clerk user id>` → [transaction] add the user if missing, then chats, photos, messages, attempts, ads, open ad and usage. Ids are worked out from the user id, so a second run finds them and changes nothing. It refuses to run without a Clerk test key.
- **Mapping:** one `Message` row gives two bubbles. The reply has the row's id, because the studio asks about that one, and the user's bubble has the id with `-prompt` added. `Ad.id` is the attempt's id. Each position shows its newest attempt. Fill and upscale are never shown as ads.
- **Invariants:**
  - 1, ownership. Every query filters by `userId`, and foreign keys on two columns refuse rows that mix owners.
  - 2 and 4, credits and status. Deleting refunds in the same transaction, and only moves attempts that are still `queued`.
  - 3 and 8. The unique rules exist now, and the jobs plan uses them.
  - 9. Ids are checked as UUIDs before they reach the database.
  - 5, 7 and 10 are not touched, because nothing calls Cloudinary.
- **Failure modes:**
  - The migration fails halfway: Postgres runs all of it in one transaction, so nothing is left behind.
  - The seed fails halfway: the same.
  - The database can't be reached: the studio's error page shows, and its Try again button works.
  - Hot reload: one client on `globalThis`, with at most 5 connections of the server's 50.
- **Trade-offs:** foreign keys on two columns, over checking the owner in code only. They cost four extra unique indexes, and in return a forgotten check can't attach one user's picture to another user's chat.

### The contract

`prisma/contract.prisma`, exactly as tested:

```prisma
// use prisma-8

// The agreed model is docs/data-model.md. Change it only with the user, and with a migration.

capabilities {
  +postgres16
  +postgresDriver
}

enum AssetKind {
  @@type("pg/text@1")
  Upload    = "upload"
  Generated = "generated"
}

enum GenerationAction {
  @@type("pg/text@1")
  Generate   = "generate"
  Edit       = "edit"
  Background = "background"
  Remove     = "remove"
  Fill       = "fill"
  Upscale    = "upscale"
}

enum GenerationStatus {
  @@type("pg/text@1")
  Queued    = "queued"
  Running   = "running"
  Succeeded = "succeeded"
  Failed    = "failed"
}

enum FailureReason {
  @@type("pg/text@1")
  Refused      = "refused"
  Timeout      = "timeout"
  ServiceError = "service_error"
  ChatDeleted  = "chat_deleted"
}

/// A person, known only by their Clerk id.
model User {
  id        String    @id
  createdAt DateTime  @default(now())
  deletedAt DateTime?

  chats       Chat[]
  messages    Message[]
  assets      Asset[]
  generations Generation[]
  usage       Usage[]
}

/// One conversation about one product.
model Chat {
  id              Uuid      @id @onCreate(uuid())
  userId          String
  title           String
  variations      Int
  selectedAssetId Uuid?
  createdAt       DateTime  @default(now())
  lastMessageAt   DateTime  @default(now())
  deletedAt       DateTime?

  user          User         @relation(fields: [userId], references: [id], index: false)
  selectedAsset Asset?       @relation("OpenAd", fields: [selectedAssetId, id], references: [id, chatId], index: false)
  messages      Message[]
  assets        Asset[]      @relation("ChatAssets")
  generations   Generation[]

  @@unique([id, userId])
  @@index([userId, sort(lastMessageAt, Desc)], where: sql`"deletedAt" IS NULL`, name: "chat_sidebar")
  @@index([deletedAt], where: sql`"deletedAt" IS NOT NULL`, name: "chat_deleted")
  @@check(expression: sql`"variations" IN (2, 3, 4)`, name: "chat_variations")
}

/// One thing the user sent.
model Message {
  id           Uuid     @id @onCreate(uuid())
  chatId       Uuid
  userId       String
  prompt       String
  photoAssetId Uuid?
  requestId    Uuid
  createdAt    DateTime @default(now())

  user        User         @relation(fields: [userId], references: [id], index: false)
  chat        Chat         @relation(fields: [chatId, userId], references: [id, userId], index: false)
  photo       Asset?       @relation("Photo", fields: [photoAssetId, chatId], references: [id, chatId], index: false)
  generations Generation[]

  @@unique([id, chatId])
  @@unique([userId, requestId])
  @@index([chatId, createdAt], name: "message_chat")
}

/// One picture, either a product photo or a finished ad.
model Asset {
  id           Uuid      @id @onCreate(uuid())
  userId       String
  chatId       Uuid
  kind         AssetKind
  parentId     Uuid?
  generationId Uuid?     @unique
  publicId     String    @unique
  cloudinaryId String
  fingerprint  String?
  width        Int
  height       Int
  format       String
  headline     String?
  createdAt    DateTime  @default(now())

  user       User         @relation(fields: [userId], references: [id], index: false)
  chat       Chat         @relation("ChatAssets", fields: [chatId, userId], references: [id, userId], index: false)
  parent     Asset?       @relation("Versions", fields: [parentId, chatId], references: [id, chatId], index: false)
  generation Generation?  @relation("Result", fields: [generationId], references: [id])
  versions   Asset[]      @relation("Versions")
  messages   Message[]    @relation("Photo")
  openIn     Chat[]       @relation("OpenAd")
  sourceOf   Generation[] @relation("Source")

  @@unique([id, chatId])
  @@index([chatId, createdAt], name: "asset_chat")
  @@check(expression: sql`("kind" = 'upload' AND "fingerprint" IS NOT NULL AND "parentId" IS NULL AND "generationId" IS NULL AND "headline" IS NULL) OR ("kind" = 'generated' AND "fingerprint" IS NULL AND "parentId" IS NOT NULL AND "generationId" IS NOT NULL)`, name: "asset_kind_fields")
}

/// One attempt to make one picture, and what it cost.
model Generation {
  id             Uuid             @id @onCreate(uuid())
  userId         String
  chatId         Uuid?
  messageId      Uuid?
  sourceAssetId  Uuid?
  action         GenerationAction
  position       Int?
  status         GenerationStatus
  failureReason  FailureReason?
  cost           Int
  chargedMonth   Date
  idempotencyKey String
  providerTaskId String?
  model          String?
  createdAt      DateTime         @default(now())
  startedAt      DateTime?
  finishedAt     DateTime?

  user    User     @relation(fields: [userId], references: [id], index: false)
  chat    Chat?    @relation(fields: [chatId, userId], references: [id, userId], index: false)
  message Message? @relation(fields: [messageId, chatId], references: [id, chatId], index: false)
  source  Asset?   @relation("Source", fields: [sourceAssetId, chatId], references: [id, chatId], index: false)
  result  Asset?   @relation("Result")

  @@unique([userId, idempotencyKey])
  @@index([messageId, position], where: sql`"position" IS NOT NULL AND "status" <> 'failed'`, unique: true, name: "generation_one_per_place")
  @@index([sourceAssetId, action], where: sql`"action" IN ('fill', 'upscale') AND "status" <> 'failed'`, unique: true, name: "generation_one_per_form")
  @@index([status, createdAt], where: sql`"status" IN ('queued', 'running')`, name: "generation_unfinished")
  @@index([chatId], name: "generation_chat")
  @@index([userId, chargedMonth], name: "generation_month")
  @@check(expression: sql`("action" IN ('fill', 'upscale')) = ("position" IS NULL)`, name: "generation_position")
  @@check(expression: sql`"failureReason" IS NULL OR "status" = 'failed'`, name: "generation_failure_reason")
  @@check(expression: sql`"status" NOT IN ('running', 'succeeded') OR "model" IS NOT NULL`, name: "generation_model")
  @@check(expression: sql`("chatId" IS NULL) = ("messageId" IS NULL) AND ("chatId" IS NULL) = ("sourceAssetId" IS NULL)`, name: "generation_links_together")
  @@check(expression: sql`"chatId" IS NOT NULL OR "status" IN ('succeeded', 'failed')`, name: "generation_receipt_finished")
}

/// The credits one user spent in one month.
model Usage {
  userId String
  month  Date
  used   Int

  user User @relation(fields: [userId], references: [id], index: false)

  @@id([userId, month])
  @@check(expression: sql`EXTRACT(DAY FROM "month") = 1`, name: "usage_first_day")
  @@check(expression: sql`"used" >= 0`, name: "usage_not_negative")
}
```

## Cost

0 generations and 0 Cloudinary credits.

## Steps

Commits go on a new branch, `database`, made from `main`, and are not pushed.

- [x] 1. Commit the user's setup: the data model, the Prisma config, the lock file and the skills. (check: no secret and no file from `public/samples` is staged)
- [x] 2. Add the packages, the contract, the full `prisma.config.ts` and `DATABASE_URL` in `.env.example`. Emit. (check: `contract emit` passes and a second run changes nothing)
- [x] 3. Plan the migration `init` and read its SQL against the document. (check: 37 steps, and the 40 rule checks pass on a throwaway server)
- [x] 4. Apply it to the hosted database, once the user has replaced the connection string. (check: `migration status` and `db verify` are clean)
- [x] 5. Write `prisma/db.ts` and `prisma/seed.ts`, and seed the user's account. (check: a second run adds nothing, and usage equals the attempts' cost)
- [x] 6. Rewrite `lib/data/chats.ts`, pause sending, and delete `lib/data/sample/`. (check: types pass with no change in `components/`)
- [x] 7. Run the whole Verification section, delete the test user and close out. (check: all pass)

## Files

- Create: `prisma/contract.prisma`, `prisma/contract.json` and `prisma/contract.d.ts` (written by Prisma), `prisma/db.ts`, `prisma/seed.ts`, `migrations/`, `lib/data/images.ts`
- Change: `prisma.config.ts`, `lib/data/chats.ts`, `lib/studio/schemas.ts`, `app/studio/actions.ts`, `.env.example`, `package.json`, `package-lock.json`, `docs/data-model.md` (status only), `prompts/README.md`
- Delete: `lib/data/sample/`. `public/samples` stays, because the sample chats show those pictures.

## Acceptance criteria

- WHEN the user opens the studio THE APP SHALL list their five sample chats from the database, newest first.
- WHEN any other account opens the studio THE APP SHALL show no chats, and "not found" for the address of one of the user's chats.
- WHEN a user asks for, polls, opens an ad in or deletes a chat that isn't theirs THE APP SHALL act as if it doesn't exist and change nothing.
- WHEN a user picks a finished ad and reloads THE APP SHALL still have it open.
- WHEN a user deletes a chat with waiting ads THE APP SHALL hide it and give those credits back, once.
- WHEN a user sends a prompt THE APP SHALL say that making new ads isn't connected yet, and save nothing.
- WHEN the seed runs twice THE APP SHALL have one set of samples.

## Verification

- `npm run lint`, `npm run typecheck` and `npm run build` pass.
- `npx prisma migration status` and `npx prisma db verify` are clean on the hosted database.
- **Proof of the principle:** the 40 rule checks, on a throwaway server built from the committed migration.
- **Proof of ownership:** as Max, list, open, poll, select in and delete one of the user's chats. All act as if it is missing, and the user's rows are the same before and after. The same calls by the owner work.
- **Race:** delete the same chat twice at once, on the throwaway server. One succeeds, and the refund happens once.
- **Credits:** for each user and month, `used` equals the cost of the attempts that didn't fail.
- Screenshots of `/studio` and each sample chat at 1440 and 390 px, compared with today's.
- A search finds no import of `lib/data/sample`, and no query without a `userId`.

## Risks and open questions

- The Prisma client inside Next.js's bundler is not tested yet. If it fails to bundle, `serverExternalPackages` is the documented way out.
- If the hosted database came from `npx create-db` and was never claimed, it is deleted after 72 hours.
- `AGENTS.md` has lines that are now out of date: Prisma 8 is released (8.0.1), it can add to a number without raw SQL, and an unclaimed database lasts 72 hours and not 24. Edits are proposed at close out.

## Result

Built as planned, with no change to the data model, on the branch `database`, not pushed. No generations and no Cloudinary credits were spent.

On the hosted database:

- **Migration:** `init` applied, 37 steps. `migration status` says up to date and `db verify` says the tables match the contract.
- **Seed:** the first run added the five chats to the user's account, and the second said they were already there.
- **Credits:** `used` equals the cost of the attempts that didn't fail, 6 for October and 3 for December.
- **Ownership, reads only:** a second account, Max, saw an empty studio, "not found" for the user's chat, and 404 for its message.

On a throwaway PostgreSQL 16 server, because these checks write:

- **Proof of the principle:** 40 of 40 rule checks passed on a database built from the committed migration.
- **Proof of ownership:** Max's select and delete calls on the user's chats changed nothing, and the same calls on Max's own chats worked.
- **Race:** two deletes of one chat at once gave its 3 credits back once.
- **Sending:** all four actions answered "Making new ads isn't connected yet" and saved nothing.

In the project: lint, types and build pass, nothing imports `lib/data/sample`, every query filters by `userId`, and `components/` didn't change. Screenshots of the studio and four sample chats at 1440 px, and two of the chats at 390 px, show no sideways scroll.

Different from the plan:

- The screenshots were compared with the design image, because none were taken before the change. They show Max's copy of the samples on the throwaway server, without the skincare chat, which the delete test had removed.
- `eslint.config.mjs` also changed. It now skips the installed skills and Prisma's generated `contract.d.ts`, which gave 40 errors that aren't ours.
- The connection string was repaired before the migration and replaced after it. The first password was printed by mistake in the build session, so the user deleted it and made a new one. It was never in a file or commit of this project.
- The first run of the migration was cut off by a 60 second limit in the build session. Postgres undid all of it, and the second run took 135 seconds.
- Two early Prisma commands failed once with `CLI.CONFIG_UNREADABLE`. It never came back, and the cause is unknown.

Outside the code: the test user Max is deleted from the Clerk development app.

## What we learned

- **One transaction makes a failed migration harmless.** The run that was cut off left none of our tables behind, so it could simply run again. Never put a time limit on it.
- **Distance is the cost.** The hosted database answers in 0.6 ms but is 0.29 s away from this computer. A connected studio loads in 0.34 s, and the first visit after a start took 6 s. The app and the database belong in the same region.
- **Keep the number of trips low.** One query with nested `include` is one trip. A loop of queries pays the distance every time.
- **Prove rules where breaking them is safe.** Anything that writes ran on a throwaway server, and the hosted database only got the migration, the seed and reads.
- **Never print a connection string, even masked.** Print facts about it, such as its length and whether it parses.
- **Stopping a dev server's shell leaves its Node processes running on Windows**, and they keep the port.

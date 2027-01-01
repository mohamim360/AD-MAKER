<div align="center">

<img src="docs/images/hero.webp" alt="AdMaker, an AI product ad studio. One photo in, finished ads out." width="100%">

<br><br>

**Upload a product photo, describe the ad, and get finished ads to refine by chatting.**

[![Open the live site](https://img.shields.io/badge/Open_the_live_site-FFD45C?style=for-the-badge&logo=vercel&logoColor=0B0F1A)](https://ad-maker-seven.vercel.app)

![Next.js 16](https://img.shields.io/badge/Next.js_16-0B0F1A?style=for-the-badge&logo=nextdotjs&logoColor=white)
![React 19](https://img.shields.io/badge/React_19-0B0F1A?style=for-the-badge&logo=react&logoColor=6ECFC0)
![TypeScript](https://img.shields.io/badge/TypeScript-0B0F1A?style=for-the-badge&logo=typescript&logoColor=6ECFC0)
![Tailwind CSS 4](https://img.shields.io/badge/Tailwind_4-0B0F1A?style=for-the-badge&logo=tailwindcss&logoColor=6ECFC0)
<br>
![Prisma 8](https://img.shields.io/badge/Prisma_8-CDEFE4?style=for-the-badge&logo=prisma&logoColor=0B0F1A)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-CDEFE4?style=for-the-badge&logo=postgresql&logoColor=0B0F1A)
![Clerk](https://img.shields.io/badge/Clerk-CDEFE4?style=for-the-badge&logo=clerk&logoColor=0B0F1A)
![Cloudinary](https://img.shields.io/badge/Cloudinary-CDEFE4?style=for-the-badge&logo=cloudinary&logoColor=0B0F1A)

[Features](#-features) · [System design](#-system-design) · [Design system](#-design-system) · [Set it up](#-set-it-up) · [What I learned](#-what-i-learned)

</div>

---

## 💡 What it is

Small shops need ads that look like a studio made them, in every shape each platform wants. AdMaker does that from one product photo. You describe the ad, pick one of up to four variations, change it by chatting, add a headline, and download it in 1:1, 4:5 or 16:9.

It is a full product and not a demo of an AI call. It has accounts, teams, paid plans, monthly limits, private storage, refunds for failed jobs, and a way to delete everything.

<img src="docs/images/studio.webp" alt="The studio: chats on the left, the conversation with three ad variations in the middle, and the open ad with its headline, resize and download tools on the right" width="100%">

<table>
  <tr>
    <td width="39%"><img src="docs/images/pricing.webp" alt="The pricing page with the Free, Pro and Team plans"></td>
    <td width="39%"><img src="docs/images/sign-in.webp" alt="The sign in page, next to a perfume ad"></td>
    <td width="22%" rowspan="2"><img src="docs/images/studio-phone.webp" alt="The studio on a phone"></td>
  </tr>
  <tr>
    <td align="center"><sub>Pricing, from one file of plans</sub></td>
    <td align="center"><sub>Sign in, Clerk themed with the app's tokens</sub></td>
  </tr>
</table>

<sub>These are screenshots of the running app. The pictures in them are the project's sample pictures, and the account details are hidden.</sub>

## ✨ Features

| | Feature | What it does |
|:-:|---|---|
| ⚡ | **Generate** | Makes 2 to 4 ads from one photo. Each gets its own composition, so they don't look alike. |
| 💬 | **Edit by chatting** | Say what to change, swap the background, or remove an object. Every edit is a new version, so going back is always possible. |
| 🔤 | **Headlines** | Adds up to 40 characters in dark or light, and changing them costs nothing. |
| 📐 | **Resize** | Crops to 1:1 and 4:5 for free. 16:9 paints the missing sides with AI, once per ad. |
| ⬇️ | **Download** | Saves each shape with a readable file name. |
| 👥 | **Teams** | Shares chats, and one pool of generations, between up to 5 people. Teammates' prompts show up within seconds. |
| 💳 | **Plans** | Free, Pro and Team, with limits that the server enforces. |
| 🗑️ | **Delete for good** | Removes a chat or a whole account, files included. A step that fails can simply run again. |

| Plan | Price | Generations a month | Variations | People | Chat history |
|---|--:|--:|--:|--:|---|
| **Free** | $0 | 10 | 2 | 1 | 30 days |
| **Pro** | $19 | 200 | 4 | 1 | full |
| **Team** | $49 | 600, shared | 4 | 5 | full |

## 🏗 System design

Each kind of data has one owner. Clerk knows who you are and what you paid for, Postgres knows what you made and what it cost, and Cloudinary holds every picture.

```mermaid
flowchart LR
    B["🖥️ Browser<br/>the studio"]

    subgraph APP["Next.js 16"]
        P["proxy.ts<br/>early redirect"]
        A["Server actions and pages<br/>session, input, ownership"]
        J["Jobs in after()<br/>start, check, finish"]
    end

    C["🔐 Clerk<br/>people, teams, plans"]
    D[("🐘 Postgres<br/>chats, jobs, credits")]
    I["🖼️ Cloudinary<br/>AI images, private files"]

    B --> P --> A
    A <-->|signed session| C
    A <-->|transactions| D
    A -.->|after the save| J
    J <--> D
    J <--> I
    B -->|signed upload| I
    I -->|signed addresses only| B
```

### The life of one ad

An AI picture takes 15 to 40 seconds and costs real money. So the charge and the job are saved together, no transaction waits for the network, and a failure gives the generation back.

```mermaid
sequenceDiagram
    actor U as User
    participant S as Server
    participant D as Postgres
    participant C as Cloudinary

    U->>S: Send prompt, with a request id
    rect rgb(205, 239, 228)
        Note over S,D: One transaction
        S->>D: Save the message and the queued ads
        S->>D: Charge, if the month's limit allows it
    end
    S-->>U: Saved, the page shows "generating"
    S->>D: queued to running
    S->>C: Start the picture at generations/id
    loop Every 2 s, for 90 s at most
        S->>C: Is it done?
    end
    alt Finished
        S->>D: running to succeeded, save the picture's row
    else Failed or too late
        S->>D: running to failed, and refund
    end
    U->>S: The page asks every 2 s and shows the result
```

If the server dies halfway, nothing is lost. The picture's address comes from the job's id, so the next visit to that chat knows where to look. It finishes the ad or refunds it, and never pays twice to find out.

### Problems worth solving

| Problem | How it is solved | Where |
|---|---|---|
| Ten sends at once can't spend the same credit | One conditional update checks the limit and adds, in the same transaction as the jobs | [`ledger.ts`](lib/data/ledger.ts) |
| A double click must not pay twice | A unique key per job, and the database settles the race | [`generations.ts`](lib/data/generations.ts) |
| Two workers pick up the same job | Every status change names the status it expects, so only one of them wins | [`generations.ts`](lib/data/generations.ts) |
| A server stops in the middle of a job | The address is known before the start, so any process can finish the job | [`ads.ts`](lib/jobs/ads.ts) |
| Someone asks for another team's work | The space comes from the signed session, every query filters by it, and a stranger gets a 404 | [`auth.ts`](lib/auth.ts) |
| A message ends up in the wrong team | Foreign keys on two columns make that row impossible | [`contract.prisma`](prisma/contract.prisma) |
| Someone names another user's photo | The browser sends only an id, and the server puts the caller's own user id in front | [`photos.ts`](lib/cloudinary/photos.ts) |
| Deleting an account fails halfway | Files go before the rows that list them, and the login goes last, so the same button finishes it | [`delete-account.ts`](lib/jobs/delete-account.ts) |

### The data

Six tables, with check constraints and partial unique indexes that refuse bad rows. The full reasoning is in [docs/data-model.md](docs/data-model.md).

```mermaid
erDiagram
    User ||--o{ Chat : starts
    Chat ||--|{ Message : contains
    Message |o--o{ Generation : starts
    Generation |o--o| Asset : makes
    Asset |o--o{ Asset : "is the parent of"
    Usage {
        text workspaceId PK "a team or a person"
        date month PK
        int used
    }
    Generation {
        text status "queued, running, succeeded, failed"
        int cost
        text idempotencyKey UK
    }
    Asset {
        text publicId UK "address in Cloudinary"
        uuid parentId "the version before"
        text headline "drawn on top, never stored as pixels"
    }
```

### Proved, not assumed

I wrote scripts that try to break the rules. The ones about data write only to a database on your own computer.

| Check | What it proves | Last result |
|---|---|:-:|
| `check:credits` | Double clicks, retries and races never overcharge | ✅ 38 of 38 |
| `check:uploads` | Cloudinary refuses unsigned addresses and other users | ✅ 23 of 23 |
| `check:teams` | Work stays inside its team | ✅ 21 of 21 |
| `check:delete` | Deleting removes files and rows, and can stop anywhere | ✅ 18 of 18 |

<sub>Recorded on 1 January 2027, in <a href="prompts/12-profile.md">plan 12</a>.</sub>

## 🎨 Design system

The look is cream paper, ink type, and one yellow for the main action. Every color, font, size and radius is a token in [`app/globals.css`](app/globals.css), and nothing outside that file uses a raw value. Changing one token changes every button that uses it.

![Cream](https://img.shields.io/badge/Cream-FAF6ED-FAF6ED?style=flat-square&labelColor=0B0F1A)
![Ink](https://img.shields.io/badge/Ink-0B0F1A-0B0F1A?style=flat-square&labelColor=565B61)
![Mint](https://img.shields.io/badge/Mint-CDEFE4-CDEFE4?style=flat-square&labelColor=0B0F1A)
![Teal](https://img.shields.io/badge/Teal-6ECFC0-6ECFC0?style=flat-square&labelColor=0B0F1A)
![Brand](https://img.shields.io/badge/Brand-00C3B6-00C3B6?style=flat-square&labelColor=0B0F1A)
![Yellow](https://img.shields.io/badge/Yellow-FFD45C-FFD45C?style=flat-square&labelColor=0B0F1A)

- **Type.** Kode Mono for display and Inter for reading.
- **Components.** They live in [`components/ui/`](components/ui), with hover, pressed, focus, disabled, loading and error states.
- **A page to look at.** `/design-system` shows every component and state. It exists only in development, and a production build leaves it out.
- **Small screens.** The studio becomes two tabs, Chat and Preview, and the chats move into a drawer.

## 🧰 Built with

| | Tool | Used for |
|:-:|---|---|
| ▲ | **Next.js 16** and **React 19** | Pages, server actions, background work after the response, cached page shells |
| 🔷 | **TypeScript** and **zod** | Types inside the app, and checks at every edge of it |
| 🎨 | **Tailwind CSS 4** and **lucide** | Tokens, layout and icons |
| 🐘 | **PostgreSQL** and **Prisma 8** | Data, transactions and migrations |
| 🔐 | **Clerk** | Sign in, teams and subscriptions |
| 🖼️ | **Cloudinary** | AI image generation, private storage, crops and headlines in signed addresses |

## 🚀 Set it up

You need **Node 24** and free accounts at [Clerk](https://dashboard.clerk.com), [Cloudinary](https://console.cloudinary.com) and a Postgres host such as [Prisma Postgres](https://console.prisma.io).

**1. Get the code**

```bash
git clone https://github.com/mohamim360/AD-MAKER.git
cd AD-MAKER
npm install
cp .env.example .env
```

**2. Fill in `.env`**

| Variable | Where to find it |
|---|---|
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` | Clerk, API keys |
| `DATABASE_URL` | Your Postgres host. It starts with `postgres://` |
| `CLOUDINARY_URL` | Cloudinary, Settings, API Keys |

The other four Clerk values in `.env.example` are already right.

**3. Create the tables**

```bash
npx prisma db migrate
npx prisma migration status
```

**4. Prepare Cloudinary**

Activate the **Image Generation** add-on and turn on strict transformations in the security settings. Then create the upload preset, and prove that private files are private:

```bash
npm run setup:cloudinary
npm run check:uploads
```

**5. Prepare Clerk**

- Turn on Organizations, and keep "force organization selection" off.
- In Billing, add the plan `pro` for users and the plan `team` for organizations, at the prices in [`lib/plans.ts`](lib/plans.ts). Give both the features `four_variations` and `full_history`.
- Turn off "Allow users to delete their accounts". The app's own profile page does it, files included.

```bash
npm run check:plans
```

**6. Start it**

```bash
npm run dev
```

Open [localhost:3000](http://localhost:3000) and sign up. For five sample chats, run `npx tsx prisma/seed.ts <your Clerk user id>`. Four of them are older than 30 days, so the Free plan shows only the newest.

> [!NOTE]
> Real ads use Cloudinary image credits. A new ad costs 6 of them and an edit costs 1.

<details>
<summary><b>More commands</b></summary>

<br>

```bash
npm run lint                 # run these three one after another
npm run typecheck
npm run build

npx prisma contract emit     # after a change to prisma/contract.prisma
npx prisma migration plan --name <what>

npm run check:looks          # draw headlines and crops, and save a page to look at
npm run check:provider       # make one real ad, and ask first

# These write test rows, so they refuse any database that isn't on your computer.
# Run `npx prisma db migrate` on it first.
DATABASE_URL=postgres://localhost:5432/admaker npm run check:credits
DATABASE_URL=postgres://localhost:5432/admaker npm run check:teams
DATABASE_URL=postgres://localhost:5432/admaker npm run check:delete
```

</details>

<details>
<summary><b>Putting it on Vercel</b></summary>

<br>

1. Import the repository in Vercel with the Next.js preset and Node 24, and add every variable from `.env.example`.
2. Pick the region closest to the database. Distance costs more than the queries do.
3. Run `npx prisma db migrate` against the production database before the first visit.
4. For real customers, use a Clerk production instance with your own domain and your own Stripe account.

An ad is finished after the response was sent, so the studio's pages ask for functions that may run for 120 seconds.

</details>

## 🗂 Where things are

```text
app/            pages, server actions and the two polling routes
components/ui/  the design system
lib/auth.ts     who is asking, and which space is open
lib/data/       every query, always filtered by the space
lib/jobs/       making ads, and deleting for good
lib/cloudinary/ every call to Cloudinary, and every signed address
lib/actions/    the model, the cost and the instructions of each tool
prisma/         the contract, the client and the sample chats
migrations/     committed, and never edited once applied
scripts/        the checks that try to break the rules
prompts/        one plan per feature, with what it taught me
```

## 🧠 What I learned

- **Charge first, and refund on failure.** When the charge and the job are one transaction, ten sends at once can't spend the same credit.
- **Choose the address before asking for the file.** A server that dies then loses nothing, because the next one knows where to look.
- **Look, then create, is two steps.** Two teammates can both look and find nothing. One statement that does both leaves no gap.
- **Take locks in one order.** Two saves that lock the same rows in a different order wait for each other forever. I hit that deadlock, and a test now guards against it.
- **A check that never failed proves nothing.** I broke the code on purpose to see each important check go red first.
- **"It answered 200" doesn't mean it is right.** Every check was green while a headline was cut off. Only looking at the picture showed it.
- **Delete the thing that lets you try again last.** Then every failure leaves a way back.
- **Whose it is and who did it are two questions.** Giving each its own column turned teams into one filter.

Every plan in [`prompts/`](prompts/README.md) ends with its own list.

### What helped me build it

- **A plan before the code.** Each of the 12 features has a written plan with its decisions, failure cases and cost. I approved each one before it was built.
- **An AI pair with rules.** I built this with Claude Code. [`AGENTS.md`](AGENTS.md) holds the decisions and the ten rules that may never break, so each session started from the same facts.
- **The docs of the exact versions.** Next.js 16 and Prisma 8 changed a lot, and older answers were often wrong.
- **Small real tests before big designs.** Five cheap tests showed that an effect I had planned on deleted the product from the picture.

### What this project shows

| Skill | Where to look |
|---|---|
| **Concurrency and money** | Transactions, idempotent jobs, refunds and a deadlock that was found and fixed |
| **Security** | Checks at every entry point, signed uploads, private files, and strangers who get a 404 |
| **Data modeling** | Six tables, composite foreign keys, check constraints and four careful migrations |
| **Working with slow, paid AI** | Jobs that survive a restart, a deadline, and a clear cost for each button |
| **Frontend craft** | A token based design system, responsive pages, and every loading, empty and error state |
| **Product thinking** | Plans, teams, limits and deletion that fit together |

## 🛣 What's next

- [ ] A scheduled sweep for stuck jobs and leftover files. Today the next visit to the chat finishes a stuck ad.
- [ ] A check that every credit used still matches its jobs, run on the live data
- [ ] HD downloads
- [ ] A home page

---

<div align="center">

[Live site](https://ad-maker-seven.vercel.app) · Built by [@mohamim360](https://github.com/mohamim360)

</div>

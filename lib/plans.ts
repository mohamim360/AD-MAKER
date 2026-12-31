/*
 * What each plan costs and includes, written only here. The pricing page shows it, and
 * billing will enforce it. Until then everyone has `UNTIL_BILLING` in `lib/data/ledger.ts`.
 */

export type Plan = {
  name: string;
  /** One sentence for the plan's card. */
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
  /** Without it, older chats are hidden and not deleted. */
  fullHistory: boolean;
};

export const PLANS = {
  free: {
    name: "Free",
    summary: "Try AdMaker and create stunning ads.",
    price: 0,
    generations: 10,
    variations: 2,
    people: 1,
    hdDownload: false,
    fullHistory: false,
  },
  pro: {
    name: "Pro",
    summary: "Unlock the full power of AdMaker for creators and businesses.",
    price: 19,
    generations: 200,
    variations: 4,
    people: 1,
    hdDownload: true,
    fullHistory: true,
  },
  team: {
    name: "Team",
    summary: "One pool of generations for your whole team.",
    price: 49,
    generations: 600,
    variations: 4,
    people: 5,
    hdDownload: true,
    fullHistory: true,
  },
} as const satisfies Record<string, Plan>;

export type PlanKey = keyof typeof PLANS;

/*
 * What each plan costs and includes, written only here. The pricing page shows it, and
 * `lib/entitlements.ts` enforces it. Clerk has its own copy of the prices, and
 * `npm run check:plans` compares the two.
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
  /** Not built yet, so the cards say "coming soon". */
  hdDownload: boolean;
  /** How many days back chats are shown, or null for all. Older ones are hidden, not deleted. */
  historyDays: number | null;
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
    historyDays: 30,
  },
  pro: {
    name: "Pro",
    summary: "Unlock the full power of AdMaker for creators and businesses.",
    price: 19,
    generations: 200,
    variations: 4,
    people: 1,
    hdDownload: true,
    historyDays: null,
  },
  team: {
    name: "Team",
    summary: "One pool of generations for your whole team.",
    price: 49,
    generations: 600,
    variations: 4,
    people: 5,
    hdDownload: true,
    historyDays: null,
  },
} as const satisfies Record<string, Plan>;

export type PlanKey = keyof typeof PLANS;

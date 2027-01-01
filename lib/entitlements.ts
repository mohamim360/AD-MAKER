import { type Plan, type PlanKey, PLANS } from "./plans";

/*
 * What the open space may do. This is the only code that knows how plans and features are
 * called in Clerk. It reads them from the signed session, and everything else asks here.
 *
 * It has no server code, so a page can also notice that its own plan changed. Only the
 * server's answer counts.
 */

/** The plans that cost money, with who pays. Their names here are their names in Clerk. */
export const payers = { pro: "user", team: "org" } as const;
export type PaidPlan = keyof typeof payers;

const FOUR_VARIATIONS = "four_variations";
const FULL_HISTORY = "full_history";

/** The features a plan must have in Clerk. */
export function featuresOf(plan: Plan): string[] {
  return [
    ...(plan.variations > PLANS.free.variations ? [FOUR_VARIATIONS] : []),
    ...(plan.historyDays === null ? [FULL_HISTORY] : []),
  ];
}

export type Allowed = {
  /** Null for a team without a plan, which can't make ads. */
  plan: PlanKey | null;
  /** A month, shared by everyone in the space. */
  generations: number;
  /** The most ads one prompt can make. */
  variations: number;
  /** How many days back chats are shown, or null for all. */
  historyDays: number | null;
};

type Session = {
  orgId?: string | null;
  has: (what: { plan: string } | { feature: string }) => boolean;
};

/**
 * Every question names its kind, `user:` or `org:`. Without it, Clerk also says yes when a
 * plan or feature of the other kind has the same name.
 */
export function allowedFor({ orgId, has }: Session): Allowed {
  const kind = orgId ? "org" : "user";
  const can = (feature: string) => has({ feature: `${kind}:${feature}` });

  let plan: PlanKey | null;
  if (orgId) plan = has({ plan: "org:team" }) ? "team" : null;
  else plan = has({ plan: "user:pro" }) ? "pro" : "free";

  const limits = PLANS[plan ?? "free"];
  return {
    plan,
    generations: plan ? limits.generations : 0,
    variations: can(FOUR_VARIATIONS) ? limits.variations : PLANS.free.variations,
    historyDays: can(FULL_HISTORY) ? null : PLANS.free.historyDays,
  };
}

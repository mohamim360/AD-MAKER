import "server-only";
import { cacheLife } from "next/cache";
import { z } from "zod";
import { featuresOf, type PaidPlan, payers } from "@/lib/entitlements";
import { PLANS } from "@/lib/plans";

/*
 * The plans as they are in Clerk. Its checkout needs Clerk's own id for a plan, which is
 * different in every Clerk app. Clerk also has its own copy of each price, so a plan can only
 * be bought while that copy agrees with `lib/plans.ts`.
 *
 * It asks Clerk's API itself and not through `clerkClient()`, because that one reads the
 * request, which a cached function can't, and it doesn't load in `npm run check:plans`.
 */

const PLANS_URL = "https://api.clerk.com/v1/billing/plans";
/** The version that the installed `@clerk/backend` uses. */
const API_VERSION = "2026-05-12";
const TIMEOUT_MS = 3_000;

const answerSchema = z.object({
  data: z.array(
    z.object({
      id: z.string(),
      slug: z.string(),
      is_recurring: z.boolean(),
      free_trial_enabled: z.boolean(),
      fee: z.object({ amount: z.number(), currency: z.string() }).nullable(),
      annual_fee: z.object({ amount: z.number() }).nullable(),
      features: z.array(z.object({ slug: z.string() })),
    }),
  ),
});

async function askClerk(payer: "user" | "org") {
  const response = await fetch(`${PLANS_URL}?payer_type=${payer}&limit=100`, {
    headers: {
      Authorization: `Bearer ${process.env.CLERK_SECRET_KEY}`,
      "Clerk-API-Version": API_VERSION,
    },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`status ${response.status}`);
  return answerSchema.parse(await response.json()).data;
}

const list = (slugs: string[]) => [...slugs].sort().join(", ") || "none";

/** The plan's id in Clerk, and everything about it that differs from `lib/plans.ts`. */
export async function comparePlan(key: PaidPlan): Promise<{ id: string; problems: string[] }> {
  const plan = PLANS[key];
  const found = (await askClerk(payers[key])).find(({ slug }) => slug === key);
  if (!found) return { id: "", problems: ["it isn’t in Clerk"] };

  const cents = found.fee?.amount ?? 0;
  const has = list(found.features.map(({ slug }) => slug));
  const needs = list(featuresOf(plan));
  const problems: string[] = [];
  if (cents !== plan.price * 100) problems.push(`it costs $${cents / 100} and not $${plan.price}`);
  if (found.fee?.currency !== "USD") problems.push("it isn’t in US dollars");
  if (!found.is_recurring) problems.push("it isn’t monthly");
  if (found.annual_fee?.amount) problems.push("it has a yearly price");
  if (found.free_trial_enabled) problems.push("it has a free trial");
  if (has !== needs) problems.push(`its features are ${has} and not ${needs}`);
  return { id: found.id, problems };
}

async function cachedPlan(key: PaidPlan) {
  "use cache";
  cacheLife("hours");
  return comparePlan(key);
}

/** What the checkout needs to sell a plan, or null when it can't be sold right now. */
export async function planIdOf(key: PaidPlan): Promise<string | null> {
  try {
    const { id, problems } = await cachedPlan(key);
    if (!problems.length) return id;
    console.error(`${PLANS[key].name} can't be bought, because ${problems.join(", ")}.`);
  } catch (problem) {
    const reason = problem instanceof Error ? problem.message : "unknown error";
    console.error(`Clerk didn't list its plans: ${reason}`);
  }
  return null;
}

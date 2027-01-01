/*
 * Compares the plans in Clerk with `lib/plans.ts`: the price, the payer and the features.
 *
 *   npm run check:plans
 *
 * It only reads, and it is free. Run it after every change of a plan, here or in Clerk.
 */
import "dotenv/config";
import { comparePlan } from "@/lib/clerk/plans";
import { type PaidPlan, payers } from "@/lib/entitlements";
import { PLANS } from "@/lib/plans";

async function main() {
  for (const key of Object.keys(payers) as PaidPlan[]) {
    const { name, price } = PLANS[key];
    const { problems } = await comparePlan(key);
    if (problems.length) process.exitCode = 1;
    console.log(problems.length ? `❌ ${name}: ${problems.join(", ")}` : `✅ ${name}: $${price} a month`);
  }
}

main().catch((problem) => {
  console.error(problem instanceof Error ? problem.message : problem);
  process.exitCode = 1;
});

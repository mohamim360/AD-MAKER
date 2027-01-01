import "server-only";
import { isClerkAPIResponseError } from "@clerk/nextjs/errors";
import { clerkClient } from "@clerk/nextjs/server";
import { z } from "zod";
import type { Step } from "@/lib/jobs/delete-account";
import { withTimeout } from "@/lib/with-timeout";

/*
 * What happens in Clerk when someone deletes their account. This is the only file that deletes
 * something there. Every step can run again, because what is gone already counts as done.
 */

const TIMEOUT_MS = 5_000;
const ADMIN = "org:admin";
/** The most Clerk gives in one answer. */
const PAGE = 100;

type Client = Awaited<ReturnType<typeof clerkClient>>;

/** Null when Clerk says it isn't there. */
async function orGone<Answer>(call: Promise<Answer>): Promise<Answer | null> {
  try {
    return await withTimeout(call, TIMEOUT_MS);
  } catch (problem) {
    if (!isClerkAPIResponseError(problem)) throw problem;
    if (problem.status === 404) return null;
    // Clerk's errors have no message of their own.
    throw new Error(`Clerk answered ${problem.errors[0]?.code ?? problem.status}`);
  }
}

export type Team = { id: string; name: string };

const teamsSchema = z.array(
  z.object({ role: z.string(), organization: z.object({ id: z.string(), name: z.string() }) }),
);
const peopleSchema = z.array(
  z.object({ role: z.string(), publicUserData: z.object({ userId: z.string() }) }),
);

/** Someone who is gone already has no teams, so a last step without an answer can run again. */
async function teamsOf({ users }: Client, userId: string) {
  const teams: z.infer<typeof teamsSchema> = [];
  let isLast: boolean;
  do {
    const answer = await orGone(
      users.getOrganizationMembershipList({ userId, limit: PAGE, offset: teams.length }),
    );
    const page = teamsSchema.parse(answer?.data ?? []);
    teams.push(...page);
    isLast = page.length < PAGE;
  } while (!isLast);
  return teams;
}

/**
 * The teams that matter when this person leaves. They are the only admin of the `blocking`
 * ones, where others would be left without one. Nobody else is in the `alone` ones.
 */
export async function teamsToLeave(userId: string): Promise<{ blocking: Team[]; alone: Team[] }> {
  const client = await clerkClient();
  const blocking: Team[] = [];
  const alone: Team[] = [];
  await Promise.all(
    (await teamsOf(client, userId)).map(async ({ role, organization: { id, name } }) => {
      const answer = await orGone(
        client.organizations.getOrganizationMembershipList({ organizationId: id, limit: PAGE }),
      );
      // Deleted a moment ago, by another tab.
      if (!answer) return;
      const others = peopleSchema
        .parse(answer.data)
        .filter(({ publicUserData }) => publicUserData.userId !== userId);
      if (!others.length) alone.push({ id, name });
      else if (role === ADMIN && !others.some((other) => other.role === ADMIN)) {
        blocking.push({ id, name });
      }
    }),
  );
  return { blocking, alone };
}

type Payer = { userId: string } | { teamId: string };

const itemsSchema = z.array(
  z.object({
    id: z.string(),
    endedAt: z.number().nullish(),
    plan: z.object({ hasBaseFee: z.boolean() }).nullable(),
  }),
);

/** What a person or a team pays for now. Clerk's free plans are left out. */
async function paidItems({ billing }: Client, payer: Payer): Promise<string[]> {
  const answer = await orGone(
    "userId" in payer
      ? billing.getUserBillingSubscription(payer.userId)
      : billing.getOrganizationBillingSubscription(payer.teamId),
  );
  return itemsSchema
    .parse(answer?.subscriptionItems ?? [])
    .filter(({ plan, endedAt }) => plan?.hasBaseFee && !endedAt)
    .map(({ id }) => id);
}

export async function isPaying(payer: Payer): Promise<boolean> {
  return (await paidItems(await clerkClient(), payer)).length > 0;
}

/** Ends what a person or a team pays for, now and without money back. */
async function endPlan(client: Client, payer: Payer) {
  for (const id of await paidItems(client, payer)) {
    await orGone(client.billing.cancelSubscriptionItem(id, { endNow: true }));
  }
}

/** The login goes last, because without it nobody could try the other steps again. */
export const clerkSteps: Step[] = [
  {
    name: "teams",
    run: async ({ teamIds }) => {
      const client = await clerkClient();
      for (const teamId of teamIds) {
        await endPlan(client, { teamId });
        await orGone(client.organizations.deleteOrganization(teamId));
      }
    },
  },
  {
    name: "plan",
    run: async ({ userId }) => endPlan(await clerkClient(), { userId }),
  },
  {
    name: "login",
    run: async ({ userId }) => {
      const { users } = await clerkClient();
      await orGone(users.deleteUser(userId));
    },
  },
];

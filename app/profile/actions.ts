"use server";

import { reverificationError } from "@clerk/nextjs/server";
import { z } from "zod";
import { isRecentSignIn, recentSignIn, requireUserId } from "@/lib/auth";
import { clerkSteps, isPaying, type Team, teamsToLeave } from "@/lib/clerk/leaving";
import { isLeaving } from "@/lib/data/deleting";
import { dataSteps, runSteps, Stopped } from "@/lib/jobs/delete-account";
import { DELETE_WORD } from "./_parts/delete-word";

/** No new group of chats is started after it. The page gives the action 120 s. */
const WORK_MS = 90_000;

const deleteAccountSchema = z.object({
  word: z.literal(DELETE_WORD, `Type ${DELETE_WORD} to confirm.`),
  /** The teams that the page said are deleted too. They are only compared, never deleted. */
  teamIds: z.array(z.string().max(64)).max(100),
});

const noAnswer = "We can’t look at your account right now. Nothing was deleted. Try again.";

export type AccountCheck = {
  /** Teams with other people in them, where nobody else is an admin. */
  blocking: Team[];
  /** Teams that nobody else is in. They are deleted too. */
  alone: (Team & { isPaid: boolean })[];
  /** True when this person pays for a plan of their own. */
  isPaid: boolean;
};

/** What happens if this person deletes their account now. Changes nothing. */
export async function checkAccount(): Promise<AccountCheck | { error: string }> {
  const userId = await requireUserId();
  try {
    const { blocking, alone } = await teamsToLeave(userId);
    const [isPaid, ...paidTeams] = await Promise.all([
      isPaying({ userId }),
      ...alone.map(({ id }) => isPaying({ teamId: id })),
    ]);
    return {
      blocking,
      alone: alone.map((team, index) => ({ ...team, isPaid: paidTeams[index] })),
      isPaid,
    };
  } catch (problem) {
    console.error("The teams could not be read:", reasonOf(problem));
    return { error: noAnswer };
  }
}

const reasonOf = (problem: unknown) =>
  problem instanceof Error ? problem.message : "unknown error";

/**
 * Deletes the caller's account, the login last. After a failure it can simply be called again,
 * and goes on with what is left. Without an error everything is gone.
 */
export async function deleteAccount(input: { word: string; teamIds: string[] }) {
  const userId = await requireUserId();
  const parsed = deleteAccountSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (!(await isRecentSignIn())) return reverificationError(recentSignIn);

  let teams: Awaited<ReturnType<typeof teamsToLeave>>;
  try {
    teams = await teamsToLeave(userId);
  } catch (problem) {
    console.error("The teams could not be read:", reasonOf(problem));
    return { error: noAnswer };
  }
  if (teams.blocking.length) {
    const names = teams.blocking.map(({ name }) => name).join(", ");
    return { error: `You’re the only admin of ${names}. Make someone else an admin first.` };
  }
  // A named team can be gone, because an earlier try got that far. An unnamed one can't go.
  const teamIds = teams.alone.map(({ id }) => id);
  if (!teamIds.every((id) => parsed.data.teamIds.includes(id))) {
    return { error: "Your teams changed. Close this and open it again." };
  }

  try {
    await runSteps([...dataSteps, ...clerkSteps], {
      userId,
      teamIds,
      deadline: Date.now() + WORK_MS,
    });
    return { error: null };
  } catch (problem) {
    if (problem instanceof Stopped) return { error: problem.message };
    const hasStarted = await isLeaving(userId).catch(() => true);
    return {
      error: hasStarted
        ? "Your account is partly deleted. Try again to finish."
        : "That didn’t work, and nothing was deleted. Try again.",
    };
  }
}

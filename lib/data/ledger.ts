import "server-only";
import { db, type Tx } from "@/prisma/db";

/*
 * Saves that cost credits. A charge and the rows it pays for are one transaction, so
 * either both exist or neither does. The rules are in `docs/data-model.md`.
 */

/** The same for everyone, until the billing plan reads them from the user's plan. */
export const UNTIL_BILLING = { credits: 200, variations: 2 };

/** The first day of a month in UTC, the way `Usage.month` is saved. */
export function monthOf(date: Date) {
  return `${date.toISOString().slice(0, 7)}-01`;
}

export type SaveProblem =
  | { problem: "no chat" | "no photo" | "no ad" | "sample ad" | "photo used" | "account deleted" }
  | { problem: "no credits"; needed: number; left: number };

/** Thrown inside a save to undo all of it. */
export class Refused extends Error {
  constructor(readonly answer: SaveProblem) {
    super(answer.problem);
  }
}

const UNIQUE_VIOLATION = "23505";

/**
 * Runs one save for a user, all of it or none. The user's row is added if it is missing,
 * and locked, so one user's saves run one after the other and an account can't be deleted
 * halfway. A repeat breaks a unique rule, and then `earlier` says what the first one made.
 */
export async function saveOnce<Saved extends object>(
  userId: string,
  save: (tx: Tx) => Promise<Saved>,
  earlier: () => Promise<Saved | SaveProblem>,
): Promise<Saved | SaveProblem> {
  try {
    return await db.transaction(async (tx) => {
      const user = await tx.orm.public.User.upsert({
        create: { id: userId },
        update: { id: userId },
      });
      if (user.deletedAt) throw new Refused({ problem: "account deleted" });
      return save(tx);
    });
  } catch (error) {
    if (error instanceof Refused) return error.answer;
    if ((error as { sqlState?: string }).sqlState !== UNIQUE_VIOLATION) throw error;
    return earlier();
  }
}

/** Takes credits from this month, or refuses the whole save. Returns the month that paid. */
export async function charge(tx: Tx, userId: string, cost: number): Promise<string> {
  const { Usage } = tx.orm.public;
  const month = monthOf(new Date());
  const limit = UNTIL_BILLING.credits;
  // One statement checks the limit and adds, so nothing can slip in between.
  const charged = await Usage.where({ userId, month })
    .where((usage) => usage.used.lte(limit - cost))
    .updateAndCount((usage, { fns }) => ({ used: fns.add(usage.used, cost) }));
  if (charged) return month;

  const usage = await Usage.where({ userId, month }).first();
  if (usage || cost > limit) {
    const left = Math.max(0, limit - (usage?.used ?? 0));
    throw new Refused({ problem: "no credits", needed: cost, left });
  }
  await Usage.create({ userId, month, used: cost });
  return month;
}

/** Gives credits back to the month that paid them. */
export async function refund(tx: Tx, userId: string, month: string, cost: number) {
  await tx.orm.public.Usage.where({ userId, month }).updateAndCount((usage, { fns }) => ({
    used: fns.add(usage.used, -cost),
  }));
}

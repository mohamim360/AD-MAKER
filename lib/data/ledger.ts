import "server-only";
import type { Caller } from "@/lib/auth";
import { db, type Tx } from "@/prisma/db";

/*
 * Saves that cost credits. One credit is one generation. A charge and the rows it pays for
 * are one transaction, so either both exist or neither does. The open space pays, and its
 * limit comes from the same session as its id. The rules are in `docs/data-model.md`.
 */

/** The first day of a month in UTC, the way `Usage.month` is saved. */
export function monthOf(date: Date) {
  return `${date.toISOString().slice(0, 7)}-01`;
}

/** The first day of the next month, which is when the limit starts again. */
export function nextMonth(date: Date) {
  return monthOf(new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1)));
}

export type SaveProblem =
  | { problem: "no chat" | "no photo" | "no ad" | "sample ad" | "photo used" | "account deleted" }
  | { problem: "no plan" }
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

/**
 * Takes credits from the open space's month, or refuses the whole save. Every save locks the
 * month last, so nobody who holds it waits for an ad that someone else holds.
 */
export async function charge(
  tx: Tx,
  { workspaceId, allowed }: Caller,
  month: string,
  cost: number,
) {
  if (!allowed.plan) throw new Refused({ problem: "no plan" });
  const { Usage } = tx.orm.public;
  const limit = allowed.generations;
  // Teammates can make the month's first ads at the same moment. Adding the row and locking it
  // is one statement, so none of them can find it missing and add it twice.
  const { used } = await Usage.upsert({
    create: { workspaceId, month, used: 0 },
    update: { workspaceId },
  });
  // One statement checks the limit and adds, so nothing can slip in between.
  const charged = await Usage.where({ workspaceId, month })
    .where((usage) => usage.used.lte(limit - cost))
    .updateAndCount((usage, { fns }) => ({ used: fns.add(usage.used, cost) }));
  if (!charged) {
    throw new Refused({ problem: "no credits", needed: cost, left: Math.max(0, limit - used) });
  }
}

/** Gives credits back to the space and the month that paid them, whatever its plan is now. */
export async function refund(tx: Tx, workspaceId: string, month: string, cost: number) {
  await tx.orm.public.Usage.where({ workspaceId, month }).updateAndCount((usage, { fns }) => ({
    used: fns.add(usage.used, -cost),
  }));
}

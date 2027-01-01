import "server-only";
import type { Caller } from "@/lib/auth";
import type { Tx } from "@/prisma/db";

/*
 * Which chats a space shows. Every read and every write that continues a chat starts here, so
 * a hidden chat can't be reached by its link either. Jobs and deleting don't, because an ad
 * always finishes and an old chat can always be deleted.
 */

const DAY_MS = 86_400_000;

/** Chats without a message since then are hidden, or null when the plan shows all of them. */
export function shownSince({ allowed }: Caller): Date | null {
  return allowed.historyDays === null
    ? null
    : new Date(Date.now() - allowed.historyDays * DAY_MS);
}

/** The open space's chats, without deleted ones and ones that are older than its plan shows. */
export function visibleChats(orm: Tx["orm"], caller: Caller) {
  const { workspaceId } = caller;
  const chats = orm.public.Chat.where({ workspaceId, deletedAt: null });
  const since = shownSince(caller);
  return since ? chats.where((chat) => chat.lastMessageAt.gte(since)) : chats;
}

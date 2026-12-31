import "server-only";
import { clerkClient } from "@clerk/nextjs/server";
import { z } from "zod";
import type { Caller } from "@/lib/auth";
import type { Chat, People } from "@/lib/data/types";
import { withTimeout } from "@/lib/with-timeout";

/*
 * Who sent the prompts in a team chat. Clerk owns names and photos, so they are asked for on
 * every read and never saved. A chat without names is better than no chat, so nothing here
 * can fail a page.
 */

const TIMEOUT_MS = 3_000;
/** The most ids Clerk takes in one call. A team has far fewer people. */
const MAX_IDS = 100;

const usersSchema = z.array(
  z.object({
    id: z.string(),
    firstName: z.string().nullable(),
    lastName: z.string().nullable(),
    hasImage: z.boolean(),
    imageUrl: z.string(),
    primaryEmailAddress: z.object({ emailAddress: z.string() }).nullable(),
  }),
);

type ClerkUser = z.infer<typeof usersSchema>[number];

async function askClerk(ids: string[]): Promise<ClerkUser[]> {
  const { users } = await clerkClient();
  const { data } = await withTimeout(
    users.getUserList({ userId: ids, limit: ids.length }),
    TIMEOUT_MS,
  );
  return usersSchema.parse(data);
}

function nameOf({ firstName, lastName, primaryEmailAddress }: ClerkUser) {
  const name = [firstName, lastName].filter(Boolean).join(" ").trim();
  return name || primaryEmailAddress?.emailAddress.split("@")[0] || "Teammate";
}

/** The senders of a chat by user id, or null for a personal chat, which has only one. */
export async function sendersOf(
  { userId, workspaceId }: Caller,
  messages: Chat["messages"],
): Promise<People | null> {
  if (workspaceId === userId) return null;
  const senders = new Set(messages.flatMap(({ senderId }) => senderId ?? []));
  const ids = [...senders].slice(0, MAX_IDS);
  if (!ids.length) return {};

  let missing = "Former teammate";
  const users = await askClerk(ids).catch((problem) => {
    console.error("Clerk didn’t name the senders:", problem instanceof Error ? problem.message : "unknown error");
    missing = "Teammate";
    return [];
  });
  const found = new Map(users.map((user) => [user.id, user]));
  return Object.fromEntries(
    ids.map((id) => {
      const user = found.get(id);
      const name = user ? nameOf(user) : missing;
      return [id, { name, photoUrl: user?.hasImage ? user.imageUrl : null, isYou: id === userId }];
    }),
  );
}

import "server-only";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { sampleUserId } from "./data/sample/seed";

/**
 * The id of the signed in user. Call it on the first line of every page,
 * route handler and server action.
 *
 * There is no sign in yet, so this returns the sample user, and only in
 * development. The sample store is shared by every visitor, so production
 * answers "not found". Clerk replaces the body of this function.
 */
export async function requireUserId(): Promise<string> {
  await connection();
  if (process.env.NODE_ENV !== "development") notFound();
  return sampleUserId;
}

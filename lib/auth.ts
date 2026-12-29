import "server-only";
import { auth } from "@clerk/nextjs/server";
import { notFound } from "next/navigation";

/**
 * The id of the signed in user. Call it on the first line of every page,
 * layout and server action. Signed out visitors go to sign in, and come back
 * to the same page afterwards.
 *
 * `proxy.ts` turns most of them away earlier, but only to save time. This is
 * the check that protects data.
 */
export async function requireUserId(): Promise<string> {
  const { userId, redirectToSignIn } = await auth();
  return userId ?? redirectToSignIn();
}

/**
 * The same check for route handlers. They answer "not found", because a
 * redirect would hand the sign in page to code that expects data.
 */
export async function requireApiUserId(): Promise<string> {
  const { userId } = await auth();
  return userId ?? notFound();
}

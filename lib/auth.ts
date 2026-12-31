import "server-only";
import { auth } from "@clerk/nextjs/server";
import { notFound } from "next/navigation";

/**
 * Who is asking, and whose work is open. Both come from the session, never from the browser.
 *
 * `workspaceId` owns the data: the open team's id, or the person's own id when no team is
 * open. `userId` is the person, who also pays. Reads and writes filter by `workspaceId`.
 */
export type Caller = { userId: string; workspaceId: string; isAdmin: boolean };

type Session = { userId: string; orgId?: string | null; orgRole?: string | null };

function toCaller({ userId, orgId, orgRole }: Session): Caller {
  return { userId, workspaceId: orgId ?? userId, isAdmin: orgRole === "org:admin" };
}

/**
 * Who is asking. Call it on the first line of every page, layout and server action that
 * touches data. Signed out visitors go to sign in, and come back to the same page
 * afterwards.
 *
 * `proxy.ts` turns most of them away earlier, but only to save time. This is
 * the check that protects data.
 */
export async function requireCaller(): Promise<Caller> {
  const session = await auth();
  return session.userId ? toCaller(session) : session.redirectToSignIn();
}

/**
 * Who is asking, or null when signed out. Only for pages that are open to everyone, to show
 * a signed in person more. It turns nobody away, so it protects nothing.
 */
export async function findCaller(): Promise<Caller | null> {
  const session = await auth();
  return session.userId ? toCaller(session) : null;
}

/** The same check where only the person matters, and no team. */
export async function requireUserId(): Promise<string> {
  return (await requireCaller()).userId;
}

/**
 * The same check for route handlers. They answer "not found", because a
 * redirect would hand the sign in page to code that expects data.
 */
export async function requireApiCaller(): Promise<Caller> {
  const session = await auth();
  return session.userId ? toCaller(session) : notFound();
}

import "server-only";
import { auth } from "@clerk/nextjs/server";
import { notFound } from "next/navigation";
import { type Allowed, allowedFor } from "@/lib/entitlements";

/**
 * Who is asking, whose work is open, and what that space may do. All of it comes from one
 * signed session and never from the browser, so a limit can't belong to another space.
 *
 * `workspaceId` owns the data and pays: the open team's id, or the person's own id when no
 * team is open. `userId` is the person. Reads and writes filter by `workspaceId`.
 *
 * The session is at most 60 seconds old. So is its answer about a plan that just ended.
 */
export type Caller = {
  userId: string;
  workspaceId: string;
  isAdmin: boolean;
  allowed: Allowed;
};

type Session = Parameters<typeof allowedFor>[0] & { userId: string; orgRole?: string | null };

function toCaller(session: Session): Caller {
  const { userId, orgId, orgRole } = session;
  return {
    userId,
    workspaceId: orgId ?? userId,
    isAdmin: orgRole === "org:admin",
    allowed: allowedFor(session),
  };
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

/** How long ago someone may have signed in before they do something that can't be undone. */
export const recentSignIn = { level: "first_factor", afterMinutes: 10 } as const;

/** False asks for `reverificationError(recentSignIn)`, and Clerk then asks who it is. */
export async function isRecentSignIn(): Promise<boolean> {
  const { has } = await auth();
  return has({ reverification: recentSignIn });
}

/**
 * The same check for route handlers. They answer "not found", because a
 * redirect would hand the sign in page to code that expects data.
 */
export async function requireApiCaller(): Promise<Caller> {
  const session = await auth();
  return session.userId ? toCaller(session) : notFound();
}

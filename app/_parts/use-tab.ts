"use client";

import { useAuth, useClerk } from "@clerk/nextjs";
import { isClerkAPIResponseError } from "@clerk/nextjs/errors";
import { useCallback } from "react";
import { allowedFor } from "@/lib/entitlements";

/*
 * Every browser tab has its own open team, but they share one session cookie, and it follows
 * the tab with the focus. So requests from a tab in the background carry the tab's own
 * token, and a page is only drawn again once its tab has the focus.
 */

const TIMEOUT_MS = 10_000;
/** Clerk needs a moment to write the cookie of the tab that just got the focus. */
const COOKIE_MS = 500;

/** Clerk gives no token for a team that this person was taken out of. */
function isOutOfTeam(problem: unknown) {
  return (
    isClerkAPIResponseError(problem) &&
    problem.errors.some(({ code }) => code === "organization_not_found_or_unauthorized")
  );
}

/**
 * The space that is open in this tab and its plan, or null while Clerk loads or switches.
 * The plan follows the tab's token, which Clerk renews every minute.
 */
export function useTab() {
  const { isLoaded, userId, orgId, has, getToken } = useAuth();
  const clerk = useClerk();

  const ask = useCallback(
    async (path: string, signal: AbortSignal) => {
      let token: string | null;
      try {
        token = await getToken();
      } catch (problem) {
        if (!isOutOfTeam(problem)) throw problem;
        // Back to personal, and to the browser everything in the team is gone.
        clerk.setActive({ organization: null }).catch(() => {});
        return new Response(null, { status: 404 });
      }
      if (!token) throw new Error("No session");
      return fetch(path, {
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)]),
      });
    },
    [getToken, clerk],
  );

  if (!isLoaded || !userId) return { workspaceId: null, plan: null, ask };
  return { workspaceId: orgId ?? userId, plan: allowedFor({ orgId, has }).plan, ask };
}

/** Runs now, or soon after this tab gets the focus. Returns a way to call it off. */
export function whenFocused(run: () => void) {
  if (document.hasFocus()) {
    run();
    return () => {};
  }
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  window.addEventListener(
    "focus",
    () => {
      timer = setTimeout(run, COOKIE_MS);
    },
    { once: true, signal: controller.signal },
  );
  return () => {
    controller.abort();
    clearTimeout(timer);
  };
}

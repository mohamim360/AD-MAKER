"use client";

import { useAuth } from "@clerk/nextjs";
import { useCallback } from "react";

/*
 * Every browser tab has its own open team, but they share one session cookie, and it follows
 * the tab with the focus. So requests from a tab in the background carry the tab's own
 * token, and a page is only drawn again once its tab has the focus.
 */

const TIMEOUT_MS = 10_000;
/** Clerk needs a moment to write the cookie of the tab that just got the focus. */
const COOKIE_MS = 500;

/** The space that is open in this tab, or null while Clerk loads or switches. */
export function useTab() {
  const { isLoaded, userId, orgId, getToken } = useAuth();

  const ask = useCallback(
    async (path: string, signal: AbortSignal) => {
      const token = await getToken();
      if (!token) throw new Error("No session");
      return fetch(path, {
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)]),
      });
    },
    [getToken],
  );

  return { workspaceId: isLoaded && userId ? (orgId ?? userId) : null, ask };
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

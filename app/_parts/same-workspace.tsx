"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useTab, whenFocused } from "./use-tab";

/** The menu draws the page again by itself, so give it this long to finish. */
const SWITCH_MS = 2_000;

/**
 * Shows nothing. When the server drew another space than the one open in this tab, because
 * another tab switched in between, it draws the page once more. The layout and each page
 * need their own, because they are drawn at different moments.
 */
export function SameWorkspace({ workspaceId }: { workspaceId: string }) {
  const router = useRouter();
  const tab = useTab().workspaceId;
  const differs = tab !== null && tab !== workspaceId;

  useEffect(() => {
    if (!differs) return;
    let callOff = () => {};
    const timer = setTimeout(() => {
      callOff = whenFocused(() => router.refresh());
    }, SWITCH_MS);
    return () => {
      clearTimeout(timer);
      callOff();
    };
  }, [differs, router]);

  return null;
}

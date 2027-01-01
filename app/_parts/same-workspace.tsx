"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import type { PlanKey } from "@/lib/plans";
import { useTab, whenFocused } from "./use-tab";

/** The menu draws the page again by itself, so give it this long to finish. */
const SWITCH_MS = 2_000;

/**
 * Shows nothing. It draws the page once more when the server drew another space than the one
 * open in this tab, because another tab switched in between, or when the space's plan
 * changed since. The layout and each page need their own, because they are drawn at
 * different moments.
 */
export function SameWorkspace({ workspaceId, plan }: { workspaceId: string; plan: PlanKey | null }) {
  const router = useRouter();
  const tab = useTab();
  const differs =
    tab.workspaceId !== null && (tab.workspaceId !== workspaceId || tab.plan !== plan);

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

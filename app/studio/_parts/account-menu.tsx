"use client";

import { UNSAFE_PortalProvider, UserButton } from "@clerk/nextjs";
import { ChevronsUpDown } from "lucide-react";
import { useRef } from "react";
import { cx } from "@/components/ui/cx";
import { menuLook } from "@/lib/clerk/look";

/** Who is signed in. Opens Clerk's menu with Manage account and Sign out. */
export function AccountMenu({ className }: { className?: string }) {
  const row = useRef<HTMLDivElement>(null);
  return (
    <div ref={row} className={cx("relative shrink-0", className)}>
      {/*
       * Clerk opens its menu and the account window at the end of the page. Nothing there
       * can be clicked while the phone drawer is open, so inside the drawer they open in it.
       */}
      <UNSAFE_PortalProvider getContainer={() => row.current?.closest("dialog") ?? null}>
        <UserButton
          showName
          appearance={menuLook}
          fallback={
            <div className="h-14 animate-pulse rounded-panel bg-sage motion-reduce:animate-none" />
          }
        />
      </UNSAFE_PortalProvider>
      <ChevronsUpDown
        aria-hidden
        className="pointer-events-none absolute inset-y-0 right-3 my-auto size-5 text-muted"
        strokeWidth={1.75}
      />
    </div>
  );
}

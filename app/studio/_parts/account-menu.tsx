"use client";

import { PortalProvider, Switcher, UIProvider } from "@clerk/nextjs/preview";
import { useState } from "react";
import { cx } from "@/components/ui/cx";
import { menuWords } from "@/lib/clerk/words";

/** A chat belongs to one space, so switching always leaves it. */
const STUDIO = "/studio";

/**
 * Who is signed in and which team is open. Opens Clerk's menu to switch, join, create and
 * invite, and to manage the account. The menu is a preview, so check it after every update
 * of `@clerk/nextjs`.
 */
export function AccountMenu({ className }: { className?: string }) {
  const [container, setContainer] = useState<HTMLElement | null>(null);
  return (
    // Clerk opens its menu and windows at the end of the page. Nothing there can be clicked
    // while the phone drawer is open, so inside the drawer they open in it.
    <div
      ref={(row) => {
        if (row) setContainer(row.closest("dialog") ?? document.body);
      }}
      className={cx("clerk-menu relative shrink-0", className)}
    >
      <UIProvider localization={{ overrides: menuWords }}>
        <PortalProvider container={container} strategy="fixed">
          <Switcher
            triggerBadge={false}
            afterSelectOrganizationUrl={STUDIO}
            afterSelectPersonalUrl={STUDIO}
            afterCreateOrganizationUrl={STUDIO}
            fallback={
              <div className="h-14 animate-pulse rounded-panel bg-sage motion-reduce:animate-none" />
            }
          />
        </PortalProvider>
      </UIProvider>
    </div>
  );
}

"use client";

import { useClerk, useOrganization } from "@clerk/nextjs";
import { CreditCard, LogOut, SlidersHorizontal, UserRound } from "lucide-react";
import { Barcode } from "@/components/ui/barcode";
import { Frame } from "@/components/ui/frame";
import { NavItem } from "@/components/ui/nav-item";
import { headerLinks } from "@/lib/links";

/** Leads to Clerk's own windows, where the account and the cards are managed. */
export function ProfileMenu() {
  const clerk = useClerk();
  const { membership } = useOrganization();

  /** An admin sees the open team's billing. Everyone else only has their own. */
  function openBilling() {
    if (membership?.role === "org:admin") {
      clerk.openOrganizationProfile({ __experimental_startPath: "/organization-billing" });
    } else {
      clerk.openUserProfile({ __experimental_startPath: "/billing" });
    }
  }

  return (
    <Frame
      omit={["top-left", "top-right"]}
      cornerClassName="size-8.5 max-lg:hidden"
      className="flex flex-1 flex-col justify-between gap-14 rounded-b-corner border-line-soft lg:border-x lg:px-5.5 lg:pb-4"
    >
      <nav aria-label="Profile">
        <ul className="grid gap-3">
          <li>
            <NavItem variant="tall" href={headerLinks.profile} icon={UserRound} active>
              Profile
            </NavItem>
          </li>
          <li>
            <NavItem variant="tall" icon={CreditCard} onClick={openBilling}>
              Plan &amp; Billing
            </NavItem>
          </li>
          <li>
            <NavItem
              variant="tall"
              icon={SlidersHorizontal}
              onClick={() => clerk.openUserProfile()}
            >
              Account Settings
            </NavItem>
          </li>
          <li className="mt-7.5">
            <NavItem variant="tall" icon={LogOut} onClick={() => clerk.signOut()}>
              Sign Out
            </NavItem>
          </li>
        </ul>
      </nav>
      <Barcode className="ml-2.5 h-4! w-41 max-lg:hidden" />
    </Frame>
  );
}

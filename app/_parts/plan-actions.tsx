"use client";

import { useAuth } from "@clerk/nextjs";
import { CheckoutButton, SubscriptionDetailsButton } from "@clerk/nextjs/experimental";
import { usePathname, useRouter } from "next/navigation";
import type { ComponentProps, ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { type PaidPlan, payers } from "@/lib/entitlements";
import { headerLinks } from "@/lib/links";
import { useTab } from "./use-tab";

/*
 * Buying and managing a plan, in Clerk's own windows. Clerk calls these two buttons
 * experimental, so only this file uses them. Check them after every update of
 * `@clerk/nextjs`.
 */

type PlanButtonProps = {
  plan: PaidPlan;
  /** The space this page was drawn for. */
  workspaceId: string;
  size?: ComponentProps<typeof Button>["size"];
  children: ReactNode;
};

const payerOf = (plan: PaidPlan) => (payers[plan] === "org" ? "organization" : "user");

/** Clerk sells to the space that is open in this tab, so it must be the one on the page. */
function useIsOpen(workspaceId: string) {
  return useTab().workspaceId === workspaceId;
}

/** Draws the page again with the plan that just changed. */
function useNewPlan() {
  const { getToken } = useAuth();
  const router = useRouter();
  return async () => {
    // The tab's session still has the old plan, and the server reads the plan from it.
    await getToken({ skipCache: true }).catch(() => {});
    router.refresh();
  };
}

/** Opens the checkout. Without `planId` the plan can't be sold right now. */
export function UpgradeButton({
  plan,
  planId,
  workspaceId,
  size,
  children,
}: PlanButtonProps & { planId: string | null }) {
  const isOpen = useIsOpen(workspaceId);
  const showNewPlan = useNewPlan();
  const path = usePathname();

  const button = (
    <Button variant="action" size={size} disabled={!planId || !isOpen}>
      {planId ? children : "Not available right now"}
    </Button>
  );
  if (!planId || !isOpen) return button;
  return (
    <CheckoutButton
      planId={planId}
      planPeriod="month"
      for={payerOf(plan)}
      onSubscriptionComplete={showNewPlan}
      // Someone who pays in the studio stays where they are.
      newSubscriptionRedirectUrl={path.startsWith(headerLinks.studio) ? path : headerLinks.studio}
    >
      {button}
    </CheckoutButton>
  );
}

/** Opens the plan, its card and its invoices, and that is also where it is cancelled. */
export function ManageButton({ plan, workspaceId, size, children }: PlanButtonProps) {
  const isOpen = useIsOpen(workspaceId);
  const showNewPlan = useNewPlan();

  const button = (
    <Button variant="secondary" size={size} disabled={!isOpen}>
      {children}
    </Button>
  );
  if (!isOpen) return button;
  return (
    <SubscriptionDetailsButton for={payerOf(plan)} onSubscriptionCancel={showNewPlan}>
      {button}
    </SubscriptionDetailsButton>
  );
}

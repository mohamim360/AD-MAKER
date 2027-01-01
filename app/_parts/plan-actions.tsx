"use client";

import { useAuth } from "@clerk/nextjs";
import {
  CheckoutButton,
  SubscriptionDetailsButton,
  useSubscription,
} from "@clerk/nextjs/experimental";
import { usePathname, useRouter } from "next/navigation";
import type { ComponentProps, ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { type PaidPlan, payers } from "@/lib/entitlements";
import { headerLinks } from "@/lib/links";
import { useTab } from "./use-tab";

/*
 * Buying and managing a plan, in Clerk's own windows, and the day it costs money again. Clerk
 * calls all of this experimental, so only this file uses it. Check them after every update of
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
      // Someone who pays in the studio or on their profile stays where they are.
      newSubscriptionRedirectUrl={path === headerLinks.pricing ? headerLinks.studio : path}
    >
      {button}
    </CheckoutButton>
  );
}

/** Opens the plan, its card and its invoices, and that is also where it is cancelled. */
export function ManageButton({
  plan,
  workspaceId,
  size,
  variant = "secondary",
  children,
}: PlanButtonProps & { variant?: "secondary" | "action" }) {
  const isOpen = useIsOpen(workspaceId);
  const showNewPlan = useNewPlan();

  const button = (
    <Button variant={variant} size={size} disabled={!isOpen}>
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

/**
 * When the plan costs money again, or ends after it was cancelled. Without `date`, Clerk
 * didn't answer or is still loading.
 */
export function useBillingDate({
  plan,
  workspaceId,
}: Pick<PlanButtonProps, "plan" | "workspaceId">): { date: Date | null; isEnd: boolean } {
  const isOpen = useIsOpen(workspaceId);
  const { data } = useSubscription({ for: payerOf(plan), enabled: isOpen });
  const item = data?.subscriptionItems.find(
    (one) => one.plan.slug === plan && one.status === "active",
  );
  if (!item) return { date: null, isEnd: false };
  if (item.canceledAt) return { date: item.periodEnd, isEnd: true };
  return { date: data?.nextPayment?.date ?? item.periodEnd, isEnd: false };
}

"use client";

import { CalendarDays } from "lucide-react";
import { useBillingDate } from "@/app/_parts/plan-actions";
import type { PaidPlan } from "@/lib/entitlements";
import { Fact } from "./card";

const dayOf = (date: Date) =>
  date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

/** The next payment, or the last day of a plan that was cancelled. A dash without an answer. */
export function BillingDate(props: { plan: PaidPlan; workspaceId: string }) {
  const { date, isEnd } = useBillingDate(props);
  return (
    <Fact
      icon={CalendarDays}
      label={isEnd ? "Ends on" : "Next billing date"}
      value={date ? dayOf(date) : "–"}
    />
  );
}

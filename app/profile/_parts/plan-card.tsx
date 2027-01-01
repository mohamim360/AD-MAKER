import { ArrowRight, ImageIcon, Tag, UsersRound, Zap } from "lucide-react";
import type { ReactNode } from "react";
import { ManageButton, UpgradeButton } from "@/app/_parts/plan-actions";
import { TeamName } from "@/app/_parts/team-name";
import { cx } from "@/components/ui/cx";
import { Pill } from "@/components/ui/pill";
import type { Caller } from "@/lib/auth";
import { planIdOf } from "@/lib/clerk/plans";
import { PLANS } from "@/lib/plans";
import { BillingDate } from "./billing-date";
import { Card, Fact, nextPart } from "./card";

const arrow = <ArrowRight aria-hidden className="size-5" strokeWidth={1.75} />;

/** The open space's plan, and the button that changes it for whoever may. */
export async function PlanCard({ caller }: { caller: Caller }) {
  const { userId, workspaceId, isAdmin, allowed } = caller;
  const { plan } = allowed;
  const isTeam = workspaceId !== userId;
  const team = isTeam && <TeamName teamId={workspaceId} />;

  let fact: ReactNode;
  let button: ReactNode = null;
  if (isTeam && !isAdmin) {
    fact = plan ? (
      <Fact icon={UsersRound} label="Managed by" value="Your team’s admins" />
    ) : (
      <Fact icon={ImageIcon} label="Making ads" value="Ask an admin to upgrade" />
    );
  } else if (plan === "pro" || plan === "team") {
    fact = <BillingDate plan={plan} workspaceId={workspaceId} />;
    button = (
      <ManageButton plan={plan} workspaceId={workspaceId} size="lg" variant="action">
        Manage plan {arrow}
      </ManageButton>
    );
  } else {
    const offer = isTeam ? "team" : "pro";
    fact = isTeam ? (
      <Fact icon={ImageIcon} label="Making ads" value={`Needs the ${PLANS.team.name} plan`} />
    ) : (
      <Fact icon={Tag} label="Price" value={`$${PLANS.free.price} a month`} />
    );
    button = (
      <UpgradeButton
        plan={offer}
        planId={await planIdOf(offer)}
        workspaceId={workspaceId}
        size="lg"
      >
        {isTeam ? "Upgrade team" : `Upgrade to ${PLANS.pro.name}`} {arrow}
      </UpgradeButton>
    );
  }

  return (
    <Card label="Plan" className="@2xl:grid-cols-[15.75rem_1fr]">
      <div className="min-w-0 @2xl:pr-6">
        <Pill variant={plan && plan !== "free" ? "mint" : "sage"} size="xl">
          <Zap aria-hidden className="size-5" strokeWidth={1.5} />
          <b className="text-h2">{plan ? PLANS[plan].name : "No plan"}</b>
        </Pill>
        <p className="mt-2 line-clamp-2 text-body-lg break-words">
          {!isTeam && "Your current plan"}
          {isTeam && plan && "The plan of "}
          {team}
        </p>
      </div>
      <div
        className={cx(
          nextPart,
          "flex flex-wrap items-center justify-between gap-5 @min-[52rem]:pl-15",
        )}
      >
        {fact}
        {button}
      </div>
    </Card>
  );
}

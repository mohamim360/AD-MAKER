import type { ReactNode } from "react";
import { UpgradeButton } from "@/app/_parts/plan-actions";
import { TeamName } from "@/app/_parts/team-name";
import type { Caller } from "@/lib/auth";
import { planIdOf } from "@/lib/clerk/plans";
import type { Account } from "@/lib/data/types";
import type { PaidPlan } from "@/lib/entitlements";
import { PLANS } from "@/lib/plans";
import { Notice } from "./notice";

/** Why the open space can't make ads, in a few words. Null when it can. */
export function whyBlocked({ plan, left }: Account): string | null {
  if (!plan) return "This team needs a plan.";
  return left ? null : "No generations left this month.";
}

/** The day is in UTC, like the months that credits are counted in. */
const dayOf = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });

/** The plan that would help, for someone who may buy it. */
function offerFor({ plan, canBuy }: Account): PaidPlan | null {
  if (!canBuy) return null;
  if (!plan) return "team";
  return plan === "free" ? "pro" : null;
}

type PlanNoticeProps = {
  caller: Caller;
  account: Account;
  /** Takes the place of the message box, and not of a whole page. */
  inChat?: boolean;
};

/** Takes the place of the forms while the open space can't make ads. */
export async function PlanNotice({ caller, account, inChat = false }: PlanNoticeProps) {
  const { userId, workspaceId } = caller;
  const { plan, limit, canBuy, renewsOn } = account;
  const isTeam = workspaceId !== userId;
  const offer = offerFor(account);

  const title = plan ? "Nothing left this month" : "This team needs a plan";
  let text: ReactNode;
  if (plan) {
    text = `${isTeam ? "Your team has" : "You’ve"} used all ${limit} generations this month. You get new ones on ${dayOf(renewsOn)}.`;
  } else {
    // Only admins can invite, so nobody else is told to.
    text = (
      <>
        {canBuy && "You can invite people now. "}
        Making ads needs the {PLANS.team.name} plan, with {PLANS.team.generations} generations a
        month for everyone.
        {!canBuy && (
          <>
            {" "}
            Ask an admin of <TeamName teamId={workspaceId} /> to upgrade.
          </>
        )}
      </>
    );
  }
  const button = offer && (
    <UpgradeButton
      plan={offer}
      planId={await planIdOf(offer)}
      workspaceId={workspaceId}
      size={inChat ? "sm" : "md"}
    >
      {offer === "team" ? "Upgrade team" : `Upgrade to ${PLANS[offer].name}`}
    </UpgradeButton>
  );

  if (!inChat) {
    return (
      <Notice title={title} text={text}>
        {button}
      </Notice>
    );
  }
  return (
    <section aria-label={title} className="grid gap-3 rounded-panel bg-sage p-5 lg:mx-2.5">
      <h2 className="font-display text-tab uppercase">{title}</h2>
      <p className="text-body text-muted">{text}</p>
      {button && <div>{button}</div>}
    </section>
  );
}

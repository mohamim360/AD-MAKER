import { VisitorButton } from "@/app/pricing/_parts/plan-buttons";
import { PlanNotice } from "@/app/studio/_parts/plan-notice";
import { Header } from "@/components/ui/header";
import { Panel } from "@/components/ui/panel";
import type { Caller } from "@/lib/auth";
import type { Account } from "@/lib/data/types";
import { allowedFor } from "@/lib/entitlements";
import { type PlanKey, PLANS } from "@/lib/plans";
import { sampleHrefs } from "./sheet";
import { FieldRow, State } from "./state-grid";

const pills: { label: string; plan: PlanKey | null; left: number }[] = [
  { label: "Free, one left", plan: "free", left: 1 },
  { label: "Pro", plan: "pro", left: 187 },
  { label: "Team, nothing left", plan: "team", left: 0 },
  { label: "A team without a plan", plan: null, left: 0 },
];

/** Made up spaces, so their upgrade buttons stay off. */
export const person: Caller = {
  userId: "user_sample",
  workspaceId: "user_sample",
  isAdmin: false,
  allowed: allowedFor({ has: () => false }),
};
export const team: Caller = { ...person, workspaceId: "org_sample" };

const blocked = (plan: PlanKey | null, canBuy: boolean): Account => ({
  plan,
  limit: plan ? PLANS[plan].generations : 0,
  used: plan ? PLANS[plan].generations : 0,
  left: 0,
  renewsOn: "2027-02-01",
  maxVariations: 2,
  canBuy,
});

/** The open space's plan, everywhere it shows. */
export function PlanStates() {
  return (
    <Panel title="Plans">
      <div className="mt-5 grid gap-5">
        {pills.map(({ label, ...account }) => (
          <State key={label} label={`Header. ${label}`}>
            <Header active="studio" hrefs={sampleHrefs} account={account} />
          </State>
        ))}
      </div>
      <FieldRow>
        <State label="Free, nothing left">
          <PlanNotice caller={person} account={blocked("free", true)} inChat />
        </State>
        <State label="Team, nothing left">
          <PlanNotice caller={team} account={blocked("team", true)} inChat />
        </State>
        <State label="No plan, for an admin">
          <PlanNotice caller={team} account={blocked(null, true)} inChat />
        </State>
        <State label="No plan, for a member">
          <PlanNotice caller={team} account={blocked(null, false)} inChat />
        </State>
      </FieldRow>
      <FieldRow>
        {(["free", "pro", "team"] as const).map((plan) => (
          <State key={plan} label={`Pricing, signed out, ${PLANS[plan].name}`}>
            <VisitorButton plan={plan} />
          </State>
        ))}
      </FieldRow>
    </Panel>
  );
}

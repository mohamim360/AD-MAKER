import { CalendarDays } from "lucide-react";
import { AccountRows } from "@/app/profile/_parts/account-rows";
import { Card, Fact, nextPart } from "@/app/profile/_parts/card";
import { DeleteAccount } from "@/app/profile/_parts/delete-account";
import { CardsFallback, PersonFallback } from "@/app/profile/_parts/fallbacks";
import { PlanCard } from "@/app/profile/_parts/plan-card";
import { UsageCard } from "@/app/profile/_parts/usage-card";
import type { AccountCheck } from "@/app/profile/actions";
import { Panel } from "@/components/ui/panel";
import type { Caller } from "@/lib/auth";
import { allowedFor } from "@/lib/entitlements";
import { person, team } from "./plan-states";
import { State } from "./state-grid";

const everything = { has: () => true };

/** Made up spaces, so their buttons stay off and they have no billing date. */
const callers: { label: string; caller: Caller }[] = [
  { label: "Free", caller: person },
  { label: "Pro", caller: { ...person, allowed: allowedFor(everything) } },
  {
    label: "Team, for an admin",
    caller: { ...team, isAdmin: true, allowed: allowedFor({ ...everything, orgId: "org_sample" }) },
  },
  {
    label: "Team, for a member",
    caller: { ...team, allowed: allowedFor({ ...everything, orgId: "org_sample" }) },
  },
  {
    label: "A team without a plan, for an admin",
    caller: { ...team, isAdmin: true, allowed: allowedFor({ has: () => false, orgId: "org_sample" }) },
  },
  {
    label: "A team without a plan, for a member",
    caller: { ...team, allowed: allowedFor({ has: () => false, orgId: "org_sample" }) },
  },
];

const studio = { id: "org_sample", name: "Lumière Studio" };
const checks: { label: string; sample: AccountCheck }[] = [
  {
    label: "Can go, with Pro and a team nobody else is in",
    sample: { blocking: [], alone: [{ ...studio, isPaid: true }], isPaid: true },
  },
  {
    label: "The only admin of a team",
    sample: { blocking: [studio], alone: [], isPaid: false },
  },
];

const account = {
  plan: "pro",
  limit: 200,
  used: 13,
  left: 187,
  renewsOn: "2027-02-01",
  maxVariations: 4,
  canBuy: true,
} as const;

/** The cards of the profile page, in each of their states. */
export function ProfileStates() {
  return (
    <Panel title="Profile">
      <div className="@container mt-5 grid gap-5">
        {callers.map(({ label, caller }) => (
          <State key={label} label={`Plan. ${label}`}>
            <PlanCard caller={caller} />
          </State>
        ))}
        <State label="Plan. The dates">
          <Card label="Dates" className="@2xl:grid-cols-2">
            <Fact icon={CalendarDays} label="Next billing date" value="Feb 1, 2027" />
            <div className={nextPart}>
              <Fact icon={CalendarDays} label="Ends on" value="Feb 1, 2027" />
            </div>
          </Card>
        </State>
        <State label="Usage. Personal">
          <UsageCard account={account} isTeam={false} />
        </State>
        <State label="Usage. Team, without the database">
          <UsageCard isTeam />
        </State>
        {checks.map(({ label, sample }) => (
          <State key={label} label={`Delete account. ${label}`}>
            <AccountRows>
              <DeleteAccount sample={sample} />
            </AccountRows>
          </State>
        ))}
        <State label="Delete account. Stopped halfway">
          <DeleteAccount hasStarted />
        </State>
        <State label="Loading">
          <div className="grid gap-9">
            <PersonFallback />
            <CardsFallback />
          </div>
        </State>
      </div>
    </Panel>
  );
}

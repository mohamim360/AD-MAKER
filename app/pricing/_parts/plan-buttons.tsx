import type { ReactNode } from "react";
import { ManageButton, UpgradeButton } from "@/app/_parts/plan-actions";
import { TeamName } from "@/app/_parts/team-name";
import { Button } from "@/components/ui/button";
import { type Caller, findCaller } from "@/lib/auth";
import { planIdOf } from "@/lib/clerk/plans";
import { headerLinks } from "@/lib/links";
import { type PlanKey, PLANS } from "@/lib/plans";
import { ChooseTeam, SwitchToPersonal } from "./space-buttons";

/*
 * The button of each card. It is for the space that is open: personal buys Pro, and a team
 * buys Team. The line under it says so.
 */

function WithNote({ note, children }: { note: ReactNode; children: ReactNode }) {
  return (
    <>
      {children}
      <p className="mt-3 truncate text-center text-small text-muted">{note}</p>
    </>
  );
}

const visitor = {
  free: { text: "Get started", href: "/sign-up", note: "No card needed" },
  pro: { text: "Get Pro", href: "/sign-up?redirect_url=/pricing", note: "For one person" },
  team: {
    text: "Get Team",
    href: "/sign-up?redirect_url=/pricing",
    note: `For up to ${PLANS.team.people} people`,
  },
};

/** For signed out visitors, and for everyone until the session is read. */
export function VisitorButton({ plan }: { plan: PlanKey }) {
  const { text, href, note } = visitor[plan];
  return (
    <WithNote note={note}>
      <Button
        variant={plan === "pro" ? "action" : "secondary"}
        size="xl"
        href={href}
        prefetch={false}
      >
        {text}
      </Button>
    </WithNote>
  );
}

function FreeButton({ allowed }: Caller) {
  return (
    <WithNote note={allowed.plan === "free" ? "Your plan" : "Opens your ads"}>
      <Button variant="secondary" size="xl" href={headerLinks.studio}>
        Open studio
      </Button>
    </WithNote>
  );
}

async function ProButton({ userId, workspaceId, allowed }: Caller) {
  if (workspaceId !== userId) {
    return (
      <WithNote note="Pro is for one person">
        <SwitchToPersonal />
      </WithNote>
    );
  }
  if (allowed.plan === "pro") {
    return (
      <WithNote note="Your plan">
        <ManageButton plan="pro" workspaceId={workspaceId} size="xl">
          Manage plan
        </ManageButton>
      </WithNote>
    );
  }
  return (
    <WithNote note="Only for you">
      <UpgradeButton
        plan="pro"
        planId={await planIdOf("pro")}
        workspaceId={workspaceId}
        size="xl"
      >
        Upgrade to Pro
      </UpgradeButton>
    </WithNote>
  );
}

async function TeamButton({ userId, workspaceId, isAdmin, allowed }: Caller) {
  if (workspaceId === userId) {
    return (
      <WithNote note="For a team you manage">
        <ChooseTeam />
      </WithNote>
    );
  }
  const isPaid = allowed.plan === "team";
  const note = (
    <>
      {isPaid ? "The plan of " : "For "}
      <TeamName teamId={workspaceId} />
    </>
  );
  if (!isAdmin) {
    return (
      <WithNote note={note}>
        <Button variant="secondary" size="xl" disabled>
          {isPaid ? "Your team’s plan" : "Ask an admin"}
        </Button>
      </WithNote>
    );
  }
  return (
    <WithNote note={note}>
      {isPaid ? (
        <ManageButton plan="team" workspaceId={workspaceId} size="xl">
          Manage plan
        </ManageButton>
      ) : (
        <UpgradeButton
          plan="team"
          planId={await planIdOf("team")}
          workspaceId={workspaceId}
          size="xl"
        >
          Upgrade team
        </UpgradeButton>
      )}
    </WithNote>
  );
}

export async function PlanButton({ plan }: { plan: PlanKey }) {
  const caller = await findCaller();
  if (!caller) return <VisitorButton plan={plan} />;
  if (plan === "free") return <FreeButton {...caller} />;
  return plan === "pro" ? <ProButton {...caller} /> : <TeamButton {...caller} />;
}

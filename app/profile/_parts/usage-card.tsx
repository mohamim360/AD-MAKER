import { Layers } from "lucide-react";
import { cx } from "@/components/ui/cx";
import type { Account } from "@/lib/data/types";
import { Card, Fact, nextPart } from "./card";

/** The day is in UTC, like the months that generations are counted in. */
const dayOf = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });

/** This month's generations of the open space. Dashes without the database. */
export function UsageCard({ account, isTeam }: { account?: Account; isTeam: boolean }) {
  return (
    <Card label="Usage" className="@2xl:grid-cols-[18.25rem_1.27fr_1fr]">
      <div>
        <h2 className="font-display text-logo">Usage</h2>
        <p className="mt-2 text-body">
          {account ? `Resets on ${dayOf(account.renewsOn)}` : "We can’t read it right now"}
        </p>
        {isTeam && <p className="text-body text-muted">Shared by your team</p>}
      </div>
      <div className={cx(nextPart, "@min-[52rem]:pl-8")}>
        <Fact icon={Layers} label="Generations used" value={account?.used ?? "–"} isNumber />
      </div>
      <div className={cx(nextPart, "@min-[52rem]:pl-15")}>
        <Fact label="Generations left" value={account?.left ?? "–"} isNumber />
      </div>
    </Card>
  );
}

import { Check } from "lucide-react";
import type { ReactNode } from "react";
import { Divider } from "@/components/ui/divider";
import { Glow } from "@/components/ui/glow";
import { Pill } from "@/components/ui/pill";
import { type Plan, PLANS } from "@/lib/plans";

type PlanCardProps = {
  plan: Plan;
  /** The color of the plan's name. */
  pill: "sage" | "mint" | "outline";
  /** For the plan that should stand out. */
  glow?: boolean;
  /** The button at the bottom. */
  children: ReactNode;
};

/** What the plan includes. Every number comes from the plan, so a card can't show an old one. */
function linesOf(plan: Plan): ReactNode[] {
  const generations = (
    <>
      <b>{plan.generations}</b> generations / month
    </>
  );
  if (plan.people > 1) {
    return [
      <>{generations}, shared</>,
      <>
        Up to <b>{plan.people}</b> people
      </>,
      `Everything in ${PLANS.pro.name}`,
    ];
  }
  return [
    generations,
    <>
      <b>{plan.variations}</b> variations per prompt
    </>,
    plan.hdDownload ? "HD downloads, coming soon" : "Exports in 1:1, 4:5 and 16:9",
    plan.historyDays ? `${plan.historyDays} days of chat history` : "Full chat history",
  ];
}

export function PlanCard({ plan, pill, glow = false, children }: PlanCardProps) {
  return (
    <article className="relative isolate flex flex-col overflow-hidden rounded-header border border-line-strong p-6">
      {glow && <Glow variant="corner" className="absolute -top-4 -right-40 -z-10" />}
      <h2 className="flex">
        <Pill variant={pill} size="xl">
          {plan.name}
        </Pill>
      </h2>
      <p className="mt-6 flex items-baseline gap-2.5">
        <span className="font-display text-title">${plan.price}</span>
        <span className="text-body">/ month</span>
      </p>
      <p className="mt-2 text-body lg:min-h-18">{plan.summary}</p>
      <Divider className="mt-5" />
      <ul className="mt-6 mb-8 grid gap-3.5 text-body">
        {linesOf(plan).map((line, index) => (
          <li key={index} className="flex gap-3">
            <Check aria-hidden className="mt-0.5 size-5 shrink-0" strokeWidth={2.5} />
            <span>{line}</span>
          </li>
        ))}
      </ul>
      <div className="mt-auto">{children}</div>
    </article>
  );
}

import { Bell, Box, Tag, Zap } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { type PlanKey, PLANS } from "@/lib/plans";
import { cx } from "./cx";
import { IconButton } from "./icon-button";
import { Logo } from "./logo";
import { NavItem } from "./nav-item";
import { Pill } from "./pill";

const tabs = [
  { id: "studio", label: "Studio", icon: Box },
  { id: "pricing", label: "Pricing", icon: Tag },
] as const;

/** The open space's plan, or null for a team without one, and its generations left. */
type HeaderAccount = { plan: PlanKey | null; left: number };

type HeaderProps = {
  active?: (typeof tabs)[number]["id"];
  hrefs: Record<(typeof tabs)[number]["id"], string>;
  /** Leave out when signed out. */
  account?: HeaderAccount;
  /** The link to the profile. Leave out when signed out. */
  profile?: ReactNode;
  /** Turn off on pages for signed out visitors. */
  prefetch?: false;
  className?: string;
};

/** What it says is shorter on small screens, but screen readers always hear all of it. */
function PlanPill({ plan, left }: HeaderAccount) {
  return (
    <Pill variant="sage" size="lg" className="group-hover:border-line-strong">
      <Zap aria-hidden className="size-5 fill-brand text-brand" strokeWidth={1} />
      {plan ? (
        <span>
          {PLANS[plan].name} · {left}
          <span className="max-xl:sr-only">{left === 1 ? " generation" : " generations"}</span>
          <span className="max-[379px]:sr-only"> left</span>
        </span>
      ) : (
        "No plan"
      )}
    </Pill>
  );
}

export function Header({ active, hrefs, account, profile, prefetch, className }: HeaderProps) {
  return (
    <header
      className={cx(
        "flex flex-wrap items-center gap-x-2 gap-y-3 rounded-header border border-line px-4 py-3 lg:h-header lg:flex-nowrap lg:py-0 lg:pr-5 lg:pl-11",
        className,
      )}
    >
      {/* Next to the pill, a phone has room for the mark alone. */}
      <Logo
        className={account ? "max-sm:[&>span]:sr-only" : "max-[379px]:[&>span]:sr-only"}
      />
      <nav
        aria-label="Main"
        className="order-last grid w-full grid-cols-2 gap-2 lg:order-none lg:mx-auto lg:flex lg:w-auto lg:gap-2 xl:gap-5"
      >
        {tabs.map((tab) => (
          <NavItem
            key={tab.id}
            variant="tab"
            href={hrefs[tab.id]}
            prefetch={prefetch}
            icon={tab.icon}
            active={tab.id === active}
            className="max-lg:px-4"
          >
            {tab.label}
          </NavItem>
        ))}
      </nav>
      <div className="ml-auto flex items-center gap-1.5 lg:ml-0 lg:gap-3 xl:gap-7.5">
        {account && (
          <Link href={hrefs.pricing} prefetch={prefetch} className="group focus-ring rounded-pill">
            <PlanPill {...account} />
          </Link>
        )}
        <IconButton
          icon={Bell}
          label="Notifications"
          shape="round"
          className="max-lg:size-11"
        />
        {profile}
      </div>
    </header>
  );
}

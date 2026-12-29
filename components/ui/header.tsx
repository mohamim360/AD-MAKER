import { Bell, Box, ChevronDown, Tag, Zap } from "lucide-react";
import type { ComponentProps } from "react";
import { Avatar } from "./avatar";
import { cx } from "./cx";
import { IconButton } from "./icon-button";
import { Logo } from "./logo";
import { NavItem } from "./nav-item";
import { Pill } from "./pill";

const tabs = [
  { id: "studio", label: "Studio", icon: Box },
  { id: "pricing", label: "Pricing", icon: Tag },
] as const;

type HeaderProps = {
  active?: (typeof tabs)[number]["id"];
  hrefs: Record<(typeof tabs)[number]["id"], string>;
  /** Leave out when signed out. */
  user?: { name: string; photo?: ComponentProps<typeof Avatar>["src"]; credits: number };
  className?: string;
};

export function Header({ active, hrefs, user, className }: HeaderProps) {
  return (
    <header
      className={cx(
        "flex flex-wrap items-center gap-x-2 gap-y-3 rounded-header border border-line px-4 py-3 lg:h-header lg:flex-nowrap lg:py-0 lg:pr-5 lg:pl-11",
        className,
      )}
    >
      <Logo className="max-[379px]:[&>span]:sr-only" />
      <nav
        aria-label="Main"
        className="order-last grid w-full grid-cols-2 gap-2 lg:order-none lg:mx-auto lg:flex lg:w-auto lg:gap-2 xl:gap-5"
      >
        {tabs.map((tab) => (
          <NavItem
            key={tab.id}
            variant="tab"
            href={hrefs[tab.id]}
            icon={tab.icon}
            active={tab.id === active}
            className="max-lg:px-4"
          >
            {tab.label}
          </NavItem>
        ))}
      </nav>
      <div className="ml-auto flex items-center gap-1.5 lg:ml-0 lg:gap-3 xl:gap-7.5">
        {user && (
          <Pill variant="sage" size="lg">
            <Zap aria-hidden className="size-5 fill-brand text-brand" strokeWidth={1} />
            <span>
              {user.credits}
              <span className="max-lg:sr-only"> credits</span>
            </span>
          </Pill>
        )}
        <IconButton
          icon={Bell}
          label="Notifications"
          shape="round"
          className="max-lg:size-11"
        />
        {user && (
          <button
            type="button"
            aria-label={`Account menu for ${user.name}`}
            className="focus-ring flex items-center gap-3.5 rounded-pill lg:pr-2"
          >
            <Avatar name={user.name} src={user.photo} className="max-lg:size-11" />
            <ChevronDown aria-hidden className="size-6 max-lg:hidden" strokeWidth={1.75} />
          </button>
        )}
      </div>
    </header>
  );
}

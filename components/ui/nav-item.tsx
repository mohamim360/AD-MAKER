import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cx } from "./cx";
import type { IconType } from "./icons";

const variants = {
  side: {
    base: "h-nav gap-6 px-4.5 text-body tracking-tight",
    idle: "border border-line-strong hover:bg-cream-hover active:bg-cream-pressed",
    active: "bg-yellow hover:bg-yellow-hover active:bg-yellow-pressed",
  },
  tab: {
    base: "h-tab justify-center gap-4 px-8 font-display text-tab uppercase",
    idle: "hover:bg-cream-hover active:bg-cream-pressed",
    active: "bg-ink text-white hover:bg-ink-hover active:bg-ink-pressed",
  },
};

type NavItemProps = Omit<ComponentProps<typeof Link>, "children"> & {
  variant?: keyof typeof variants;
  icon: IconType;
  active?: boolean;
  children: ReactNode;
};

export function NavItem({
  variant = "side",
  icon: Icon,
  active = false,
  children,
  className,
  ...props
}: NavItemProps) {
  const styles = variants[variant];
  return (
    <Link
      {...props}
      aria-current={active ? "page" : undefined}
      className={cx(
        "focus-ring flex items-center rounded-pill whitespace-nowrap transition-colors",
        styles.base,
        active ? styles.active : styles.idle,
        className,
      )}
    >
      <Icon
        aria-hidden
        className={variant === "tab" ? "size-7 shrink-0" : "size-5.5 shrink-0"}
        strokeWidth={1.5}
      />
      {children}
    </Link>
  );
}

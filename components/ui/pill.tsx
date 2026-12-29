import type { ReactNode } from "react";
import { cx } from "./cx";
import type { IconType } from "./icons";

const variants = {
  mint: "border-transparent bg-mint",
  sage: "border-transparent bg-sage",
  outline: "border-line-strong",
  soft: "border-line-soft",
};

const sizes = {
  sm: "h-pill gap-2 px-3 text-pill-sm",
  md: "h-pill gap-2.5 px-4 text-pill",
  lg: "h-control gap-2.5 px-3 text-label lg:px-4",
  xl: "h-11 gap-2.5 px-5 text-tab",
};

type PillProps = {
  variant?: keyof typeof variants;
  size?: keyof typeof sizes;
  icon?: IconType;
  dot?: boolean;
  children: ReactNode;
  className?: string;
};

export function Pill({
  variant = "mint",
  size = "md",
  icon: Icon,
  dot = false,
  children,
  className,
}: PillProps) {
  return (
    <span
      className={cx(
        "inline-flex items-center justify-center rounded-pill border font-display whitespace-nowrap uppercase",
        variants[variant],
        sizes[size],
        className,
      )}
    >
      {dot && <span className="size-3.5 shrink-0 rounded-pill bg-teal" />}
      {Icon && (
        <Icon aria-hidden className="size-4.5 shrink-0" strokeWidth={1.75} />
      )}
      {children}
    </span>
  );
}

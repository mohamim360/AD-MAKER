import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cx } from "./cx";
import type { IconType } from "./icons";

const variants = {
  side: {
    base: "h-nav gap-6 rounded-pill px-4.5 text-body tracking-tight",
    idle: "border border-line-strong hover:bg-cream-hover active:bg-cream-pressed",
    active: "bg-yellow hover:bg-yellow-hover active:bg-yellow-pressed",
    icon: "size-5.5",
  },
  /** The menu of a page, such as the profile's. */
  tall: {
    base: "h-12.5 w-full gap-7 rounded-panel px-6 font-display text-tab",
    idle: "border border-line-strong hover:bg-cream-hover active:bg-cream-pressed",
    active: "bg-yellow hover:bg-yellow-hover active:bg-yellow-pressed",
    icon: "size-6.5",
  },
  tab: {
    base: "h-tab justify-center rounded-pill gap-4 px-8 font-display text-tab uppercase",
    idle: "hover:bg-cream-hover active:bg-cream-pressed",
    active: "bg-ink text-white hover:bg-ink-hover active:bg-ink-pressed",
    icon: "size-7",
  },
};

type BaseProps = {
  variant?: keyof typeof variants;
  icon: IconType;
  active?: boolean;
  children: ReactNode;
  className?: string;
};
type LinkProps = BaseProps & ComponentProps<typeof Link>;
/** Without `href`, for something that opens a window. */
type ButtonProps = BaseProps & ComponentProps<"button"> & { href?: undefined };

export function NavItem({
  variant = "side",
  icon: Icon,
  active = false,
  children,
  className,
  ...props
}: LinkProps | ButtonProps) {
  const styles = variants[variant];
  const classes = cx(
    "focus-ring flex items-center whitespace-nowrap transition-colors",
    styles.base,
    active ? styles.active : styles.idle,
    className,
  );
  const content = (
    <>
      <Icon
        aria-hidden
        className={cx("shrink-0", styles.icon)}
        strokeWidth={1.5}
      />
      {children}
    </>
  );

  if (props.href === undefined) {
    return (
      <button {...props} type="button" className={classes}>
        {content}
      </button>
    );
  }
  return (
    <Link {...props} aria-current={active ? "page" : undefined} className={classes}>
      {content}
    </Link>
  );
}

import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cx } from "./cx";
import type { IconType } from "./icons";

const variants = {
  primary: "bg-ink text-white hover:bg-ink-hover active:bg-ink-pressed",
  action: "bg-yellow hover:bg-yellow-hover active:bg-yellow-pressed",
  secondary:
    "border border-line-strong hover:bg-cream-hover active:bg-cream-pressed",
  ghost: "bg-mint-soft hover:bg-mint-hover active:bg-mint-pressed",
  mint: "border border-line-strong bg-mint hover:bg-mint-hover active:bg-mint-pressed",
};

const sizes = {
  /** For a row of buttons, such as the studio toolbar. */
  sm: "h-control justify-center gap-2 px-3 sm:gap-2.5 sm:px-4",
  md: "h-control justify-center gap-5 px-6",
  /** Wide, with its icon at the left. */
  lg: "h-12 justify-start gap-6 px-6",
  /** As wide as its box, for the one button of a card. */
  xl: "h-14.5 w-full justify-center gap-3 px-6",
};

type BaseProps = {
  variant?: keyof typeof variants;
  size?: keyof typeof sizes;
  icon?: IconType;
  children: ReactNode;
  className?: string;
};
type ButtonProps = BaseProps &
  ComponentProps<"button"> & { href?: undefined; loading?: boolean };
type LinkProps = BaseProps & ComponentProps<typeof Link> & { loading?: undefined };

export function Button({
  variant = "primary",
  size = "md",
  icon: Icon,
  children,
  className,
  ...props
}: ButtonProps | LinkProps) {
  const classes = cx(
    "focus-ring inline-flex items-center rounded-pill font-display text-label whitespace-nowrap uppercase transition-colors disabled:pointer-events-none disabled:opacity-45",
    variants[variant],
    sizes[size],
    className,
  );

  if (props.href !== undefined) {
    return (
      <Link {...props} className={classes}>
        {Icon && <Icon aria-hidden className="size-5" strokeWidth={1.75} />}
        {children}
      </Link>
    );
  }

  const { loading = false, disabled, type = "button", ...rest } = props;
  const LeadingIcon = loading ? LoaderCircle : Icon;
  return (
    <button
      {...rest}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={classes}
    >
      {LeadingIcon && (
        <LeadingIcon
          aria-hidden
          className={cx("size-5", loading && "animate-spin")}
          strokeWidth={1.75}
        />
      )}
      {children}
    </button>
  );
}

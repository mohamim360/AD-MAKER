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
};

type BaseProps = {
  variant?: keyof typeof variants;
  icon?: IconType;
  children: ReactNode;
  className?: string;
};
type ButtonProps = BaseProps &
  ComponentProps<"button"> & { href?: undefined; loading?: boolean };
type LinkProps = BaseProps & ComponentProps<typeof Link> & { loading?: undefined };

export function Button({
  variant = "primary",
  icon: Icon,
  children,
  className,
  ...props
}: ButtonProps | LinkProps) {
  const classes = cx(
    "focus-ring inline-flex h-control items-center justify-center gap-5 rounded-pill px-6 font-display text-label whitespace-nowrap uppercase transition-colors disabled:pointer-events-none disabled:opacity-45",
    variants[variant],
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

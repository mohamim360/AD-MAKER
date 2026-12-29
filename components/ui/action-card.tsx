import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { ComponentProps } from "react";
import { cx } from "./cx";
import type { IconType } from "./icons";

type ActionCardProps = Omit<ComponentProps<typeof Link>, "title" | "children"> & {
  icon: IconType;
  title: string;
  text: string;
};

export function ActionCard({
  icon: Icon,
  title,
  text,
  className,
  ...props
}: ActionCardProps) {
  return (
    <Link
      {...props}
      className={cx(
        "focus-ring flex min-h-27 items-center gap-2.5 rounded-panel border border-line-strong px-2.5 py-4 transition-colors hover:bg-cream-hover active:bg-cream-pressed",
        className,
      )}
    >
      <span className="flex size-tile shrink-0 items-center justify-center rounded-tile bg-mint">
        <Icon aria-hidden className="size-8" strokeWidth={1.5} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-body font-bold">{title}</span>
        <span className="block text-small tracking-[-0.035em]">{text}</span>
      </span>
      <span className="flex size-8 shrink-0 items-center justify-center rounded-pill border border-line-strong">
        <ArrowRight aria-hidden className="size-5" strokeWidth={1.75} />
      </span>
    </Link>
  );
}

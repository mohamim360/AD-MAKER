import type { ComponentProps, ReactNode } from "react";
import { cx } from "./cx";

type ChoicePillProps = Omit<ComponentProps<"input">, "type" | "children"> & {
  children: ReactNode;
};

/** One radio choice. Give every pill in a group the same `name`. */
export function ChoicePill({ children, className, ...props }: ChoicePillProps) {
  return (
    <label
      className={cx(
        "focus-ring-input inline-flex h-pill-choice cursor-pointer items-center justify-center rounded-pill border border-line-soft px-5 font-display text-label transition-colors hover:bg-cream-hover has-checked:border-transparent has-checked:bg-mint has-checked:hover:bg-mint-hover has-disabled:pointer-events-none has-disabled:opacity-45 has-[[data-show=hover]]:bg-cream-hover has-[[data-show=pressed]]:bg-cream-pressed active:bg-cream-pressed",
        className,
      )}
    >
      <input {...props} type="radio" className="sr-only" />
      {children}
    </label>
  );
}

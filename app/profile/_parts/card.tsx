import type { ReactNode } from "react";
import { cx } from "@/components/ui/cx";
import type { IconType } from "@/components/ui/icons";

/*
 * The plan and usage cards. Their parts stand side by side with lines between them, and below
 * each other where the column is narrow. The page's column is the container they measure.
 */

/** One part of a card after the first. */
export const nextPart =
  "border-t border-line pt-5 @2xl:border-t-0 @2xl:border-l @2xl:py-1 @2xl:pl-6";

export function Card({
  label,
  className,
  children,
}: {
  label: string;
  /** The widths of the parts. */
  className: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={label}
      className={cx(
        "grid items-center gap-5 rounded-header border border-line-strong p-6 @2xl:min-h-32 @2xl:gap-0 @2xl:py-5 @2xl:pr-5.5 @2xl:pl-8.5",
        className,
      )}
    >
      {children}
    </section>
  );
}

/** A value with its icon. The label comes first, or after a large number. */
export function Fact({
  icon: Icon,
  label,
  value,
  isNumber = false,
}: {
  icon?: IconType;
  label: ReactNode;
  value: ReactNode;
  isNumber?: boolean;
}) {
  return (
    <div className="flex min-w-0 items-center gap-7">
      {Icon && <Icon aria-hidden className="size-10 shrink-0" strokeWidth={1.25} />}
      <dl className={cx("flex min-w-0 gap-1.5", isNumber ? "flex-col-reverse" : "flex-col")}>
        <dt className="text-body">{label}</dt>
        <dd
          className={cx(
            "font-display",
            isNumber ? "text-logo" : "text-h2 font-bold text-balance",
          )}
        >
          {value}
        </dd>
      </dl>
    </div>
  );
}

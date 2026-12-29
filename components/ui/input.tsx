import { type ComponentProps, type ReactNode, useId } from "react";
import { cx } from "./cx";
import type { IconType } from "./icons";

export type InputProps = ComponentProps<"input"> & {
  /** Read by screen readers. The placeholder is shown to everyone else. */
  label: string;
  icon?: IconType;
  error?: string;
  trailing?: ReactNode;
};

export function Input({
  label,
  icon: Icon,
  error,
  trailing,
  placeholder = label,
  className,
  ...props
}: InputProps) {
  const errorId = useId();
  return (
    <div className={className}>
      <div
        className={cx(
          "focus-ring-input flex h-control items-center gap-4 rounded-tile border px-3.5 transition-colors has-disabled:pointer-events-none has-disabled:opacity-45",
          error
            ? "border-danger"
            : "border-line hover:border-ink has-[[data-show=hover]]:border-ink",
        )}
      >
        {Icon && (
          <Icon aria-hidden className="size-5 shrink-0" strokeWidth={1.75} />
        )}
        <input
          {...props}
          placeholder={placeholder}
          aria-label={label}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className="h-full min-w-0 flex-1 bg-transparent text-body outline-none placeholder:text-muted"
        />
        {trailing}
      </div>
      {error && (
        <p id={errorId} className="mt-1.5 text-small text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

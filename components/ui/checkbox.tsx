import { Check } from "lucide-react";
import { type ComponentProps, type ReactNode, useId } from "react";
import { cx } from "./cx";

type CheckboxProps = Omit<ComponentProps<"input">, "type" | "children"> & {
  children: ReactNode;
  error?: string;
};

export function Checkbox({ children, error, className, ...props }: CheckboxProps) {
  const errorId = useId();
  return (
    <div className={className}>
      <label className="inline-flex cursor-pointer items-center gap-4 text-body has-disabled:pointer-events-none has-disabled:opacity-45 pointer-coarse:min-h-control">
        <span className="relative flex size-check shrink-0">
          <input
            {...props}
            type="checkbox"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            className={cx(
              "peer focus-ring size-full cursor-pointer appearance-none rounded-check border transition-colors checked:border-line-strong checked:bg-teal",
              error ? "border-danger" : "border-line hover:border-ink",
              "not-checked:active:bg-cream-pressed",
            )}
          />
          <Check
            aria-hidden
            className="pointer-events-none absolute inset-0 m-auto hidden size-4.5 text-white peer-checked:block"
            strokeWidth={2.5}
          />
        </span>
        {children}
      </label>
      {error && (
        <p id={errorId} className="mt-1.5 text-small text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

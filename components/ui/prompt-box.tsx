"use client";

import { type ComponentProps, type KeyboardEvent, type ReactNode, useId } from "react";
import { cx } from "./cx";

type PromptBoxProps = Omit<ComponentProps<"textarea">, "rows" | "children"> & {
  /** Read by screen readers. The placeholder is shown to everyone else. */
  label: string;
  /** A plain icon button at each end. */
  leading?: ReactNode;
  trailing?: ReactNode;
  error?: string | null;
};

/** One line that grows with its text. Enter sends the form, Shift and Enter adds a line. */
export function PromptBox({
  label,
  leading,
  trailing,
  error,
  className,
  onKeyDown,
  ...props
}: PromptBoxProps) {
  const errorId = useId();

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    onKeyDown?.(event);
    if (event.defaultPrevented || event.nativeEvent.isComposing) return;
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  }

  return (
    <div className={className}>
      <div
        className={cx(
          "focus-ring-input flex min-h-round items-end gap-2 rounded-header border bg-cream px-2.5 py-1.25 transition-colors has-[textarea:disabled]:opacity-45",
          error
            ? "border-danger"
            : "border-line-strong hover:border-ink has-[[data-show=hover]]:border-ink",
        )}
      >
        {leading}
        <textarea
          enterKeyHint="send"
          {...props}
          rows={1}
          aria-label={label}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          onKeyDown={handleKeyDown}
          className="field-sizing-content max-h-34 min-w-0 flex-1 resize-none bg-transparent px-1.5 py-1.75 text-body outline-none placeholder:text-muted pointer-coarse:py-2.5"
        />
        {trailing}
      </div>
      {error && (
        <p id={errorId} role="alert" className="mt-1.5 px-2 text-small text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

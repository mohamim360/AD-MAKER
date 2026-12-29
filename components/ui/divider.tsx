import { cx } from "./cx";

type DividerProps = { vertical?: boolean; className?: string };

export function Divider({ vertical = false, className }: DividerProps) {
  return (
    <div
      role="separator"
      aria-orientation={vertical ? "vertical" : "horizontal"}
      className={cx(
        "shrink-0",
        vertical ? "w-px self-stretch bg-line" : "h-px w-full bg-line-soft",
        className,
      )}
    />
  );
}

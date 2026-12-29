import type { ReactNode } from "react";
import { cx } from "./cx";

const corners = [
  "top-0 left-0 rounded-tl-corner border-t-2 border-l-2",
  "top-0 right-0 rounded-tr-corner border-t-2 border-r-2",
  "bottom-0 left-0 rounded-bl-corner border-b-2 border-l-2",
  "right-0 bottom-0 rounded-br-corner border-r-2 border-b-2",
];

type FrameProps = {
  children?: ReactNode;
  className?: string;
  /** Size of each bracket. */
  cornerClassName?: string;
};

export function Frame({
  children,
  className,
  cornerClassName = "size-corner",
}: FrameProps) {
  return (
    <div className={cx("relative", className)}>
      {corners.map((corner) => (
        <span
          key={corner}
          aria-hidden
          className={cx(
            "pointer-events-none absolute border-ink",
            corner,
            cornerClassName,
          )}
        />
      ))}
      {children}
    </div>
  );
}

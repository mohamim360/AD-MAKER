import type { ReactNode } from "react";
import { cx } from "./cx";

const corners = {
  "top-left": "top-0 left-0 rounded-tl-corner border-t-2 border-l-2",
  "top-right": "top-0 right-0 rounded-tr-corner border-t-2 border-r-2",
  "bottom-left": "bottom-0 left-0 rounded-bl-corner border-b-2 border-l-2",
  "bottom-right": "right-0 bottom-0 rounded-br-corner border-r-2 border-b-2",
};
type Corner = keyof typeof corners;

type FrameProps = {
  children?: ReactNode;
  className?: string;
  /** Size of each bracket. */
  cornerClassName?: string;
  /** Leaves brackets out, where something else sits in that corner. */
  omit?: Corner | Corner[];
};

export function Frame({
  children,
  className,
  cornerClassName = "size-corner",
  omit,
}: FrameProps) {
  const omitted = omit ? [omit].flat() : [];
  return (
    <div className={cx("relative", className)}>
      {(Object.keys(corners) as Corner[]).map(
        (corner) =>
          !omitted.includes(corner) && (
            <span
              key={corner}
              aria-hidden
              className={cx(
                "pointer-events-none absolute border-ink",
                corners[corner],
                cornerClassName,
              )}
            />
          ),
      )}
      {children}
    </div>
  );
}

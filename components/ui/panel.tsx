import type { ReactNode } from "react";
import { cx } from "./cx";

type PanelProps = {
  title: string;
  note?: string;
  children: ReactNode;
  className?: string;
};

export function Panel({ title, note, children, className }: PanelProps) {
  return (
    <section
      className={cx(
        "min-w-0 rounded-panel border border-line px-6.5 pt-1.25 pb-5",
        className,
      )}
    >
      <h2 className="font-display text-h2 font-bold uppercase">
        {title}
        {note && <span className="text-label font-normal"> {note}</span>}
      </h2>
      {children}
    </section>
  );
}

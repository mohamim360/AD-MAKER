import type { ComponentProps, ReactNode } from "react";
import { cx } from "@/components/ui/cx";
import { Frame } from "@/components/ui/frame";

type StudioPanelProps = {
  label: string;
  children: ReactNode;
  omit?: ComponentProps<typeof Frame>["omit"];
  className?: string;
};

/** One of the three studio panels. Phones show only its content. */
export function StudioPanel({ label, children, omit, className }: StudioPanelProps) {
  return (
    <section
      aria-label={label}
      className={cx(
        "flex min-w-0 flex-col max-lg:flex-1 lg:min-h-0 lg:rounded-panel lg:border lg:border-line lg:p-3.5",
        className,
      )}
    >
      <Frame
        omit={omit}
        cornerClassName="size-corner max-lg:hidden"
        className="flex min-h-0 flex-1 flex-col"
      >
        {children}
      </Frame>
    </section>
  );
}

"use client";

import { Ellipsis } from "lucide-react";
import { type ReactNode, useId } from "react";
import { IconButton } from "./icon-button";

type MenuProps = {
  /** Names the button, which only shows dots. */
  label: string;
  children: ReactNode;
  onClose?: () => void;
};

/**
 * Dots that open a small box next to them. It is a native popover, so Escape and
 * a tap outside close it. Browsers without `position-area` show it mid screen.
 */
export function Menu({ label, children, onClose }: MenuProps) {
  const id = useId();
  return (
    <>
      <IconButton icon={Ellipsis} label={label} shape="plain" popoverTarget={id} />
      <div
        id={id}
        popover="auto"
        onToggle={(event) => {
          if (event.newState === "closed") onClose?.();
        }}
        className="w-60 rounded-panel border border-line-strong bg-cream p-3 text-ink supports-[position-area:bottom]:m-0 supports-[position-area:bottom]:mt-1 supports-[position-area:bottom]:[inset:auto] supports-[position-area:bottom]:[position-area:bottom_span-left] supports-[position-area:bottom]:[position-try-fallbacks:flip-block]"
      >
        {children}
      </div>
    </>
  );
}

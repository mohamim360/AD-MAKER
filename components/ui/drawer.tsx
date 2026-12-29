"use client";

import { X } from "lucide-react";
import { type ReactNode, useEffect, useRef } from "react";
import { IconButton } from "./icon-button";

type DrawerProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
};

/** Slides in from the left over the page. Escape and a tap outside close it. */
export function Drawer({ open, onClose, title, children }: DrawerProps) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current;
    if (!open || !element) return;
    element.showModal();
    return () => element.close();
  }, [open]);

  // It ends at `translate: none`, because any other value would trap fixed boxes inside it.
  return (
    <dialog
      ref={dialog}
      aria-label={title}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="m-0 h-dvh max-h-none w-80 max-w-[88vw] -translate-x-full bg-cream text-ink transition-transform duration-200 backdrop:bg-ink/45 open:translate-none motion-reduce:transition-none starting:open:-translate-x-full"
    >
      {open && (
        <div className="flex h-full flex-col p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-h2 uppercase">{title}</h2>
            <IconButton icon={X} label="Close" shape="plain" onClick={onClose} />
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}

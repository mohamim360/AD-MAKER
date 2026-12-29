import type { ReactNode } from "react";

/** `show` pins the look through `data-show`, see `app/globals.css`. */
export const pinned = [
  { label: "Default", show: undefined },
  { label: "Hover", show: "hover" },
  { label: "Pressed", show: "pressed" },
  { label: "Focus", show: "focus" },
];

export function State({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="mb-2 text-small text-muted">{label}</p>
      {children}
    </div>
  );
}

export function Row({ children }: { children: ReactNode }) {
  return (
    <div className="mt-5 grid grid-cols-2 items-start gap-x-4 gap-y-5 md:grid-cols-3 xl:grid-cols-6">
      {children}
    </div>
  );
}

export function FieldRow({ children }: { children: ReactNode }) {
  return (
    <div className="mt-5 grid items-start gap-x-4 gap-y-5 md:grid-cols-2 xl:grid-cols-4">
      {children}
    </div>
  );
}

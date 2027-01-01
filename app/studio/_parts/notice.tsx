import type { ReactNode } from "react";
import { StudioPanel } from "./studio-panel";

/** A message that takes the place of the conversation and the preview. */
export function Notice({
  title,
  text,
  children,
}: {
  title: string;
  text: ReactNode;
  children?: ReactNode;
}) {
  return (
    <StudioPanel label={title} className="lg:col-span-2">
      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
        <h1 className="font-display text-logo text-balance uppercase">{title}</h1>
        <p className="mb-3 max-w-120 text-body text-muted">{text}</p>
        {children}
      </div>
    </StudioPanel>
  );
}

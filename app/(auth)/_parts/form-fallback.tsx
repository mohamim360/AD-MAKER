"use client";

import { ClerkFailed } from "@clerk/nextjs";
import { RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";

const block = "animate-pulse bg-sage motion-reduce:animate-none";

/** Holds the form's place until Clerk has drawn it. */
export function FormLoading({ fields }: { fields: number }) {
  return (
    <div role="status" aria-label="Loading the form" className="grid gap-6">
      <div className={`h-24 rounded-panel xl:h-35 ${block}`} />
      <div className={`h-7 w-3/4 rounded-panel ${block}`} />
      {Array.from({ length: fields }, (_, field) => (
        <div key={field} className={`h-(--field-height) rounded-field ${block}`} />
      ))}
      <div className={`h-14.5 rounded-pill ${block}`} />
      <div className={`h-13.5 rounded-pill ${block}`} />
    </div>
  );
}

/** Says so when Clerk's script never comes. */
export function FormFailed() {
  return (
    <ClerkFailed>
      <div role="alert" className="grid justify-items-start gap-4">
        <h1 className="font-display text-h1">This didn’t load</h1>
        <p className="text-body text-muted">
          Check your connection, and any ad blocker, then try again.
        </p>
        <Button variant="action" icon={RotateCw} onClick={() => location.reload()}>
          Try again
        </Button>
      </div>
    </ClerkFailed>
  );
}

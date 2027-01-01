"use client";

import { RotateCw } from "lucide-react";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function ProfileError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
      <h1 className="font-display text-logo uppercase">Something broke</h1>
      <p className="mb-3 text-body text-muted">It is on our side. Try loading this again.</p>
      <Button variant="action" icon={RotateCw} onClick={() => retry()}>
        Try again
      </Button>
    </main>
  );
}

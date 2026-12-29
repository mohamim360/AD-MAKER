"use client";

import { RotateCw } from "lucide-react";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Notice } from "./_parts/notice";

export default function StudioError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <Notice title="Something broke" text="It is on our side. Try loading this again.">
      <Button variant="action" icon={RotateCw} onClick={() => retry()}>
        Try again
      </Button>
    </Notice>
  );
}

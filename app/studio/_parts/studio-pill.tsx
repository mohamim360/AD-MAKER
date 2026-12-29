import { Zap } from "lucide-react";
import { Pill } from "@/components/ui/pill";

/** Sits where the middle panel's top left bracket would be. */
export function StudioPill({ className }: { className?: string }) {
  return (
    <Pill variant="sage" size="lg" className={className}>
      <Zap aria-hidden className="size-4.5 fill-brand text-brand" strokeWidth={1} />
      AI product ad generator
    </Pill>
  );
}

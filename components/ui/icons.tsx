import { Sparkles, type LucideProps } from "lucide-react";
import type { ComponentType } from "react";

/** Any icon a component accepts: a lucide icon or one from this file. */
export type IconType = ComponentType<LucideProps>;

/** The solid sparkle on the primary button. */
export function SparklesSolid(props: LucideProps) {
  return <Sparkles {...props} fill="currentColor" />;
}

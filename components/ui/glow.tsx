import { cx } from "./cx";

const variants = {
  streak: "h-8 w-48 -rotate-[57deg] glow-streak",
  underline: "h-0.75 w-20 rounded-pill glow-underline",
};

type GlowProps = { variant?: keyof typeof variants; className?: string };

export function Glow({ variant = "streak", className }: GlowProps) {
  return (
    <span
      aria-hidden
      className={cx("pointer-events-none block", variants[variant], className)}
    />
  );
}

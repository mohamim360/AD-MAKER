import { cx } from "./cx";

const variants = {
  streak: "h-8 w-48 -rotate-[57deg] glow-streak",
  /** A long one, for behind a page's title. */
  sweep: "h-12 w-80 -rotate-[41deg] glow-streak",
  /** A soft band for a card's top right corner. The card cuts it off. */
  corner: "h-28 w-96 rotate-45 glow-streak opacity-60",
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

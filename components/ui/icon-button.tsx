import type { ComponentProps } from "react";
import { cx } from "./cx";
import type { IconType } from "./icons";

const shapes = {
  square: "h-10 w-icon-button rounded-tile border-line-soft pointer-coarse:h-icon-button",
  round: "size-round rounded-pill border-line-soft",
  /** On the corner of a photo. */
  badge: "size-10.5 rounded-pill border-line-strong bg-cream [&>svg]:size-4.5",
  /** No outline, for use inside another control or a row. */
  plain: "size-control rounded-pill border-transparent",
};

type IconButtonProps = Omit<ComponentProps<"button">, "children"> & {
  icon: IconType;
  /** Read by screen readers, because the button has no text. */
  label: string;
  shape?: keyof typeof shapes;
};

export function IconButton({
  icon: Icon,
  label,
  shape = "square",
  type = "button",
  className,
  ...props
}: IconButtonProps) {
  return (
    <button
      {...props}
      type={type}
      aria-label={label}
      className={cx(
        "focus-ring inline-flex shrink-0 items-center justify-center border transition-colors hover:bg-cream-hover active:bg-cream-pressed disabled:pointer-events-none disabled:opacity-45",
        shapes[shape],
        className,
      )}
    >
      <Icon aria-hidden className="size-6" strokeWidth={1.75} />
    </button>
  );
}

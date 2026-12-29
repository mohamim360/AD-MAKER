import { cx } from "./cx";

type SwatchProps = {
  name: string;
  hex: string;
  /** A background class such as `bg-mint`. */
  color: string;
  outlined?: boolean;
};

export function Swatch({ name, hex, color, outlined = false }: SwatchProps) {
  return (
    <figure className="min-w-0">
      <div
        className={cx(
          "h-20 rounded-panel",
          color,
          outlined && "border border-line-strong",
        )}
      />
      <figcaption className="mt-1.5 px-2.5">
        <span className="block text-caption font-bold">{name}</span>
        <span className="block font-display text-pill">{hex}</span>
      </figcaption>
    </figure>
  );
}

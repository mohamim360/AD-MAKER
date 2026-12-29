import { cx } from "./cx";

/** Bar and gap widths, taken in turn. Decorative, so it encodes nothing. */
const widths = [
  1, 1, 5, 2, 1, 5, 4, 1, 1, 1, 5, 3, 2, 3, 1, 4, 5, 1, 1, 3, 4, 4, 1, 2, 5, 1,
  3, 3, 2, 1, 1, 2, 4, 1, 4, 3, 1, 1, 5, 2, 3, 1, 1, 3, 5, 1, 3, 1, 2, 4, 1, 3,
  4, 1, 2, 1, 5, 2, 4,
];
const total = widths.reduce((sum, width) => sum + width, 0);
const bars = widths.flatMap((width, index) =>
  index % 2 === 0
    ? [{ x: widths.slice(0, index).reduce((sum, w) => sum + w, 0), width }]
    : [],
);

type BarcodeProps = { vertical?: boolean; className?: string };

export function Barcode({ vertical = false, className }: BarcodeProps) {
  return (
    <svg
      aria-hidden
      viewBox={vertical ? `0 0 10 ${total}` : `0 0 ${total} 10`}
      preserveAspectRatio="none"
      shapeRendering="crispEdges"
      className={cx(
        "fill-barcode",
        vertical ? "h-44 w-4.5" : "h-8.5 w-36",
        className,
      )}
    >
      {bars.map(({ x, width }) =>
        vertical ? (
          <rect key={x} x={0} y={x} width={10} height={width} />
        ) : (
          <rect key={x} x={x} y={0} width={width} height={10} />
        ),
      )}
    </svg>
  );
}

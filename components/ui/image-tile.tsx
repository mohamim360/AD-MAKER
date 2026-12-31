import { ImageIcon } from "lucide-react";
import Image, { type ImageProps } from "next/image";
import { cx } from "./cx";

const radii = { panel: "rounded-panel", tile: "rounded-tile" };

type ImageTileProps = Omit<ImageProps, "src" | "fill"> & {
  src?: ImageProps["src"];
  /** `tile` is for small pictures. */
  radius?: keyof typeof radii;
};

/** Fills the box its className sets. Without a `src` it shows the empty state. */
export function ImageTile({
  src,
  alt,
  className,
  radius = "panel",
  sizes = "(min-width: 1024px) 50vw, 100vw",
  ...props
}: ImageTileProps) {
  // Signed addresses open only as they are, so Next.js must not resize or copy them.
  const signed = typeof src === "string" && src.startsWith("https://");
  return (
    <span
      className={cx(
        "relative flex items-center justify-center overflow-hidden bg-sage",
        radii[radius],
        className,
      )}
    >
      {src ? (
        <Image
          {...props}
          src={src}
          alt={alt}
          sizes={sizes}
          unoptimized={signed}
          fill
          className="object-cover"
        />
      ) : (
        <ImageIcon
          role="img"
          aria-label={alt}
          className="size-8 text-muted"
          strokeWidth={1.5}
        />
      )}
    </span>
  );
}

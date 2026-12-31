import Image, { type ImageProps } from "next/image";
import { cx } from "./cx";

type AvatarProps = {
  name: string;
  src?: ImageProps["src"];
  /** `sm` stands next to a chat bubble. */
  size?: "sm" | "md";
  className?: string;
};

function initials(name: string) {
  const words = name.trim().split(/\s+/);
  return words
    .slice(0, 2)
    .map((word) => word.charAt(0))
    .join("");
}

const sizes = { sm: "size-10.5", md: "size-tile" };

export function Avatar({ name, src, size = "md", className }: AvatarProps) {
  return (
    <span
      className={cx(
        "relative flex shrink-0 items-center justify-center overflow-hidden rounded-pill bg-mint font-display text-label uppercase",
        sizes[size],
        className,
      )}
    >
      {src ? (
        <Image src={src} alt={name} fill sizes="56px" className="object-cover" />
      ) : (
        <span role="img" aria-label={name}>
          {initials(name)}
        </span>
      )}
    </span>
  );
}

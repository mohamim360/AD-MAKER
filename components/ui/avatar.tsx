import Image, { type ImageProps } from "next/image";
import { cx } from "./cx";

type AvatarProps = {
  name: string;
  src?: ImageProps["src"];
  className?: string;
};

function initials(name: string) {
  const words = name.trim().split(/\s+/);
  return words
    .slice(0, 2)
    .map((word) => word.charAt(0))
    .join("");
}

export function Avatar({ name, src, className }: AvatarProps) {
  return (
    <span
      className={cx(
        "relative flex size-tile shrink-0 items-center justify-center overflow-hidden rounded-pill bg-mint font-display text-label uppercase",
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

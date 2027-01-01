import Image, { type ImageProps } from "next/image";
import { cx } from "./cx";

type AvatarProps = {
  name: string;
  src?: ImageProps["src"];
  /** `sm` stands next to a chat bubble, and `lg` is the photo on the profile. */
  size?: keyof typeof sizes;
  className?: string;
};

export function initials(name: string) {
  const words = name.trim().split(/\s+/);
  return words
    .slice(0, 2)
    .map((word) => word.charAt(0))
    .join("");
}

const sizes = {
  sm: "size-10.5 rounded-pill text-label",
  md: "size-tile rounded-pill text-label",
  lg: "size-31 rounded-header text-h1",
};
const widths = { sm: "42px", md: "56px", lg: "124px" };

export function Avatar({ name, src, size = "md", className }: AvatarProps) {
  return (
    <span
      className={cx(
        "relative flex shrink-0 items-center justify-center overflow-hidden bg-mint font-display uppercase",
        sizes[size],
        className,
      )}
    >
      {src ? (
        <Image src={src} alt={name} fill sizes={widths[size]} className="object-cover" />
      ) : (
        <span role="img" aria-label={name}>
          {initials(name)}
        </span>
      )}
    </span>
  );
}

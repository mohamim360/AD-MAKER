import Image, { type StaticImageData } from "next/image";
import type { ReactNode } from "react";
import { cx } from "@/components/ui/cx";
import { Frame } from "@/components/ui/frame";
import { Glow } from "@/components/ui/glow";
import { Pill } from "@/components/ui/pill";

const sides = {
  left: {
    columns: "lg:grid-cols-[676fr_653fr]",
    photo: "lg:pt-6 lg:pr-4 lg:pb-6 lg:pl-3",
    form: "lg:pr-8 lg:pl-12 xl:pl-17.5",
    field: "lg:[--field-height:var(--spacing-field-sm)]",
  },
  right: {
    columns: "lg:grid-cols-[632fr_697fr]",
    photo: "lg:order-last lg:pt-6 lg:pr-3 lg:pb-7 lg:pl-5",
    form: "lg:pr-10 lg:pl-10 xl:pr-13.5 xl:pl-15",
    field: "lg:[--field-height:var(--spacing-field)]",
  },
};

type AuthPanelProps = {
  eyebrow: string;
  photo: StaticImageData;
  photoAlt: string;
  /** Which half the photo takes. Phones leave it out. */
  photoSide: keyof typeof sides;
  /** The short line on the photo. */
  note: string;
  children: ReactNode;
};

/** One of Clerk's forms next to a photo, in corner brackets. */
export function AuthPanel({
  eyebrow,
  photo,
  photoAlt,
  photoSide,
  note,
  children,
}: AuthPanelProps) {
  const side = sides[photoSide];
  const brackets = "size-9.25 max-lg:hidden";
  const outerOnly = ["top-left", "bottom-left"] as const;

  return (
    <div className={cx("grid lg:min-h-216.5", side.columns)}>
      <Frame
        cornerClassName={brackets}
        omit={photoSide === "right" ? [...outerOnly] : undefined}
        className={cx("max-lg:hidden", side.photo)}
      >
        <div className="relative h-full overflow-hidden rounded-photo bg-sage">
          <Image
            src={photo}
            alt={photoAlt}
            fill
            preload
            placeholder="blur"
            sizes="(min-width: 1448px) 667px, (min-width: 1024px) 48vw, 1px"
            className="object-cover"
          />
          <div className="absolute top-14.5 right-9.5 w-57 rounded-field border border-white bg-glass px-7.5 pt-5 pb-5">
            <p className="font-display text-lead">{note}</p>
            <Glow variant="underline" className="mt-4" />
          </div>
        </div>
      </Frame>
      <Frame
        cornerClassName={brackets}
        omit={photoSide === "left" ? [...outerOnly] : undefined}
        className={cx(
          "isolate flex min-w-0 flex-col justify-center [--field-height:var(--spacing-field-sm)] lg:py-9",
          side.form,
          side.field,
        )}
      >
        <svg
          aria-hidden
          viewBox="0 0 640 640"
          className="pointer-events-none absolute top-6 -left-6 -z-10 w-full mask-b-from-45% mask-b-to-80% fill-none stroke-line-soft max-lg:hidden"
        >
          <circle cx="320" cy="320" r="300" />
          <path d="M405 125 510 15" />
        </svg>
        <Pill size="xl" className="mb-6 self-start">
          {eyebrow}
        </Pill>
        {children}
      </Frame>
    </div>
  );
}

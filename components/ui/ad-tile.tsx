import { Clock, ImageIcon, Sparkles, TriangleAlert } from "lucide-react";
import Image from "next/image";
import type { ComponentProps, ReactNode } from "react";
import type { AdStatus } from "@/lib/data/types";
import { cx } from "./cx";
import { Glow } from "./glow";
import type { IconType } from "./icons";
import { isSigned } from "./signed";

const looks: Record<
  Exclude<AdStatus, "succeeded"> | "empty",
  { icon: IconType; word: string; className: string }
> = {
  empty: { icon: ImageIcon, word: "No ad yet", className: "bg-sage" },
  queued: { icon: Clock, word: "Waiting", className: "bg-sage" },
  running: { icon: Sparkles, word: "Generating", className: "bg-mint-soft" },
  failed: {
    icon: TriangleAlert,
    word: "Didn’t work",
    className: "border border-danger text-danger",
  },
};

/** The word shown for a status, also read by screen readers. */
export function adStatusWord(status: AdStatus) {
  return status === "succeeded" ? "Done" : looks[status].word;
}

type FaceProps = {
  status: AdStatus | "empty";
  src?: string;
  alt: string;
};

function Sweep({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className="absolute inset-0 flex animate-sweep items-center justify-center motion-reduce:animate-none"
    >
      <Glow className={cx("shrink-0 opacity-60", className)} />
    </span>
  );
}

type AdTileProps = Omit<ComponentProps<"button">, "children"> &
  FaceProps & {
    status: AdStatus;
    selected?: boolean;
  };

/** One small ad to pick from. Its className sets the size. */
export function AdTile({
  status,
  src,
  alt,
  selected = false,
  className,
  ...props
}: AdTileProps) {
  const look = status === "succeeded" ? null : looks[status];
  const Icon = look?.icon;
  return (
    <button
      {...props}
      type="button"
      aria-pressed={selected}
      aria-label={`${alt}, ${adStatusWord(status)}`}
      className={cx(
        "focus-ring relative flex flex-col items-center justify-center gap-1.5 rounded-panel transition-opacity hover:opacity-85 active:opacity-75",
        selected && "ring-3 ring-brand ring-offset-4 ring-offset-cream",
        className,
      )}
    >
      <span
        className={cx(
          "absolute inset-0 overflow-hidden rounded-panel",
          look?.className,
        )}
      >
        {src && (
          <Image
            src={src}
            alt=""
            fill
            sizes="160px"
            unoptimized={isSigned(src)}
            className="object-cover"
          />
        )}
        {status === "running" && <Sweep />}
      </span>
      {look && Icon && (
        <>
          <Icon
            aria-hidden
            className={cx("relative size-5.5", status === "failed" && "text-danger")}
            strokeWidth={1.75}
          />
          <span
            className={cx(
              "relative font-display text-pill-sm uppercase",
              status === "failed" && "text-danger",
            )}
          >
            {look.word}
          </span>
        </>
      )}
    </button>
  );
}

type AdStageProps = FaceProps & {
  /** Width divided by height. */
  ratio: number;
  /** Said instead of the status word. */
  word?: string;
  /** One short line under it. */
  note?: string;
  /** An action, such as Try again. */
  children?: ReactNode;
  className?: string;
};

/**
 * The large preview. Its box has the size its className sets, and the ad is as
 * large as fits inside at its own ratio, so nothing around it moves. Without a picture it
 * gets taller when its words need the room, as in a 16:9 on a phone.
 */
export function AdStage({
  status,
  src,
  alt,
  ratio,
  word,
  note,
  children,
  className,
}: AdStageProps) {
  const look = status === "succeeded" ? null : looks[status];
  const Icon = look?.icon;
  return (
    <div className={cx("grid place-items-center [container-type:size]", className)}>
      <div
        style={{
          width: `min(100cqw, ${ratio} * 100cqh)`,
          [look ? "minHeight" : "height"]: `min(100cqw / ${ratio}, 100cqh)`,
        }}
        className={cx(
          "relative flex flex-col items-center justify-center gap-3 overflow-hidden rounded-panel p-6 text-center",
          look?.className,
        )}
      >
        {src && (
          <Image
            src={src}
            alt={alt}
            fill
            loading="eager"
            sizes="(min-width: 1024px) 432px, 100vw"
            unoptimized={isSigned(src)}
            className="object-cover"
          />
        )}
        {status === "running" && <Sweep className="scale-200" />}
        {look && Icon && (
          <>
            <Icon aria-hidden className="relative size-10 shrink-0" strokeWidth={1.5} />
            <p className="relative font-display text-h2 uppercase">{word ?? look.word}</p>
            {note && (
              <p className="relative max-w-64 text-body text-ink">{note}</p>
            )}
            {children && <div className="relative mt-2 text-ink">{children}</div>}
          </>
        )}
      </div>
    </div>
  );
}

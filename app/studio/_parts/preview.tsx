"use client";

import { Crop, Download, Expand, Pencil, RotateCw } from "lucide-react";
import { useEffect, useId, useRef } from "react";
import { AdStage, AdTile } from "@/components/ui/ad-tile";
import { Barcode } from "@/components/ui/barcode";
import { Button } from "@/components/ui/button";
import { ChoicePill } from "@/components/ui/choice-pill";
import { cx } from "@/components/ui/cx";
import type { Ad, AdFormat } from "@/lib/data/types";
import { adFormats } from "@/lib/studio/formats";
import type { Headline } from "@/lib/studio/headline";
import { HeadlineField } from "./headline-field";
import { StudioPanel } from "./studio-panel";

const notes = {
  empty: "Your ad shows up here.",
  queued: "It starts in a moment.",
  running: "Usually under a minute.",
  failed: "No generation used.",
  succeeded: undefined,
};
const refusedNote =
  "Cloudinary refused these words or this photo. Try other words. No generation used.";

/** The box of a 16:9 that isn't there yet, by how far its fill is. */
const fills = {
  none: {
    status: "empty",
    word: "16:9",
    note: "AI paints the missing sides once. After that it’s free.",
  },
  queued: { status: "queued", word: undefined, note: notes.queued },
  running: { status: "running", word: "Filling the sides", note: "Usually ten seconds." },
  failed: { status: "failed", word: undefined, note: notes.failed },
} as const;

/** More of these scroll sideways, because they would get too small to tell apart. */
const TILES_IN_VIEW = 4;

type PreviewProps = {
  /** The selected ad's versions, or its set until it is edited. */
  ads: Ad[];
  areVersions?: boolean;
  selected?: Ad;
  onSelect?: (ad: Ad) => void;
  format: AdFormat;
  onFormat?: (format: AdFormat) => void;
  resizing?: boolean;
  onResize?: () => void;
  /** Why the open space can't make ads. Then everything that would make one is left out. */
  blocked?: string;
  /** Missing when there is nothing to edit. */
  onEdit?: () => void;
  onRetry?: () => void;
  retrying?: boolean;
  /** Pays for the 16:9 of the open ad. */
  onFill?: () => void;
  filling?: boolean;
  onHeadline?: (headline: Headline) => void;
  savingHeadline?: boolean;
  headlineError?: string | null;
  error?: string | null;
  className?: string;
};

function toFill(fill: Ad["fill"]): keyof typeof fills {
  // A finished one has its picture, so it never gets here.
  return fill === null || fill === "succeeded" ? "none" : fill;
}

/** The ads next to the open one. The open one is always in view. */
function Tiles({
  ads,
  nameOf,
  selected,
  onSelect,
}: Pick<PreviewProps, "ads" | "selected" | "onSelect"> & {
  nameOf: (index: number) => string;
}) {
  const row = useRef<HTMLDivElement>(null);
  const scrolls = ads.length > TILES_IN_VIEW;
  const open = selected ? ads.indexOf(selected) : -1;

  useEffect(() => {
    const strip = row.current;
    if (!strip) return;
    // Only the row moves. `scrollIntoView` would move a phone's whole page as well.
    const observer = new ResizeObserver(() => {
      const tile = strip.children[open];
      if (!(tile instanceof HTMLElement)) return;
      strip.scrollLeft = tile.offsetLeft - (strip.clientWidth - tile.clientWidth) / 2;
    });
    // It runs once now, and again when a phone shows the preview, which has no size until then.
    observer.observe(strip);
    return () => observer.disconnect();
  }, [open, ads.length]);

  return (
    <div
      ref={row}
      className={cx(
        "relative flex shrink-0 gap-3.75",
        // The padding leaves room for the ring of the open tile, which would be cut off.
        scrolls ? "-mx-2 -my-2 overflow-x-auto p-2" : "justify-center",
      )}
    >
      {ads.map((ad, index) => (
        <AdTile
          key={ad.id}
          status={ad.status}
          src={ad.images?.square.src}
          alt={nameOf(index)}
          selected={ad === selected}
          onClick={() => onSelect?.(ad)}
          className={cx("h-26 max-lg:h-24", scrolls ? "w-22 shrink-0" : "max-w-28 min-w-0 flex-1")}
        />
      ))}
    </div>
  );
}

/** The large ad, its versions or its set, and what can be done with it. */
export function Preview({
  ads,
  areVersions = false,
  selected,
  onSelect,
  format,
  onFormat,
  resizing = false,
  onResize,
  blocked,
  onEdit,
  onRetry,
  retrying = false,
  onFill,
  filling = false,
  onHeadline,
  savingHeadline,
  headlineError,
  error,
  className,
}: PreviewProps) {
  const formatsId = useId();
  const status = selected?.status ?? "empty";
  const images = selected?.images;
  const image = images?.[format];
  // Only a 16:9 can be missing from a finished ad.
  const fill = images && !image ? fills[toFill(selected.fill)] : null;
  const canFill = fill?.status === "empty" || fill?.status === "failed";
  const index = selected ? ads.indexOf(selected) : 0;
  const nameOf = (place: number) => `${areVersions ? "Version" : "Ad"} ${place + 1}`;
  const { ratio, label } = adFormats.find((item) => item.id === format) ?? adFormats[0];

  return (
    <StudioPanel label="Preview" className={className}>
      <div className="flex min-h-0 flex-1 flex-col max-lg:pt-2 lg:px-3 lg:pt-8.5">
        <div className="relative flex min-h-0 shrink lg:mr-1.5">
          <AdStage
            status={fill?.status ?? status}
            src={image?.src}
            alt={[nameOf(index), label, selected?.headline?.text].filter(Boolean).join(", ")}
            ratio={ratio}
            word={fill?.word}
            note={
              canFill && blocked
                ? blocked
                : (fill?.note ?? (selected?.refused ? refusedNote : notes[status]))
            }
            className="aspect-4/5 min-h-0 w-full"
          >
            {canFill && !blocked && (
              <Button
                variant="secondary"
                size="sm"
                icon={fill.status === "empty" ? Expand : RotateCw}
                loading={filling}
                onClick={onFill}
              >
                {fill.status === "empty" ? "Fill the sides, 1 generation" : "Try again"}
              </Button>
            )}
            {status === "failed" && !blocked && (
              <Button
                variant="secondary"
                size="sm"
                icon={RotateCw}
                loading={retrying}
                onClick={onRetry}
              >
                Try again
              </Button>
            )}
          </AdStage>
          <Barcode vertical className="absolute top-0 -right-7 h-50 w-4 max-lg:hidden" />
        </div>

        {ads.length > 1 && (
          <div className={cx("shrink-0", areVersions ? "mt-3" : "mt-7")}>
            {areVersions && (
              <p className="mb-3 text-center font-display text-pill-sm text-muted uppercase">
                {nameOf(index)} of {ads.length}
              </p>
            )}
            <Tiles ads={ads} nameOf={nameOf} selected={selected} onSelect={onSelect} />
          </div>
        )}

        <div className={cx("shrink-0", ads.length > 1 ? "mt-4" : "mt-3.5")}>
          <HeadlineField
            key={selected?.id}
            saved={selected?.headline ?? null}
            onSave={images ? onHeadline : undefined}
            saving={savingHeadline}
            error={headlineError}
          />
        </div>

        <div className="mt-3.5 flex shrink-0 flex-wrap gap-3 lg:gap-3.5">
          {!blocked && (
            <Button
              variant="secondary"
              size="sm"
              icon={Pencil}
              disabled={!onEdit}
              onClick={onEdit}
              className="flex-1"
            >
              Edit
            </Button>
          )}
          <Button
            variant="secondary"
            size="sm"
            icon={Crop}
            disabled={!images}
            aria-expanded={resizing}
            aria-controls={formatsId}
            onClick={onResize}
            className="flex-1"
          >
            Resize
          </Button>
          {image ? (
            <Button
              variant="action"
              size="sm"
              icon={Download}
              href={image.downloadUrl}
              download={image.fileName}
              prefetch={false}
              className="flex-[1.3]"
            >
              Download
            </Button>
          ) : (
            <Button variant="action" size="sm" icon={Download} disabled className="flex-[1.3]">
              Download
            </Button>
          )}
        </div>

        <div id={formatsId} className="min-h-14 shrink-0 pt-3 lg:min-h-17">
          {resizing && images && (
            <fieldset className="flex justify-center gap-3">
              <legend className="sr-only">Ad format</legend>
              {adFormats.map((item) => (
                <ChoicePill
                  key={item.id}
                  name={`${formatsId}-format`}
                  value={item.id}
                  checked={item.id === format}
                  onChange={() => onFormat?.(item.id)}
                  className="w-20"
                >
                  {item.label}
                </ChoicePill>
              ))}
            </fieldset>
          )}
          {error && (
            <p role="alert" className="mt-1.5 text-center text-small text-danger">
              {error}
            </p>
          )}
        </div>
      </div>
    </StudioPanel>
  );
}

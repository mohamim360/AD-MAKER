"use client";

import { Crop, Download, Pencil, RotateCw } from "lucide-react";
import { useId } from "react";
import { AdStage, AdTile } from "@/components/ui/ad-tile";
import { Barcode } from "@/components/ui/barcode";
import { Button } from "@/components/ui/button";
import { ChoicePill } from "@/components/ui/choice-pill";
import type { Ad, AdFormat } from "@/lib/data/types";
import { adFormats, defaultFormat } from "@/lib/studio/formats";
import { StudioPanel } from "./studio-panel";

const notes = {
  empty: "Your ad shows up here.",
  queued: "It starts in a moment.",
  running: "Usually under a minute.",
  failed: "No credit used.",
  succeeded: undefined,
};
const refusedNote =
  "Cloudinary refused these words or this photo. Try other words. No credit used.";

type PreviewProps = {
  /** The set the selected ad belongs to. */
  ads: Ad[];
  selected?: Ad;
  onSelect?: (index: number) => void;
  format: AdFormat;
  onFormat?: (format: AdFormat) => void;
  resizing?: boolean;
  onResize?: () => void;
  onRetry?: () => void;
  retrying?: boolean;
  error?: string | null;
  className?: string;
};

function fileName(url: string, index: number, label: string) {
  const extension = /\.(png|jpe?g|webp)(?:\?|$)/i.exec(url)?.[1] ?? "png";
  return `admaker-ad-${index + 1}-${label.replace(":", "x")}.${extension}`;
}

/** The large ad, its set, and what can be done with it. */
export function Preview({
  ads,
  selected,
  onSelect,
  format: wanted,
  onFormat,
  resizing = false,
  onResize,
  onRetry,
  retrying = false,
  error,
  className,
}: PreviewProps) {
  const formatsId = useId();
  const status = selected?.status ?? "empty";
  const images = selected?.images;
  // Real ads have no wide version yet, so one that was picked for another ad doesn't stick.
  const format = images && !images[wanted] ? defaultFormat : wanted;
  const image = images?.[format];
  const index = selected ? ads.indexOf(selected) : 0;
  const { ratio, label } = adFormats.find((item) => item.id === format) ?? adFormats[0];

  return (
    <StudioPanel label="Preview" className={className}>
      <div className="flex min-h-0 flex-1 flex-col max-lg:pt-2 lg:px-3 lg:pt-8.5">
        <div className="relative flex min-h-0 shrink lg:mr-1.5">
          <AdStage
            status={status}
            src={image?.src}
            alt={`Ad ${index + 1}, ${label}`}
            ratio={ratio}
            note={selected?.refused ? refusedNote : notes[status]}
            className="aspect-4/5 min-h-0 w-full"
          >
            {status === "failed" && (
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
          <div className="mt-7 flex shrink-0 justify-center gap-3.75">
            {ads.map((ad, position) => (
              <AdTile
                key={ad.id}
                status={ad.status}
                src={ad.images?.square.src}
                alt={`Ad ${position + 1}`}
                selected={ad === selected}
                onClick={() => onSelect?.(position)}
                className="h-26 max-w-28 min-w-0 flex-1 max-lg:h-24"
              />
            ))}
          </div>
        )}

        <div className="mt-7 flex shrink-0 gap-3 lg:gap-3.5">
          <Button
            variant="secondary"
            size="sm"
            icon={Pencil}
            disabled
            className="flex-1"
          >
            Edit
          </Button>
          <Button
            variant="secondary"
            size="sm"
            icon={Crop}
            disabled={!image}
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
              download={fileName(image.downloadUrl, index, label)}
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
          {resizing && image && (
            <fieldset className="flex justify-center gap-3">
              <legend className="sr-only">Ad format</legend>
              {adFormats.map((item) => (
                <ChoicePill
                  key={item.id}
                  name={`${formatsId}-format`}
                  value={item.id}
                  checked={item.id === format}
                  disabled={!images?.[item.id]}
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

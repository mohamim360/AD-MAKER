"use client";

import { ImageUp } from "lucide-react";
import { type DragEvent, useId, useRef, useState } from "react";
import { Button } from "./button";
import { cx } from "./cx";
import { ImageTile } from "./image-tile";

type UploadBoxProps = {
  title: string;
  hint: string;
  /** The picked photo, or null while there is none. */
  photoUrl: string | null;
  /** File types, as in the `accept` attribute. */
  accept: string;
  onPick: (file: File) => void;
  onClear: () => void;
  loading?: boolean;
  error?: string | null;
  /** Pins the look for the design system page. */
  show?: "dragging";
  className?: string;
};

/** Pick a photo, or drop one on the box. */
export function UploadBox({
  title,
  hint,
  photoUrl,
  accept,
  onPick,
  onClear,
  loading = false,
  error,
  show,
  className,
}: UploadBoxProps) {
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const errorId = useId();

  function handleDrop(event: DragEvent) {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files[0];
    if (file && !loading) onPick(file);
  }

  const choose = () => input.current?.click();

  return (
    <div className={cx("flex flex-col", className)}>
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
            setDragging(false);
          }
        }}
        onDrop={handleDrop}
        className={cx(
          "flex min-h-52 flex-1 flex-col items-center justify-center gap-4 rounded-panel border border-dashed p-5 text-center transition-colors",
          error ? "border-danger" : "border-line-strong",
          (dragging || show === "dragging") && "border-solid bg-mint-soft",
        )}
      >
        <input
          ref={input}
          type="file"
          accept={accept}
          tabIndex={-1}
          aria-hidden
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            // Cleared, so picking the same file again still counts as a change.
            event.target.value = "";
            if (file) onPick(file);
          }}
        />
        {photoUrl ? (
          <>
            <ImageTile src={photoUrl} alt="Your product photo" sizes="176px" className="size-44" />
            <div className="flex flex-wrap justify-center gap-3">
              <Button variant="secondary" size="sm" loading={loading} onClick={choose}>
                Change
              </Button>
              <Button variant="secondary" size="sm" disabled={loading} onClick={onClear}>
                Remove
              </Button>
            </div>
          </>
        ) : (
          <>
            <span className="flex size-tile items-center justify-center rounded-tile bg-mint">
              <ImageUp aria-hidden className="size-8" strokeWidth={1.5} />
            </span>
            <div>
              <p className="text-body font-bold">{title}</p>
              <p className="text-small text-muted">{hint}</p>
            </div>
            <Button
              variant="secondary"
              loading={loading}
              onClick={choose}
              aria-describedby={error ? errorId : undefined}
            >
              Choose photo
            </Button>
          </>
        )}
      </div>
      {error && (
        <p id={errorId} role="alert" className="mt-1.5 px-2 text-small text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

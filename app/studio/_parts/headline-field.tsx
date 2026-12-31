"use client";

import { Check, LoaderCircle, Type } from "lucide-react";
import { type FormEvent, useId, useState } from "react";
import { cx } from "@/components/ui/cx";
import { IconButton } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/input";
import { type Headline, HEADLINE_MAX, oneLine, type Tone, TONES } from "@/lib/studio/headline";

const letters: Record<Tone, { label: string; dot: string }> = {
  dark: { label: "Dark letters", dot: "bg-ink" },
  light: { label: "Light letters", dot: "bg-white" },
};

type HeadlineFieldProps = {
  /** The one on the ad now. */
  saved: Headline | null;
  /** Empty text takes the headline away. Missing while there is no finished ad. */
  onSave?: (headline: Headline) => void;
  saving?: boolean;
  error?: string | null;
};

/**
 * The words on the open ad. They are drawn when they are saved, so the check button shows
 * for as long as the ad doesn't have them yet.
 */
export function HeadlineField({ saved, onSave, saving = false, error }: HeadlineFieldProps) {
  const toneName = useId();
  const now: Headline = saved ?? { text: "", tone: "dark" };
  // Only what differs from the ad, so what a teammate saves next can show here too.
  const [newText, setNewText] = useState<string | null>(null);
  const [newTone, setNewTone] = useState<Tone | null>(null);
  if (newText === now.text) setNewText(null);
  if (newTone === now.tone) setNewTone(null);

  const text = newText ?? now.text;
  const tone = newTone ?? now.tone;
  const isNew = oneLine(text) !== now.text;
  const isWaiting = isNew || (now.text !== "" && tone !== now.tone);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!isWaiting || saving) return;
    const words = oneLine(text);
    setNewText(words);
    onSave?.({ text: words, tone });
  }

  /** The color of a headline that is there already changes at once. */
  function pickTone(next: Tone) {
    setNewTone(next);
    if (now.text && !isNew) onSave?.({ text: now.text, tone: next });
  }

  return (
    <form onSubmit={handleSubmit}>
      <Input
        label="Headline"
        placeholder="Add a headline…"
        icon={Type}
        value={text}
        maxLength={HEADLINE_MAX}
        enterKeyHint="done"
        autoComplete="off"
        disabled={!onSave}
        readOnly={saving}
        error={error ?? undefined}
        onChange={(event) => setNewText(event.target.value)}
        trailing={
          <div className="-mr-2.5 flex shrink-0 items-center">
            <fieldset className="flex">
              <legend className="sr-only">Color of the letters</legend>
              {TONES.map((id) => (
                <label
                  key={id}
                  title={letters[id].label}
                  className="flex size-7.5 cursor-pointer items-center justify-center pointer-coarse:size-11"
                >
                  <input
                    type="radio"
                    name={toneName}
                    checked={tone === id}
                    disabled={!onSave || saving}
                    onChange={() => pickTone(id)}
                    className="peer sr-only"
                  />
                  <span
                    aria-hidden
                    className={cx(
                      "size-4.5 rounded-pill border border-line-strong peer-checked:ring-2 peer-checked:ring-brand peer-checked:ring-offset-2 peer-checked:ring-offset-cream",
                      letters[id].dot,
                    )}
                  />
                  <span className="sr-only">{letters[id].label}</span>
                </label>
              ))}
            </fieldset>
            {(isWaiting || saving) && (
              <IconButton
                type="submit"
                icon={saving ? LoaderCircle : Check}
                label="Save headline"
                shape="plain"
                aria-busy={saving || undefined}
                className={cx(saving && "animate-spin")}
              />
            )}
          </div>
        }
      />
    </form>
  );
}

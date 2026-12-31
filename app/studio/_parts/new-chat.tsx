"use client";

import { useOrganization } from "@clerk/nextjs";
import { Send } from "lucide-react";
import { type FormEvent, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ChoicePill } from "@/components/ui/choice-pill";
import { IconButton } from "@/components/ui/icon-button";
import { SparklesSolid } from "@/components/ui/icons";
import { PromptBox } from "@/components/ui/prompt-box";
import { UploadBox } from "@/components/ui/upload-box";
import { defaultFormat } from "@/lib/studio/formats";
import { PHOTO_MAX_MB, PHOTO_TYPES, PROMPT_MAX, VARIATIONS } from "@/lib/studio/limits";
import { type UploadedPhoto, uploadPhoto } from "@/lib/studio/upload";
import { startChat } from "../actions";
import { Preview } from "./preview";
import { StudioPanel } from "./studio-panel";
import { StudioPill } from "./studio-pill";
import { useSend } from "./use-send";

type Variations = (typeof VARIATIONS)[number];

function defaultVariations(max: number): Variations {
  return max >= 3 ? 3 : 2;
}

type NewChatProps = { workspaceId: string; isTeam: boolean; maxVariations: number };

/** Its name comes from the browser's session, so it can be a moment late. */
function TeamLine({ teamId }: { teamId: string }) {
  const { organization } = useOrganization();
  const name = organization?.id === teamId ? organization.name : "your team";
  return (
    <p className="text-body text-muted">
      Everyone in <span className="font-medium text-ink">{name}</span> will see this chat.
    </p>
  );
}

/** The empty state: a product photo, what the ad should say, and how many. */
export function NewChat({ workspaceId, isTeam, maxVariations }: NewChatProps) {
  const [photo, setPhoto] = useState<UploadedPhoto | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [variations, setVariations] = useState(defaultVariations(maxVariations));
  const promptRef = useRef<HTMLTextAreaElement>(null);
  const variationsName = useId();
  const { pending, error, setError, send } = useSend();
  const busy = pending || uploading;

  async function pickPhoto(file: File) {
    setPhotoError(null);
    setUploading(true);
    const result = await uploadPhoto(file);
    setUploading(false);
    if ("error" in result) return setPhotoError(result.error);
    setPhoto(result.photo);
    promptRef.current?.focus();
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (!photo) setPhotoError("Add a product photo first.");
    if (!prompt.trim()) setError("Describe the ad first.");
    if (!photo || !prompt.trim()) return;
    // This page is kept in memory after the new chat opens, so it is cleared by hand.
    const input = { workspaceId, prompt, photoId: photo.photoId, variations };
    send(startChat, input, () => {
      setPhoto(null);
      setPrompt("");
      setVariations(defaultVariations(maxVariations));
    });
  }

  return (
    <>
      <StudioPanel label="New chat" omit="top-left">
        <StudioPill className="mt-3.5 self-start max-lg:mt-2" />
        <form
          onSubmit={handleSubmit}
          className="flex min-h-0 flex-1 flex-col lg:overflow-y-auto lg:px-2.5 lg:pb-7.75"
        >
          <h1 className="mt-6 font-display text-logo uppercase">Start with your product</h1>
          <p className="mt-1.5 text-body text-muted">
            Add a photo, describe the ad, and pick how many you want.
          </p>
          {isTeam && <TeamLine teamId={workspaceId} />}
          <UploadBox
            title="Drop a product photo here"
            hint={`JPG, PNG or WebP, up to ${PHOTO_MAX_MB} MB`}
            photoUrl={photo?.previewUrl ?? null}
            accept={PHOTO_TYPES.join(",")}
            onPick={pickPhoto}
            onClear={() => setPhoto(null)}
            loading={uploading}
            error={photoError}
            className="mt-5 lg:flex-1"
          />
          <PromptBox
            ref={promptRef}
            label="Describe your ad"
            placeholder="Describe your ad…"
            maxLength={PROMPT_MAX}
            value={prompt}
            onChange={(event) => {
              setPrompt(event.target.value);
              if (error) setError(null);
            }}
            error={error}
            trailing={
              <IconButton
                type="submit"
                icon={Send}
                label="Generate ads"
                shape="plain"
                disabled={busy}
              />
            }
            className="mt-5"
          />
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-4 max-lg:pb-2">
            <fieldset className="flex items-center gap-2.5">
              <legend className="float-left mr-1 font-display text-label uppercase">
                Variations
              </legend>
              {VARIATIONS.map((count) => (
                <ChoicePill
                  key={count}
                  name={variationsName}
                  value={count}
                  checked={count === variations}
                  disabled={count > maxVariations}
                  onChange={() => setVariations(count)}
                  className="px-4.5"
                >
                  {count}
                </ChoicePill>
              ))}
            </fieldset>
            <Button
              type="submit"
              variant="action"
              icon={SparklesSolid}
              loading={pending}
              disabled={uploading}
              className="flex-1"
            >
              Generate
            </Button>
          </div>
        </form>
      </StudioPanel>
      <Preview ads={[]} format={defaultFormat} className="max-lg:hidden" />
    </>
  );
}

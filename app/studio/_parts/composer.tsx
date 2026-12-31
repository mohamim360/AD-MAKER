"use client";

import { Crop, Pencil, Plus, Send, X } from "lucide-react";
import { type FormEvent, type RefObject, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { SparklesSolid } from "@/components/ui/icons";
import { ImageTile } from "@/components/ui/image-tile";
import { PromptBox } from "@/components/ui/prompt-box";
import type { Ad } from "@/lib/data/types";
import { PHOTO_TYPES, PROMPT_MAX } from "@/lib/studio/limits";
import { type UploadedPhoto, uploadPhoto } from "@/lib/studio/upload";
import { generateAds } from "../actions";
import { useSend } from "./use-send";

type ComposerProps = {
  chatId: string;
  selected?: Ad;
  promptRef: RefObject<HTMLTextAreaElement | null>;
  onSent: () => void;
  onResize: () => void;
};

/**
 * Every send makes a new set of ads from the chat's newest photo, with the arrow and with
 * Generate. Editing the open ad doesn't exist yet, so Edit is off.
 */
export function Composer({
  chatId,
  selected,
  promptRef,
  onSent,
  onResize,
}: ComposerProps) {
  const [prompt, setPrompt] = useState("");
  const [photo, setPhoto] = useState<UploadedPhoto | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const { pending, error, setError, send } = useSend();
  const busy = pending || uploading;

  async function pickPhoto(file: File) {
    setError(null);
    setUploading(true);
    const result = await uploadPhoto(file);
    setUploading(false);
    if ("error" in result) setError(result.error);
    else setPhoto(result.photo);
  }

  function done() {
    setPrompt("");
    setPhoto(null);
    onSent();
  }

  function generate() {
    if (busy) return;
    if (!prompt.trim()) {
      setError("Describe the ad first.");
      promptRef.current?.focus();
      return;
    }
    send(generateAds, { chatId, prompt, photoId: photo?.photoId ?? null }, done);
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    generate();
  }

  return (
    <form onSubmit={handleSubmit}>
      <input
        ref={fileInput}
        type="file"
        accept={PHOTO_TYPES.join(",")}
        tabIndex={-1}
        aria-hidden
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) pickPhoto(file);
        }}
      />
      {photo && (
        <div className="mb-2 flex items-center gap-3 px-2">
          <ImageTile
            src={photo.previewUrl}
            alt="New product photo"
            sizes="48px"
            radius="tile"
            className="size-12"
          />
          <p className="flex-1 text-small text-muted">
            New product photo. It starts a new set of ads.
          </p>
          <IconButton
            icon={X}
            label="Remove photo"
            shape="plain"
            onClick={() => setPhoto(null)}
          />
        </div>
      )}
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
        leading={
          <IconButton
            icon={Plus}
            label="Add a product photo"
            shape="plain"
            disabled={busy}
            onClick={() => fileInput.current?.click()}
          />
        }
        trailing={
          <IconButton
            type="submit"
            icon={Send}
            label="Generate ads"
            shape="plain"
            disabled={busy}
          />
        }
      />
      <div className="mt-3 flex gap-2 lg:mt-5 lg:flex-wrap lg:gap-3.5 lg:px-2.5">
        <Button
          variant="action"
          size="sm"
          icon={SparklesSolid}
          loading={pending}
          disabled={uploading}
          onClick={generate}
          className="flex-1"
        >
          Generate
        </Button>
        <Button variant="secondary" size="sm" icon={Pencil} disabled>
          Edit
        </Button>
        <Button
          variant="secondary"
          size="sm"
          icon={Crop}
          disabled={selected?.status !== "succeeded"}
          onClick={onResize}
        >
          Resize
        </Button>
        <Button
          variant="secondary"
          size="sm"
          icon={Plus}
          href="/studio"
          className="max-lg:hidden"
        >
          New chat
        </Button>
      </div>
    </form>
  );
}

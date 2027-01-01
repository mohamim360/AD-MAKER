"use client";

import { Crop, Plus, Send, X } from "lucide-react";
import { type FormEvent, type RefObject, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { SparklesSolid } from "@/components/ui/icons";
import { ImageTile } from "@/components/ui/image-tile";
import { PromptBox } from "@/components/ui/prompt-box";
import type { Ad } from "@/lib/data/types";
import { PHOTO_TYPES, PROMPT_MAX, type Tool } from "@/lib/studio/limits";
import { type UploadedPhoto, uploadPhoto } from "@/lib/studio/upload";
import { editAd, generateAds } from "../actions";
import { toolOf, tools } from "./tools";
import { useSend } from "./use-send";

type ComposerProps = {
  chatId: string;
  /** The ad an edit starts from. Missing when the open one can't be edited. */
  source?: { ad: Ad; name: string };
  /** The open ad is still being made, so it can't be edited yet. */
  waiting: boolean;
  tool: Tool;
  onTool: (tool: Tool) => void;
  canResize: boolean;
  promptRef: RefObject<HTMLTextAreaElement | null>;
  onSent: () => void;
  onResize: () => void;
};

/**
 * The arrow uses the mint tool on the open ad, and that makes a new version of it. Generate
 * makes a new set from the chat's newest photo. So does the arrow when there is no ad to
 * edit, or when a new photo is waiting in the box.
 */
export function Composer({
  chatId,
  source,
  waiting,
  tool: toolId,
  onTool,
  canResize,
  promptRef,
  onSent,
  onResize,
}: ComposerProps) {
  const [prompt, setPrompt] = useState("");
  const [photo, setPhoto] = useState<UploadedPhoto | null>(null);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState<Tool | "generate">("generate");
  const fileInput = useRef<HTMLInputElement>(null);
  const { pending, error, setError, send } = useSend();
  const busy = pending || uploading;

  const editing = photo ? undefined : source;
  const blocked = waiting && !photo;
  const tool = editing || blocked ? toolOf(toolId) : null;
  const label = tool?.send ?? "Generate ads";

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

  /** True when there is something to send. */
  function hasWords(missing: string) {
    if (prompt.trim()) return true;
    setError(missing);
    promptRef.current?.focus();
    return false;
  }

  function generate() {
    if (busy || !hasWords("Describe the ad first.")) return;
    setSending("generate");
    send(generateAds, { chatId, prompt, photoId: photo?.photoId ?? null }, done);
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!tool) return generate();
    // Enter gets here even while the arrow is off.
    if (busy || !editing) return;
    if (!hasWords(tool.missing)) return;
    setSending(tool.id);
    send(editAd, { chatId, adId: editing.ad.id, tool: tool.id, prompt }, done);
  }

  function pickTool(id: Tool) {
    onTool(id);
    setError(null);
    promptRef.current?.focus();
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
      {/* It is there while an ad is made too, or it would push the finished ad under the box. */}
      {tool && (
        <div className="mb-2 flex h-8 items-center gap-2.5 px-2">
          {editing && (
            <ImageTile
              src={editing.ad.images?.square.src}
              alt=""
              sizes="32px"
              radius="tile"
              className="size-8"
            />
          )}
          <p className="text-small text-muted">
            {editing ? `Edits ${editing.name}, 1 generation` : "You can edit it when it’s finished."}
          </p>
        </div>
      )}
      <PromptBox
        ref={promptRef}
        label={tool ? tool.placeholder.replace("…", "") : "Describe your ad"}
        placeholder={tool?.placeholder ?? "Describe your ad…"}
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
            label={label}
            shape="plain"
            disabled={busy || blocked}
          />
        }
      />
      <div className="mt-3 flex flex-wrap gap-2 lg:mt-5 lg:gap-3.5 lg:px-2.5">
        <Button
          variant="action"
          size="sm"
          icon={SparklesSolid}
          loading={pending && sending === "generate"}
          disabled={busy}
          onClick={generate}
          className="flex-1"
        >
          Generate
        </Button>
        {/* One row of their own on phones, above the others. The narrowest have no room for icons. */}
        <div className="flex gap-2 max-lg:order-first max-lg:w-full lg:contents">
          {tools.map(({ id, label: name, icon }) => (
            <Button
              key={id}
              variant={editing && id === toolId ? "mint" : "secondary"}
              size="sm"
              icon={icon}
              loading={pending && sending === id}
              disabled={!editing || busy}
              aria-pressed={editing !== undefined && id === toolId}
              onClick={() => pickTool(id)}
              className="max-lg:flex-auto max-[24rem]:[&>svg]:hidden"
            >
              {name}
            </Button>
          ))}
        </div>
        <Button
          variant="secondary"
          size="sm"
          icon={Crop}
          disabled={!canResize}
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

"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { ChoicePill } from "@/components/ui/choice-pill";
import { cx } from "@/components/ui/cx";
import type { Ad, Chat, People } from "@/lib/data/types";
import {
  editableAd,
  failedAds,
  isFinished,
  leadAd,
  newestAds,
  versionsOf,
} from "@/lib/studio/ads";
import { defaultFormat } from "@/lib/studio/formats";
import type { Tool } from "@/lib/studio/limits";
import { retryAds, selectAd } from "../actions";
import { Composer } from "./composer";
import { Conversation } from "./conversation";
import { Preview } from "./preview";
import { StudioPanel } from "./studio-panel";
import { StudioPill } from "./studio-pill";
import { useLiveMessages } from "./use-live-messages";
import { useSend } from "./use-send";

type View = "chat" | "preview";
const views: { id: View; label: string }[] = [
  { id: "chat", label: "Chat" },
  { id: "preview", label: "Preview" },
];

/** `people` are the senders in a team chat, and null in a personal one. */
type ChatWorkspaceProps = { chat: Chat; people: People | null };

/** The conversation and the preview. Desktop shows both, phones one at a time. */
export function ChatWorkspace({ chat, people }: ChatWorkspaceProps) {
  const { messages, offline } = useLiveMessages(chat.messages);
  const [view, setView] = useState<View>("chat");
  // A place and not an id, so a retried ad stays selected.
  const [picked, setPicked] = useState<{ messageId: string; index: number } | null>(null);
  const [format, setFormat] = useState(defaultFormat);
  const [resizing, setResizing] = useState(false);
  const [tool, setTool] = useState<Tool>("edit");
  const retry = useSend();
  const viewName = useId();
  const promptRef = useRef<HTMLTextAreaElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const messageCount = messages.length;
  const router = useRouter();

  const ads = messages.flatMap((message) => message.ads);
  const selected =
    messages.find((message) => message.id === picked?.messageId)?.ads[picked?.index ?? 0] ??
    ads.find((ad) => ad.id === chat.selectedAdId) ??
    leadAd(newestAds(messages));
  const setOf = (ad?: Ad) => messages.find((message) => ad && message.ads.includes(ad));

  const versions = selected ? versionsOf(messages, selected) : [];
  const areVersions = versions.length > 1;
  const siblings = areVersions ? versions : (setOf(selected)?.ads ?? []);
  const source = editableAd(messages, selected);
  const sourceName = `${areVersions ? "version" : "ad"} ${source ? siblings.indexOf(source) + 1 : ""}`;

  // Try again shows up below a set when it fails, so that scrolls to the end too.
  const canRetryNewest = failedAds(newestAds(messages)).length > 0;

  // Phones scroll the page and desktop scrolls the panel. This moves whichever it is.
  useEffect(() => {
    if (view === "chat") endRef.current?.scrollIntoView({ block: "end" });
    else window.scrollTo({ top: 0 });
  }, [view, messageCount, canRetryNewest]);

  // A failed ad gives its credit back, and only the server knows the header's new number.
  const allFinished = ads.every(isFinished);
  const wasMaking = useRef(false);
  useEffect(() => {
    if (wasMaking.current && allFinished) router.refresh();
    wasMaking.current = !allFinished;
  }, [allFinished, router]);

  function select(ad: Ad) {
    const message = setOf(ad);
    if (!message) return;
    setPicked({ messageId: message.id, index: message.ads.indexOf(ad) });
    setView("preview");
    retry.setError(null);
    // Only remembers the choice for next time, so a failure changes nothing on screen.
    if (ad.status === "succeeded") selectAd({ chatId: chat.id, adId: ad.id }).catch(() => {});
  }

  function startEdit() {
    // Phones hide the box behind the preview, and only a box on screen can take the cursor.
    flushSync(() => {
      setTool("edit");
      setView("chat");
    });
    promptRef.current?.focus();
  }

  return (
    <>
      <fieldset className="sticky top-15.5 z-10 -mx-4 grid grid-cols-2 gap-2 bg-cream px-4 pb-3 lg:hidden">
        <legend className="sr-only">View</legend>
        {views.map(({ id, label }) => (
          <ChoicePill
            key={id}
            name={viewName}
            value={id}
            checked={view === id}
            onChange={() => setView(id)}
            className="uppercase"
          >
            {label}
          </ChoicePill>
        ))}
      </fieldset>

      <StudioPanel
        label="Conversation"
        omit="top-left"
        className={cx(view !== "chat" && "max-lg:hidden")}
      >
        <StudioPill className="mt-3.5 self-start max-lg:hidden" />
        <div className="flex-1 max-lg:py-3 lg:-mr-2 lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain lg:pt-9.5 lg:pr-7.5 lg:pb-3 lg:pl-3.75">
          <Conversation
            messages={messages}
            people={people}
            selected={selected}
            onSelect={select}
            offline={offline}
          />
          <div ref={endRef} className="h-3 max-lg:scroll-mb-54" />
        </div>
        <div className="max-lg:sticky max-lg:bottom-0 max-lg:-mx-4 max-lg:bg-cream max-lg:px-4 max-lg:pt-2 max-lg:pb-4 lg:mt-4 lg:pb-7.75">
          <Composer
            chatId={chat.id}
            source={source && { ad: source, name: sourceName }}
            waiting={selected !== undefined && !isFinished(selected)}
            tool={tool}
            onTool={setTool}
            canResize={selected?.status === "succeeded"}
            promptRef={promptRef}
            onSent={() => {
              setPicked(null);
              setTool("edit");
              setView("chat");
            }}
            onResize={() => {
              setResizing(true);
              setView("preview");
            }}
          />
        </div>
      </StudioPanel>

      <Preview
        ads={siblings}
        areVersions={areVersions}
        selected={selected}
        onSelect={select}
        format={format}
        onFormat={setFormat}
        resizing={resizing}
        onResize={() => setResizing(!resizing)}
        onEdit={source && startEdit}
        onRetry={() => selected && retry.send(retryAds, { adIds: [selected.id] })}
        retrying={retry.pending}
        error={retry.error}
        className={cx(view !== "preview" && "max-lg:hidden")}
      />
    </>
  );
}

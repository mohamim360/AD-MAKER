"use client";

import { ArrowDown, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import {
  type ReactNode,
  useEffect,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
import { whenFocused } from "@/app/_parts/use-tab";
import { Button } from "@/components/ui/button";
import { ChoicePill } from "@/components/ui/choice-pill";
import { cx } from "@/components/ui/cx";
import type { Ad, AdFormat, Chat, People } from "@/lib/data/types";
import {
  editableAd,
  failedAds,
  isFinished,
  isSettled,
  leadAd,
  newestAds,
  versionsOf,
} from "@/lib/studio/ads";
import { defaultFormat } from "@/lib/studio/formats";
import type { Tool } from "@/lib/studio/limits";
import { fillSides, retryAds, selectAd, setHeadline } from "../actions";
import { Composer } from "./composer";
import { Conversation } from "./conversation";
import { Notice } from "./notice";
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

type ChatWorkspaceProps = {
  chat: Chat;
  /** The senders in a team chat, and null in a personal one. */
  people: People | null;
  /** Set while the open space can't make ads: why, and what replaces the message box. */
  blocked: { why: string; notice: ReactNode } | null;
};

/** The conversation and the preview. Desktop shows both, phones one at a time. */
export function ChatWorkspace({ chat, people: peopleFromServer, blocked }: ChatWorkspaceProps) {
  const live = useLiveMessages(chat, peopleFromServer, keepPlace);
  const { messages, people, offline, gone } = live;
  const [view, setView] = useState<View>("chat");
  // A place and not an id, so a retried ad stays selected.
  const [picked, setPicked] = useState<{ messageId: string; index: number } | null>(null);
  const [wanted, setWanted] = useState<{ format: AdFormat; adId?: string }>({
    format: defaultFormat,
  });
  const [resizing, setResizing] = useState(false);
  const [tool, setTool] = useState<Tool>("edit");
  const retry = useSend();
  const fill = useSend();
  const headline = useSend();
  const viewName = useId();
  const promptRef = useRef<HTMLTextAreaElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const atEnd = useRef(true);
  const [hasNews, setHasNews] = useState(false);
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

  // A 16:9 is offered only on the ad it was picked for. Another ad without one opens as usual.
  const hasWanted = wanted.adId === selected?.id || selected?.images?.[wanted.format];
  const format = wanted.format === "wide" && !hasWanted ? defaultFormat : wanted.format;

  // Try again shows up below a set when it fails, so that scrolls to the end too.
  const canRetryNewest = failedAds(newestAds(messages)).length > 0;

  // Phones scroll the page and desktop scrolls the panel. This moves whichever it is.
  function scrollToEnd() {
    atEnd.current = true;
    endRef.current?.scrollIntoView({ block: "end" });
  }

  useLayoutEffect(() => {
    if (view === "chat") scrollToEnd();
    else window.scrollTo({ top: 0 });
  }, [view]);

  // Someone who reads further up stays there. This runs before the end is looked at again.
  useLayoutEffect(() => {
    if (atEnd.current) endRef.current?.scrollIntoView({ block: "end" });
  }, [messageCount, canRetryNewest]);

  useEffect(() => {
    const end = endRef.current;
    if (!end) return;
    const observer = new IntersectionObserver(([{ isIntersecting }]) => {
      atEnd.current = isIntersecting;
      if (isIntersecting) setHasNews(false);
    });
    observer.observe(end);
    return () => observer.disconnect();
  }, [gone]);

  /** Runs before a teammate's change is shown, so it doesn't move what is on screen. */
  function keepPlace(isPrompt: boolean) {
    // Without a pick the newest ads open by themselves, and those are about to be newer.
    const message = setOf(selected);
    if (!picked && selected && message) {
      setPicked({ messageId: message.id, index: message.ads.indexOf(selected) });
    }
    if (isPrompt && !atEnd.current) setHasNews(true);
  }

  // A failed ad gives its generation back, and only the server knows the header's new number.
  const allFinished = ads.every(isSettled);
  const wasMaking = useRef(false);
  const refresh = useEffectEvent(() => {
    // It can bring a teammate's prompt along.
    if (people) keepPlace(false);
    router.refresh();
  });
  useEffect(() => {
    const isDone = wasMaking.current && allFinished;
    wasMaking.current = !allFinished;
    if (isDone) return whenFocused(refresh);
  }, [allFinished]);

  function select(ad: Ad) {
    const message = setOf(ad);
    if (!message) return;
    setPicked({ messageId: message.id, index: message.ads.indexOf(ad) });
    setView("preview");
    for (const { setError } of [retry, fill, headline]) setError(null);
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

  if (gone) {
    return (
      <Notice title="No chat here" text="This chat isn’t available any more.">
        <Button variant="action" icon={Plus} href="/studio">
          New chat
        </Button>
      </Notice>
    );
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
            canRetry={!blocked}
            offline={offline}
          />
          <div ref={endRef} className="h-3 max-lg:scroll-mb-54" />
        </div>
        <div className="max-lg:sticky max-lg:bottom-0 max-lg:-mx-4 max-lg:bg-cream max-lg:px-4 max-lg:pt-2 max-lg:pb-4 lg:relative lg:mt-4 lg:pb-7.75">
          <div
            role="status"
            className="pointer-events-none absolute inset-x-0 bottom-full flex justify-center pb-3"
          >
            {hasNews && (
              <Button
                variant="mint"
                size="sm"
                icon={ArrowDown}
                onClick={scrollToEnd}
                className="pointer-events-auto"
              >
                New message
              </Button>
            )}
          </div>
          {blocked ? (
            blocked.notice
          ) : (
            <Composer
              chatId={chat.id}
              source={source && { ad: source, name: sourceName }}
              waiting={selected !== undefined && !isFinished(selected)}
              tool={tool}
              onTool={setTool}
              canResize={selected?.status === "succeeded"}
              promptRef={promptRef}
              onSent={() => {
                scrollToEnd();
                setPicked(null);
                setTool("edit");
                setView("chat");
              }}
              onResize={() => {
                setResizing(true);
                setView("preview");
              }}
            />
          )}
        </div>
      </StudioPanel>

      <Preview
        ads={siblings}
        areVersions={areVersions}
        selected={selected}
        onSelect={select}
        format={format}
        onFormat={(id) => {
          setWanted({ format: id, adId: selected?.id });
          fill.setError(null);
        }}
        resizing={resizing}
        onResize={() => setResizing(!resizing)}
        blocked={blocked?.why}
        onEdit={source && startEdit}
        onRetry={() => selected && retry.send(retryAds, { adIds: [selected.id] })}
        retrying={retry.pending}
        onFill={() => selected && fill.send(fillSides, { chatId: chat.id, adId: selected.id })}
        filling={fill.pending}
        onHeadline={(words) =>
          selected && headline.send(setHeadline, { chatId: chat.id, adId: selected.id, ...words })
        }
        savingHeadline={headline.pending}
        headlineError={headline.error}
        error={retry.error ?? fill.error}
        className={cx(view !== "preview" && "max-lg:hidden")}
      />
    </>
  );
}

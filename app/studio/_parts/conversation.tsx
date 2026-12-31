"use client";

import { RotateCw } from "lucide-react";
import { AdTile } from "@/components/ui/ad-tile";
import { Button } from "@/components/ui/button";
import { ChatBubble } from "@/components/ui/chat-bubble";
import { cx } from "@/components/ui/cx";
import type { Ad, Message } from "@/lib/data/types";
import { isFinished } from "@/lib/studio/ads";
import { retryAds } from "../actions";
import { LocalTime } from "./local-time";
import { useSend } from "./use-send";

type ConversationProps = {
  messages: Message[];
  selected?: Ad;
  onSelect: (messageId: string, index: number) => void;
  offline: boolean;
};

/** A set's failed ads, once all of its ads are finished. */
function failedAds({ ads }: Message) {
  if (!ads.every(isFinished)) return [];
  return ads.filter((ad) => ad.status === "failed").map((ad) => ad.id);
}

/** Makes new ads in the places of a set's failed ones. */
function RetrySet({ adIds }: { adIds: string[] }) {
  const { pending, error, send } = useSend();
  return (
    <div className="mt-3.5 px-1.5 lg:mr-5 lg:ml-auto lg:max-w-111.5 lg:px-0">
      <Button
        variant="secondary"
        size="sm"
        icon={RotateCw}
        loading={pending}
        onClick={() => send(retryAds, { adIds })}
      >
        Try again
      </Button>
      {error && (
        <p role="alert" className="mt-2 text-small text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

export function Conversation({ messages, selected, onSelect, offline }: ConversationProps) {
  const running = messages.findLast((message) => !message.ads.every(isFinished));

  return (
    <>
      <ol className="grid gap-6 lg:gap-8">
        {messages.map((message) => {
          const failed = failedAds(message);
          return (
            <li key={message.id}>
              <ChatBubble
                author={message.author}
                text={message.text}
                photoUrl={message.photoUrl}
                time={<LocalTime iso={message.createdAt} show="time" />}
              />
              {message.ads.length > 0 && (
                <div
                  className={cx(
                    "mt-6 grid gap-3.5 px-1.5 lg:mt-7 lg:mr-5 lg:ml-auto lg:max-w-111.5 lg:px-0",
                    message.ads.length === 4 ? "grid-cols-2 lg:grid-cols-4" : "grid-cols-3",
                  )}
                >
                  {message.ads.map((ad, index) => (
                    <AdTile
                      key={ad.id}
                      status={ad.status}
                      src={ad.images?.square.src}
                      alt={`Ad ${index + 1}`}
                      selected={ad === selected}
                      onClick={() => onSelect(message.id, index)}
                      className="h-37 max-lg:h-32"
                    />
                  ))}
                </div>
              )}
              {failed.length > 0 && <RetrySet adIds={failed} />}
            </li>
          );
        })}
      </ol>
      <p role="status" className="sr-only">
        {running &&
          `${running.ads.filter(isFinished).length} of ${running.ads.length} ads finished`}
      </p>
      {offline && (
        <p role="alert" className="mt-5 text-center text-small text-danger">
          Connection lost. Trying again.
        </p>
      )}
    </>
  );
}

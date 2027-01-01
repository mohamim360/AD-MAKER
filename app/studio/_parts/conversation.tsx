"use client";

import { RotateCw } from "lucide-react";
import { AdTile } from "@/components/ui/ad-tile";
import { Button } from "@/components/ui/button";
import { ChatBubble } from "@/components/ui/chat-bubble";
import { cx } from "@/components/ui/cx";
import type { Ad, Message, People } from "@/lib/data/types";
import { failedAds, isFinished } from "@/lib/studio/ads";
import { retryAds } from "../actions";
import { LocalTime } from "./local-time";
import { toolOf } from "./tools";
import { useSend } from "./use-send";

type ConversationProps = {
  messages: Message[];
  people: People | null;
  selected?: Ad;
  onSelect: (ad: Ad) => void;
  /** Off while the open space can't make ads. */
  canRetry: boolean;
  offline: boolean;
};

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

export function Conversation({
  messages,
  people,
  selected,
  onSelect,
  canRetry,
  offline,
}: ConversationProps) {
  const running = messages.findLast((message) => !message.ads.every(isFinished));

  return (
    <>
      <ol className="grid gap-6 lg:gap-8">
        {messages.map((message) => {
          const failed = failedAds(message.ads);
          return (
            <li key={message.id}>
              <ChatBubble
                author={message.author}
                sender={message.senderId ? people?.[message.senderId] : null}
                text={message.text}
                photoUrl={message.photoUrl}
                edit={message.edit && { ...toolOf(message.edit.tool), ...message.edit }}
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
                      alt={ad.parentId ? "New version" : `Ad ${index + 1}`}
                      selected={ad === selected}
                      onClick={() => onSelect(ad)}
                      className="h-37 max-lg:h-32"
                    />
                  ))}
                </div>
              )}
              {canRetry && failed.length > 0 && <RetrySet adIds={failed.map((ad) => ad.id)} />}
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

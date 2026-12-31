"use client";

import { AdTile } from "@/components/ui/ad-tile";
import { ChatBubble } from "@/components/ui/chat-bubble";
import { cx } from "@/components/ui/cx";
import type { Ad, Message } from "@/lib/data/types";
import { isFinished } from "@/lib/studio/ads";
import { LocalTime } from "./local-time";

type ConversationProps = {
  messages: Message[];
  selected?: Ad;
  onSelect: (messageId: string, index: number) => void;
  offline: boolean;
};

export function Conversation({ messages, selected, onSelect, offline }: ConversationProps) {
  const running = messages.findLast((message) => !message.ads.every(isFinished));
  // Until real ads exist, a sent message gets no reply. The first real ads remove this.
  const unanswered = messages.at(-1)?.ads.length === 0;

  return (
    <>
      <ol className="grid gap-6 lg:gap-8">
        {messages.map((message) => (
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
          </li>
        ))}
      </ol>
      <p role="status" className="sr-only">
        {running &&
          `${running.ads.filter(isFinished).length} of ${running.ads.length} ads finished`}
      </p>
      {unanswered && (
        <p className="mt-5 text-center text-small text-muted">
          Saved. Making ads isn’t connected yet, so no credits were used.
        </p>
      )}
      {offline && (
        <p role="alert" className="mt-5 text-center text-small text-danger">
          Connection lost. Trying again.
        </p>
      )}
    </>
  );
}

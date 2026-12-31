import { UserRound } from "lucide-react";
import type { ReactNode } from "react";
import type { IconType } from "./icons";
import { ImageTile } from "./image-tile";
import { Logo } from "./logo";
import { Pill } from "./pill";

type ChatBubbleProps = {
  author: "user" | "assistant";
  /** Line breaks are kept. */
  text: string;
  time?: ReactNode;
  /** The product photo sent with the message. */
  photoUrl?: string | null;
  /** The change the message asks for, and a picture of the ad it is about. */
  edit?: { label: string; icon: IconType; sourceUrl: string } | null;
};

export function ChatBubble({ author, text, time, photoUrl, edit }: ChatBubbleProps) {
  return (
    <div className="flex items-start gap-3 lg:gap-3.75">
      {author === "user" ? (
        <span className="flex size-10.5 shrink-0 items-center justify-center rounded-pill bg-mint-soft">
          <UserRound role="img" aria-label="You" className="size-6" strokeWidth={1.5} />
        </span>
      ) : (
        <span className="flex size-10.5 shrink-0 items-center justify-center rounded-pill border border-line-soft">
          <Logo markOnly className="[&>svg]:h-3.5" />
        </span>
      )}
      <div className="min-w-0 flex-1 rounded-panel border border-line-soft px-4 py-2.5 lg:px-5">
        {photoUrl && (
          <ImageTile
            src={photoUrl}
            alt="Product photo"
            sizes="96px"
            radius="tile"
            className="mt-1.5 mb-3 size-24"
          />
        )}
        {edit && (
          <div className="mt-1 mb-2.5 flex items-center gap-2.5">
            <ImageTile
              src={edit.sourceUrl}
              alt="The ad this starts from"
              sizes="40px"
              radius="tile"
              className="size-10"
            />
            <Pill variant="sage" size="sm" icon={edit.icon}>
              {edit.label}
            </Pill>
          </div>
        )}
        <div className="flex items-end gap-3">
          <div className="grid min-w-0 flex-1 gap-3 text-body break-words whitespace-pre-line">
            {text.split(/\n{2,}/).map((paragraph, index) => (
              <p key={index}>{paragraph}</p>
            ))}
          </div>
          {time && (
            // The width is held, because the time arrives after the text and would wrap it again.
            <span className="min-w-10 shrink-0 text-right font-display text-small text-muted">
              {time}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

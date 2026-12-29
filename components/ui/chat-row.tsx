import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cx } from "./cx";
import { ImageTile } from "./image-tile";

type ChatRowProps = Omit<ComponentProps<typeof Link>, "title" | "children"> & {
  title: string;
  date: ReactNode;
  photoUrl: string | null;
  active?: boolean;
  /** Sits above the link, so it keeps its own clicks. */
  menu?: ReactNode;
};

/** One chat in the list. The whole row is the link. */
export function ChatRow({
  title,
  date,
  photoUrl,
  active = false,
  menu,
  className,
  ...props
}: ChatRowProps) {
  return (
    <div
      className={cx(
        "relative flex h-20 items-center gap-3.5 rounded-panel pr-1 pl-2 transition-colors",
        active ? "bg-mint" : "hover:bg-cream-hover",
        className,
      )}
    >
      <ImageTile
        src={photoUrl ?? undefined}
        alt=""
        sizes="66px"
        radius="tile"
        className="size-16.5 shrink-0"
      />
      <div className="min-w-0 flex-1">
        <Link
          {...props}
          aria-current={active ? "page" : undefined}
          className="block truncate text-body font-medium tracking-tight outline-none after:absolute after:inset-0 after:rounded-panel focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-ink data-[show=focus]:after:outline-2 data-[show=focus]:after:outline-offset-2 data-[show=focus]:after:outline-ink"
        >
          {title}
        </Link>
        <span className="block font-display text-caption text-muted">{date}</span>
      </div>
      {menu && <div className="relative -ml-2">{menu}</div>}
    </div>
  );
}

"use client";

import { Menu as MenuIcon, Plus } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ChatRow } from "@/components/ui/chat-row";
import { Divider } from "@/components/ui/divider";
import { Drawer } from "@/components/ui/drawer";
import { IconButton } from "@/components/ui/icon-button";
import type { ChatSummary } from "@/lib/data/types";
import { headerLinks } from "@/lib/links";
import { AccountMenu } from "./account-menu";
import { ChatMenu } from "./chat-menu";
import { LocalTime } from "./local-time";
import { StudioPanel } from "./studio-panel";

type ChatListProps = {
  chats: ChatSummary[];
  /** How many more there are that the plan doesn't show. */
  hidden: number;
  openChatId: string | null;
  onNavigate?: () => void;
};

function HiddenChats({ hidden, onNavigate }: Pick<ChatListProps, "hidden" | "onNavigate">) {
  const isOne = hidden === 1;
  return (
    <p className="mt-3 px-2 text-small text-muted">
      {hidden} older {isOne ? "chat is" : "chats are"} hidden.{" "}
      <Link
        href={headerLinks.pricing}
        onClick={onNavigate}
        className="focus-ring rounded-check text-ink underline underline-offset-4 hover:text-muted"
      >
        Upgrade to see {isOne ? "it" : "them"}
      </Link>
      .
    </p>
  );
}

function ChatList({ chats, hidden, openChatId, onNavigate }: ChatListProps) {
  return (
    <>
      <Button
        variant="mint"
        size="lg"
        icon={Plus}
        href="/studio"
        onClick={onNavigate}
        className="shrink-0 lg:mx-2.5"
      >
        New chat
      </Button>
      <h2 className="mt-7 px-2 font-display text-tab font-normal text-muted uppercase">
        Recent
      </h2>
      <Divider className="mt-5.5 mb-3" />
      {chats.length === 0 ? (
        <p className="px-2 text-body text-muted">
          {hidden ? "No recent chats." : "No chats yet. Your first ad starts one."}
        </p>
      ) : (
        <ul className="-mx-1 min-h-0 flex-1 overflow-y-auto overscroll-contain p-1">
          {chats.map((chat) => {
            const active = chat.id === openChatId;
            return (
              <li key={chat.id}>
                <ChatRow
                  href={`/studio/${chat.id}`}
                  title={chat.title}
                  date={<LocalTime iso={chat.updatedAt} show="recent" />}
                  photoUrl={chat.thumbnailUrl}
                  active={active}
                  onClick={onNavigate}
                  menu={
                    chat.canDelete && (
                      <ChatMenu
                        chatId={chat.id}
                        title={chat.title}
                        openChatId={openChatId}
                      />
                    )
                  }
                />
                {active ? <div className="h-2.75" /> : <Divider className="my-1.25" />}
              </li>
            );
          })}
        </ul>
      )}
      {hidden > 0 && <HiddenChats hidden={hidden} onNavigate={onNavigate} />}
    </>
  );
}

/** A panel on desktop. On phones, a bar with a button that opens the same list. */
export function ChatSidebar({ chats, hidden }: Pick<ChatListProps, "chats" | "hidden">) {
  const { chatId } = useParams<{ chatId?: string }>();
  const [open, setOpen] = useState(false);
  const openChatId = chatId ?? null;
  const title = chats.find((chat) => chat.id === openChatId)?.title;

  return (
    <>
      <div className="sticky top-0 z-20 -mx-4 flex h-15.5 items-center gap-2 bg-cream px-4 lg:hidden">
        <IconButton icon={MenuIcon} label="Open chats" onClick={() => setOpen(true)} />
        <p className="min-w-0 flex-1 truncate px-1 text-body font-medium">
          {title ?? "New chat"}
        </p>
        <Drawer open={open} onClose={() => setOpen(false)} title="Chats">
          <ChatList
            chats={chats}
            hidden={hidden}
            openChatId={openChatId}
            onNavigate={() => setOpen(false)}
          />
          <Divider className="mt-auto mb-2" />
          <AccountMenu />
        </Drawer>
      </div>
      <StudioPanel label="Chats" className="max-lg:hidden">
        <div className="flex min-h-0 flex-1 flex-col pt-10.5">
          <ChatList chats={chats} hidden={hidden} openChatId={openChatId} />
        </div>
        <Divider className="mt-3 mb-2" />
        <AccountMenu className="mx-2 mb-2" />
      </StudioPanel>
    </>
  );
}

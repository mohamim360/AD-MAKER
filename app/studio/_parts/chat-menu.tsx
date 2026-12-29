"use client";

import { Trash2 } from "lucide-react";
import { unstable_rethrow } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Menu } from "@/components/ui/menu";
import { deleteChat } from "../actions";

type ChatMenuProps = { chatId: string; title: string; openChatId: string | null };

export function ChatMenu({ chatId, title, openChatId }: ChatMenuProps) {
  const [confirming, setConfirming] = useState(false);
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();

  function remove() {
    setFailed(false);
    startTransition(async () => {
      try {
        await deleteChat({ chatId, openChatId });
      } catch (problem) {
        // Leaving a deleted chat is a redirect, which Next.js handles itself.
        unstable_rethrow(problem);
        setFailed(true);
      }
    });
  }

  return (
    <Menu label={`Options for ${title}`} onClose={() => setConfirming(false)}>
      {confirming ? (
        <div className="grid gap-3">
          <p className="text-small">Delete this chat and its ads? You can’t undo it.</p>
          {failed && (
            <p role="alert" className="text-small text-danger">
              That didn’t work. Try again.
            </p>
          )}
          <Button size="sm" loading={pending} onClick={remove}>
            Delete
          </Button>
        </div>
      ) : (
        <Button
          variant="secondary"
          size="sm"
          icon={Trash2}
          className="w-full"
          onClick={() => setConfirming(true)}
        >
          Delete chat
        </Button>
      )}
    </Menu>
  );
}

"use client";

import { useEffect, useState } from "react";
import type { Message } from "@/lib/data/types";
import { isFinished } from "@/lib/studio/ads";

const POLL_MS = 2_000;
const TIMEOUT_MS = 10_000;

/** The current message, or null if it is gone. */
async function fetchMessage(id: string, signal: AbortSignal): Promise<Message | null> {
  const response = await fetch(`/api/messages/${encodeURIComponent(id)}`, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)]),
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Status ${response.status}`);
  return response.json();
}

/** The chat's messages, kept fresh while any of their ads are unfinished. */
export function useLiveMessages(fromServer: Message[]) {
  const [live, setLive] = useState({
    fromServer,
    updates: new Map<string, Message>(),
  });
  const [offline, setOffline] = useState(false);

  // A new render from the server is newer than anything polled before it.
  if (live.fromServer !== fromServer) setLive({ fromServer, updates: new Map() });

  const messages = fromServer.map((message) => live.updates.get(message.id) ?? message);
  const unfinished = messages
    .filter((message) => !message.ads.every(isFinished))
    .map((message) => message.id)
    .join(",");

  useEffect(() => {
    if (!unfinished) return;
    const controller = new AbortController();
    const { signal } = controller;
    let timer = setTimeout(poll, POLL_MS);

    async function poll() {
      try {
        const answers = await Promise.all(
          unfinished.split(",").map((id) => fetchMessage(id, signal)),
        );
        if (signal.aborted) return;
        const found = answers.filter((message) => message !== null);
        setOffline(false);
        setLive((state) => ({
          ...state,
          updates: new Map([
            ...state.updates,
            ...found.map((message) => [message.id, message] as const),
          ]),
        }));
        if (!found.length) return;
      } catch {
        if (signal.aborted) return;
        setOffline(true);
      }
      timer = setTimeout(poll, POLL_MS);
    }

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [fromServer, unfinished]);

  return { messages, offline: offline && unfinished !== "" };
}

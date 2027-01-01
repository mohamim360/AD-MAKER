"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { useTab } from "@/app/_parts/use-tab";
import type { Chat, ChatNews, Message, People } from "@/lib/data/types";
import { isSettled } from "@/lib/studio/ads";

/** While an ad is made. */
const AD_POLL_MS = 2_000;
/** For teammates' prompts, while the chat is on screen. */
const TEAM_POLL_MS = 5_000;

type LiveChat = {
  /** The render this started from. */
  chat: Chat;
  messages: Message[];
  people: People | null;
  attempts: number;
  /** Replies polled since then. */
  updates: Map<string, Message>;
  gone: boolean;
};

const startFrom = (chat: Chat, people: People | null): LiveChat => ({
  chat,
  messages: chat.messages,
  people,
  attempts: chat.attempts,
  updates: new Map(),
  gone: false,
});

/**
 * The chat's messages, kept fresh while any of their ads or fills are unfinished, and in a
 * team chat for as long as it is on screen. `onNews` runs just before a teammate's change
 * shows up, and says if there is a new prompt.
 */
export function useLiveMessages(
  chat: Chat,
  peopleFromServer: People | null,
  onNews: (isPrompt: boolean) => void,
) {
  const [live, setLive] = useState(() => startFrom(chat, peopleFromServer));
  const [offline, setOffline] = useState(false);
  const { workspaceId, ask } = useTab();

  // A new render from the server is newer than anything polled before it.
  if (live.chat !== chat) setLive(startFrom(chat, peopleFromServer));

  const { people, attempts, gone } = live;
  const messages = live.messages.map((message) => live.updates.get(message.id) ?? message);
  const unfinished = messages
    .filter((message) => !message.ads.every(isSettled))
    .map((message) => message.id)
    .join(",");
  // While the tab switches to another team, this chat is no longer its to ask about.
  const isHere = workspaceId === chat.workspaceId;
  const isShared = isHere && people !== null && !gone;

  useEffect(() => {
    if (!isHere || !unfinished) return;
    const controller = new AbortController();
    const { signal } = controller;
    let timer = setTimeout(poll, AD_POLL_MS);

    /** The current reply, or null if it is gone. */
    async function askFor(id: string): Promise<Message | null> {
      const response = await ask(`/api/messages/${encodeURIComponent(id)}`, signal);
      if (response.status === 404) return null;
      if (!response.ok) throw new Error(`Status ${response.status}`);
      return response.json();
    }

    async function poll() {
      try {
        const answers = await Promise.all(unfinished.split(",").map(askFor));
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
      timer = setTimeout(poll, AD_POLL_MS);
    }

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [chat, isHere, unfinished, ask]);

  const showNews = useEffectEvent((news: ChatNews) => {
    const known = new Set(messages.map(({ id }) => id));
    onNews(news.messages.some(({ id }) => !known.has(id)));
    setLive((state) => ({ ...state, ...news, updates: new Map() }));
  });

  useEffect(() => {
    if (!isShared) return;
    const controller = new AbortController();
    const { signal } = controller;
    let timer = setTimeout(poll, TEAM_POLL_MS);
    let asking = false;

    async function poll() {
      clearTimeout(timer);
      if (asking || document.visibilityState !== "visible") return;
      asking = true;
      try {
        const response = await ask(`/api/chats/${chat.id}?seen=${attempts}`, signal);
        if (response.status === 404) return setLive((state) => ({ ...state, gone: true }));
        if (!response.ok) throw new Error(`Status ${response.status}`);
        const news: ChatNews | null = response.status === 204 ? null : await response.json();
        if (signal.aborted) return;
        if (news) showNews(news);
        setOffline(false);
      } catch {
        if (signal.aborted) return;
        setOffline(true);
      }
      asking = false;
      timer = setTimeout(poll, TEAM_POLL_MS);
    }

    // It stops while the tab is hidden, and asks at once when it is back.
    document.addEventListener("visibilitychange", poll, { signal });
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [chat, isShared, attempts, ask]);

  return { messages, people, gone, offline: offline && (isShared || unfinished !== "") };
}

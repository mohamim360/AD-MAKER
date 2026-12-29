"use client";

import { unstable_rethrow } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import type { ActionResult } from "../actions";

/** `crypto.randomUUID` is missing when a phone opens the dev server by its IP address. */
function newRequestId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
}

/**
 * Sends one action at a time. If the answer never arrives, sending the same content
 * again reuses its `requestId`, so the server can tell it already ran.
 */
export function useSend() {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const unanswered = useRef<{ content: string; requestId: string } | null>(null);

  function send<Input>(
    action: (input: Input & { requestId: string }) => Promise<ActionResult>,
    input: Input,
    onDone?: () => void,
  ) {
    if (pending) return;
    const content = JSON.stringify(input);
    if (unanswered.current?.content !== content) {
      unanswered.current = { content, requestId: newRequestId() };
    }
    const { requestId } = unanswered.current;

    setError(null);
    startTransition(async () => {
      try {
        const result = await action({ ...input, requestId });
        unanswered.current = null;
        setError(result.error);
        if (!result.error) onDone?.();
      } catch (problem) {
        try {
          unstable_rethrow(problem);
        } catch (redirect) {
          // The action worked and is moving to another page.
          unanswered.current = null;
          onDone?.();
          throw redirect;
        }
        setError("That didn’t send. Check your connection and try again.");
      }
    });
  }

  return { pending, error, setError, send };
}

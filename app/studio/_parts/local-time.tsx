"use client";

import { useSyncExternalStore } from "react";

type LocalTimeProps = {
  iso: string;
  /** `recent` shows the time for today and the date before that. */
  show: "time" | "recent";
};

function format(iso: string, show: LocalTimeProps["show"]) {
  const date = new Date(iso);
  const today = date.toDateString() === new Date().toDateString();
  return show === "time" || today
    ? date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })
    : date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

const neverChanges = () => () => {};

/** Empty on the server, which doesn't know the reader's time zone. */
export function LocalTime({ iso, show }: LocalTimeProps) {
  const text = useSyncExternalStore(
    neverChanges,
    () => format(iso, show),
    () => "",
  );
  return <time dateTime={iso}>{text || "\u00a0"}</time>;
}

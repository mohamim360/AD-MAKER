import { Eraser, Pencil, Wallpaper } from "lucide-react";
import type { IconType } from "@/components/ui/icons";
import type { Tool } from "@/lib/studio/limits";

type ToolWords = {
  id: Tool;
  label: string;
  icon: IconType;
  placeholder: string;
  /** Shown when it is sent without words. */
  missing: string;
  /** What the arrow does, for screen readers. */
  send: string;
};

/** What can be done to the open ad, in the order of the pills. */
export const tools: ToolWords[] = [
  {
    id: "edit",
    label: "Edit",
    icon: Pencil,
    placeholder: "Describe your next edit…",
    missing: "Describe the edit first.",
    send: "Edit this ad",
  },
  {
    id: "background",
    label: "Background",
    icon: Wallpaper,
    placeholder: "Describe the new background…",
    missing: "Describe the background first.",
    send: "Change the background",
  },
  {
    id: "remove",
    label: "Remove",
    icon: Eraser,
    placeholder: "What should go?",
    missing: "Say what should go first.",
    send: "Remove it from this ad",
  },
];

export function toolOf(id: Tool): ToolWords {
  return tools.find((tool) => tool.id === id) ?? tools[0];
}

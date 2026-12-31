import type { Position, Tool } from "@/lib/studio/limits";
import { edit, editPrompt } from "./edit";
import { generate, generatePrompt } from "./generate";

/** Everything that makes a picture for a credit. */
export type Action = "generate" | Tool;

/** The model, the size and the cost of each action. */
export const actions = { generate, edit, background: edit, remove: edit };

/** What the model is told: our rules for the action, and then the user's words. */
export function promptFor(action: Action, words: string, position: Position): string {
  return action === "generate" ? generatePrompt(words, position) : editPrompt(action, words);
}

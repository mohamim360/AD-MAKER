import type { Position, Tool } from "@/lib/studio/limits";
import { edit, editPrompt } from "./edit";
import { fill } from "./fill";
import { generate, generatePrompt } from "./generate";

/** Everything that makes a new ad for a credit. */
export type Action = "generate" | Tool;

/** The model, the size and the cost of each action. */
export const actions = { generate, edit, background: edit, remove: edit };

/** Everything a job makes. A fill is another shape of an ad, and not a new one. */
export type JobAction = Action | "fill";

/** The cost of each job, and the label that is saved with it. */
export const jobs: Record<JobAction, { cost: number; label: string }> = { ...actions, fill };

/** What the model is told: our rules for the action, and then the user's words. */
export function promptFor(action: Action, words: string, position: Position): string {
  return action === "generate" ? generatePrompt(words, position) : editPrompt(action, words);
}

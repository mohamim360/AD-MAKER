export const PROMPT_MAX = 500;

export const VARIATIONS = [2, 3, 4] as const;

export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const PHOTO_MAX_MB = 10;

/** An ad's place in its set. */
export type Position = 1 | 2 | 3 | 4;

/** What can be done to a finished ad. Each makes a new version of it. */
export const TOOLS = ["edit", "background", "remove"] as const;
export type Tool = (typeof TOOLS)[number];

export function isTool(action: string): action is Tool {
  return (TOOLS as readonly string[]).includes(action);
}

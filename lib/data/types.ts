import type { PlanKey } from "@/lib/plans";
import type { Headline } from "@/lib/studio/headline";
import type { Tool } from "@/lib/studio/limits";

/** The shapes the studio is built on. Components import data types only from here. */

export type AdStatus = "queued" | "running" | "succeeded" | "failed";

export type AdFormat = "square" | "portrait" | "wide";

export type AdImage = { src: string; downloadUrl: string; fileName: string };

/** One address per format. An ad has no wide one until its sides are filled in. */
export type AdImages = { square: AdImage; portrait: AdImage; wide: AdImage | null };

export type Ad = {
  id: string;
  /** The ad this is a new version of, or null for an ad made from a photo. */
  parentId: string | null;
  status: AdStatus;
  /** It failed because of its words or its photo, so the same again would fail too. */
  refused: boolean;
  /** Null until the ad has succeeded. */
  images: AdImages | null;
  /** Drawn on every image above. */
  headline: Headline | null;
  /** How far its 16:9 is, or null when nobody asked for one. */
  fill: AdStatus | null;
};

export type Message = {
  id: string;
  author: "user" | "assistant";
  /** Who sent it, by Clerk id. Null for the studio's answers. */
  senderId: string | null;
  text: string;
  photoUrl: string | null;
  /** Set when the user asked to change an ad, with a picture of that ad. */
  edit: { tool: Tool; sourceUrl: string } | null;
  /** ISO date. */
  createdAt: string;
  ads: Ad[];
};

export type ChatSummary = {
  id: string;
  title: string;
  thumbnailUrl: string | null;
  /** ISO date. */
  updatedAt: string;
  /** The person who started it and the team's admins can delete it. */
  canDelete: boolean;
};

export type Chat = {
  id: string;
  /** Whose it is: a team's Clerk id, or a person's. */
  workspaceId: string;
  title: string;
  /** How many ads Generate makes in this chat. */
  variations: number;
  selectedAdId: string | null;
  messages: Message[];
  /** How many times an ad was asked for. Every send and retry raises it, and nothing lowers it. */
  attempts: number;
};

/** Someone who sent a prompt in a team chat. */
export type Sender = { name: string; photoUrl: string | null; isYou: boolean };

/** By Clerk id. */
export type People = Record<string, Sender>;

/** What changed in a team chat since the browser last asked. */
export type ChatNews = Pick<Chat, "messages" | "attempts"> & { people: People };

/** The open space's plan and what is left of it. Clerk owns names and photos. */
export type Account = {
  /** Null for a team without a plan, which can't make ads. */
  plan: PlanKey | null;
  /** Generations a month, shared by everyone in the space. */
  limit: number;
  /** Generations used this month, also by others in the space. */
  used: number;
  /** Generations left this month. 0 is also the answer without a plan. */
  left: number;
  /** ISO date of the day when the month's generations are new again. */
  renewsOn: string;
  maxVariations: number;
  /** Only admins buy a team's plan. Everyone buys their own. */
  canBuy: boolean;
};

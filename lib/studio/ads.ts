import type { Ad, Message } from "@/lib/data/types";

export function isFinished(ad: Ad) {
  return ad.status === "succeeded" || ad.status === "failed";
}

/** The newest set of ads in a chat, or an empty list. */
export function newestAds(messages: Message[]) {
  return messages.findLast((message) => message.ads.length > 0)?.ads ?? [];
}

/** The first finished ad of a set, or its first ad until one is finished. */
export function leadAd(ads: Ad[]): Ad | undefined {
  return ads.find((ad) => ad.status === "succeeded") ?? ads[0];
}

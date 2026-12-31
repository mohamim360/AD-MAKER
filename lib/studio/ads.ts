import type { Ad, Message } from "@/lib/data/types";

export function isFinished(ad: Ad) {
  return ad.status === "succeeded" || ad.status === "failed";
}

/** Nothing about it is being made any more, not even its 16:9. */
export function isSettled(ad: Ad) {
  return isFinished(ad) && ad.fill !== "queued" && ad.fill !== "running";
}

/** The newest set of ads in a chat, or an empty list. */
export function newestAds(messages: Message[]) {
  return messages.findLast((message) => message.ads.length > 0)?.ads ?? [];
}

/** The failed ads of a set, once all of its ads are finished. */
export function failedAds(ads: Ad[]) {
  return ads.every(isFinished) ? ads.filter((ad) => ad.status === "failed") : [];
}

/** The first finished ad of a set, or its first ad until one is finished. */
export function leadAd(ads: Ad[]): Ad | undefined {
  return ads.find((ad) => ad.status === "succeeded") ?? ads[0];
}

/**
 * An ad with everything it was edited from and into, oldest first. Failed versions are left
 * out, unless one is open. An ad that was never edited is the only one.
 */
export function versionsOf(messages: Message[], open: Ad): Ad[] {
  const ads = messages.flatMap((message) => message.ads);
  const parents = new Map(ads.map((ad) => [ad.id, ad.parentId]));
  const originalOf = (id: string): string => {
    const parent = parents.get(id);
    return parent ? originalOf(parent) : id;
  };
  const original = originalOf(open.id);
  return ads.filter(
    (ad) => originalOf(ad.id) === original && (ad.status !== "failed" || ad === open),
  );
}

/** The ad an edit starts from: the open one, or the one that a failed edit came from. */
export function editableAd(messages: Message[], open: Ad | undefined): Ad | undefined {
  const failedEdit = open?.status === "failed" && open.parentId;
  const ad = failedEdit
    ? messages.flatMap((message) => message.ads).find(({ id }) => id === open.parentId)
    : open;
  return ad?.status === "succeeded" ? ad : undefined;
}

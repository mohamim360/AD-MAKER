import type { AdStatus } from "../types";
import type { SampleAd, SampleChat, SampleMessage } from "./store";
import { adPhotos, productPhotos } from "./photos";

export const sampleUserId = "sample-user";
/** Owns one chat, so the ownership rule can be tried: `/studio/not-yours` is not found. */
const otherUserId = "someone-else";

function user(id: string, text: string, createdAt: Date, photoUrl?: string): SampleMessage {
  return {
    id,
    author: "user",
    text,
    photoUrl: photoUrl ?? null,
    createdAt: createdAt.getTime(),
    ads: [],
  };
}

function assistant(
  id: string,
  text: string,
  createdAt: Date,
  statuses: AdStatus[] = [],
): SampleMessage {
  const ads: SampleAd[] = statuses.map((status, index) => ({
    id: `${id}-ad-${index + 1}`,
    photo: adPhotos[index % adPhotos.length],
    status,
  }));
  return { id, author: "assistant", text, photoUrl: null, createdAt: createdAt.getTime(), ads };
}

/** Today at 10:24, or a little while ago if it is still early. */
function thisMorning(now: number) {
  const morning = new Date(now);
  morning.setHours(10, 24, 0, 0);
  return morning.getTime() < now ? morning : new Date(now - 5 * 60_000);
}

export function seedChats(now: number): SampleChat[] {
  const today = thisMorning(now);
  const aMinuteLater = new Date(today.getTime() + 60_000);
  const october = (day: number) => new Date(2026, 9, day, 15, 10);

  const chats: Omit<SampleChat, "updatedAt">[] = [
    {
      id: "perfume",
      userId: sampleUserId,
      title: "Perfume Campaign",
      photoUrl: productPhotos.perfume,
      variations: 3,
      selectedAdId: "perfume-4-ad-1",
      messages: [
        user("perfume-1", "Create a luxury perfume campaign for our new fragrance.", today),
        assistant(
          "perfume-2",
          "Got it. I’ll generate a high-end product ad with a refined, editorial look.\n\nPrefer any specific style or mood?",
          today,
        ),
        user(
          "perfume-3",
          "Luxurious, modern, minimal. Use soft light, flower elements, and an elegant headline.",
          aMinuteLater,
        ),
        assistant("perfume-4", "Perfect. Here are 3 ad concepts for your perfume.", aMinuteLater, [
          "succeeded",
          "succeeded",
          "succeeded",
        ]),
      ],
    },
    {
      id: "sneaker",
      userId: sampleUserId,
      title: "Sneaker Launch",
      photoUrl: productPhotos.sneaker,
      variations: 3,
      selectedAdId: null,
      messages: [
        user(
          "sneaker-1",
          "Launch ad for our new running shoe. Fast, bright, city at dawn.",
          october(26),
          productPhotos.sneaker,
        ),
        assistant("sneaker-2", "Making 3 ads.", october(26), ["running", "running", "queued"]),
      ],
    },
    {
      id: "headphones",
      userId: sampleUserId,
      title: "Headphone Ad",
      photoUrl: productPhotos.headphones,
      variations: 2,
      selectedAdId: null,
      messages: [
        user(
          "headphones-1",
          "Studio shot of our headphones on brushed steel.",
          october(25),
          productPhotos.headphones,
        ),
        assistant("headphones-2", "None of these worked. Try again.", october(25), [
          "failed",
          "failed",
        ]),
      ],
    },
    {
      id: "skincare",
      userId: sampleUserId,
      title: "Skincare Product",
      photoUrl: productPhotos.skincare,
      variations: 3,
      selectedAdId: null,
      messages: [
        user(
          "skincare-1",
          "Calm, clean ad for our night cream. Stone and water.",
          october(24),
          productPhotos.skincare,
        ),
        assistant("skincare-2", "Making 3 ads.", october(24), ["queued", "queued", "queued"]),
      ],
    },
    {
      id: "coffee",
      userId: sampleUserId,
      title: "Coffee Brand",
      photoUrl: productPhotos.coffee,
      variations: 2,
      selectedAdId: null,
      messages: [
        user(
          "coffee-1",
          "We need an ad for our travel mug.",
          october(22),
          productPhotos.coffee,
        ),
        assistant("coffee-2", "Good start. What should the scene feel like?", october(22)),
      ],
    },
    {
      id: "not-yours",
      userId: otherUserId,
      title: "Someone else’s chat",
      photoUrl: null,
      variations: 2,
      selectedAdId: null,
      messages: [
        user("not-yours-1", "This belongs to another user.", today),
        assistant("not-yours-2", "Nobody else can open it.", today, ["succeeded"]),
      ],
    },
  ];

  return chats.map((chat) => ({
    ...chat,
    updatedAt: Math.max(...chat.messages.map((message) => message.createdAt)),
  }));
}

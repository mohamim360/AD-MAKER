import type { AdFormat } from "@/lib/data/types";

export const adFormats: { id: AdFormat; label: string; ratio: number }[] = [
  { id: "square", label: "1:1", ratio: 1 },
  { id: "portrait", label: "4:5", ratio: 4 / 5 },
  { id: "wide", label: "16:9", ratio: 16 / 9 },
];

export const defaultFormat: AdFormat = "portrait";

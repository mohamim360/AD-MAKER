/*
 * The 16:9 of an ad. Cloudinary's generative fill paints the missing sides and leaves the
 * ad as it is. It is paid and comes out different every time, so it runs once per ad.
 */

/** What one fill costs. */
export const fill = {
  cost: 1,
  /** Saved with every attempt. Change it whenever anything below changes. */
  label: "gen-fill/1",
  size: { width: 1920, height: 1080 },
} as const;

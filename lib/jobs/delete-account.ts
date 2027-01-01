import "server-only";
import { listPhotos, removePictures } from "@/lib/cloudinary/remove";
import { latePictures, markPerson, removeCredits, unnamed } from "@/lib/data/deleting";
import { cleanSpace } from "./cleanup";

/*
 * Deletes an account in steps. Each step looks at what is left and does only that, so after a
 * failure the whole list simply runs again. The last one is in `lib/clerk/leaving.ts` and
 * deletes the login, because without it nobody could come back to try again.
 */

export type Leaving = {
  userId: string;
  /** Teams that nobody else is in. They go too. */
  teamIds: string[];
  /** No new group of chats is started after it. */
  deadline: number;
};

export type Step = { name: string; run: (leaving: Leaving) => Promise<void> };

/** Stops the steps with words for the person. */
export class Stopped extends Error {}

const spacesOf = ({ userId, teamIds }: Leaving) => [userId, ...teamIds];

/** Everything in our database and in Cloudinary. */
export const dataSteps: Step[] = [
  {
    name: "mark",
    run: async (leaving) => {
      if (await markPerson(leaving.userId, spacesOf(leaving))) return;
      throw new Stopped("An ad is still being made. Try again in a few minutes.");
    },
  },
  {
    name: "chats",
    run: async (leaving) => {
      for (const workspaceId of spacesOf(leaving)) {
        if (await cleanSpace(workspaceId, leaving.deadline)) continue;
        throw new Stopped("There is a lot to delete. Press again to continue.");
      }
    },
  },
  {
    name: "photos",
    run: async (leaving) => {
      // Photos that were never sent. The ones a team uses are named by its chats, and stay.
      await removePictures(await unnamed(await listPhotos(leaving.userId)));
      const late = await latePictures(spacesOf(leaving));
      await removePictures(late);
      await removePictures(late, "upload");
    },
  },
  { name: "credits", run: (leaving) => removeCredits(spacesOf(leaving)) },
];

export async function runSteps(steps: Step[], leaving: Leaving) {
  for (const { name, run } of steps) {
    try {
      await run(leaving);
    } catch (problem) {
      if (!(problem instanceof Stopped)) {
        const reason = problem instanceof Error ? problem.message : "unknown error";
        console.error(`Deleting an account stopped at "${name}": ${reason}`);
      }
      throw problem;
    }
  }
}

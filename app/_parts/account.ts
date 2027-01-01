import "server-only";
import { unstable_rethrow } from "next/navigation";
import type { Caller } from "@/lib/auth";
import { getAccount } from "@/lib/data/chats";
import type { Account } from "@/lib/data/types";
import { withTimeout } from "@/lib/with-timeout";

/**
 * The open space's numbers, for pages that also work without the database. The plan itself
 * comes from the session, so without an answer only the generations are missing.
 */
export async function tryAccount(caller: Caller): Promise<Account | undefined> {
  try {
    return await withTimeout(getAccount(caller), 5000);
  } catch (problem) {
    // A preloaded page stops here on purpose, and only Next.js may catch that.
    unstable_rethrow(problem);
    console.error("The generations left could not be read.");
    return undefined;
  }
}

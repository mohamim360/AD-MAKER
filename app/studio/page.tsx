import { Suspense } from "react";
import { requireCaller } from "@/lib/auth";
import { getAccount } from "@/lib/data/chats";
import { WorkspaceFallback } from "./_parts/fallbacks";
import { NewChat } from "./_parts/new-chat";

/** The studio's actions keep making ads after they answer, for up to 90 seconds. */
export const maxDuration = 120;

async function EmptyStudio() {
  const caller = await requireCaller();
  const { maxVariations } = await getAccount(caller);
  return <NewChat maxVariations={maxVariations} />;
}

export default function StudioPage() {
  return (
    <Suspense fallback={<WorkspaceFallback />}>
      <EmptyStudio />
    </Suspense>
  );
}

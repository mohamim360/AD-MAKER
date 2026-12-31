import { Suspense } from "react";
import { requireCaller } from "@/lib/auth";
import { getAccount } from "@/lib/data/chats";
import { WorkspaceFallback } from "./_parts/fallbacks";
import { NewChat } from "./_parts/new-chat";
import { SameWorkspace } from "./_parts/same-workspace";

/** The studio's actions keep making ads after they answer, for up to 90 seconds. */
export const maxDuration = 120;

async function EmptyStudio() {
  const caller = await requireCaller();
  const { maxVariations } = await getAccount(caller);
  // A key of its own, so words and a photo never move from one space to another.
  return (
    <>
      <SameWorkspace workspaceId={caller.workspaceId} />
      <NewChat
        key={caller.workspaceId}
        workspaceId={caller.workspaceId}
        isTeam={caller.workspaceId !== caller.userId}
        maxVariations={maxVariations}
      />
    </>
  );
}

export default function StudioPage() {
  return (
    <Suspense fallback={<WorkspaceFallback />}>
      <EmptyStudio />
    </Suspense>
  );
}

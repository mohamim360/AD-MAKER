import { Suspense } from "react";
import { SameWorkspace } from "@/app/_parts/same-workspace";
import { requireCaller } from "@/lib/auth";
import { getAccount } from "@/lib/data/chats";
import { WorkspaceFallback } from "./_parts/fallbacks";
import { NewChat } from "./_parts/new-chat";
import { PlanNotice, whyBlocked } from "./_parts/plan-notice";

/** The studio's actions keep making ads after they answer, for up to 90 seconds. */
export const maxDuration = 120;

async function EmptyStudio() {
  const caller = await requireCaller();
  const account = await getAccount(caller);
  // A key of its own, so words and a photo never move from one space to another.
  return (
    <>
      <SameWorkspace workspaceId={caller.workspaceId} plan={account.plan} />
      {whyBlocked(account) ? (
        <PlanNotice caller={caller} account={account} />
      ) : (
        <NewChat
          key={caller.workspaceId}
          workspaceId={caller.workspaceId}
          isTeam={caller.workspaceId !== caller.userId}
          maxVariations={account.maxVariations}
        />
      )}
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

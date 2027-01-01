import { Plus } from "lucide-react";
import { Suspense } from "react";
import { SameWorkspace } from "@/app/_parts/same-workspace";
import { Button } from "@/components/ui/button";
import { requireCaller } from "@/lib/auth";
import { Notice } from "./_parts/notice";

async function DrawnFor() {
  const { workspaceId, allowed } = await requireCaller();
  return <SameWorkspace workspaceId={workspaceId} plan={allowed.plan} />;
}

/** The same words in every case, so they don't reveal that a chat exists somewhere else. */
export default function ChatNotFound() {
  return (
    <>
      <Suspense>
        <DrawnFor />
      </Suspense>
      <Notice
        title="No chat here"
        text="It was deleted, the link is wrong, or it’s older than your plan shows. It can also belong to another team. Switch teams in the account menu."
      >
        <Button variant="action" icon={Plus} href="/studio">
          New chat
        </Button>
      </Notice>
    </>
  );
}

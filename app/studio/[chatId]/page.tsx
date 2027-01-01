import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SameWorkspace } from "@/app/_parts/same-workspace";
import { requireCaller } from "@/lib/auth";
import { sendersOf } from "@/lib/clerk/people";
import { getAccount, getChat } from "@/lib/data/chats";
import { idSchema } from "@/lib/studio/schemas";
import { ChatWorkspace } from "../_parts/chat-workspace";
import { WorkspaceFallback } from "../_parts/fallbacks";
import { PlanNotice, whyBlocked } from "../_parts/plan-notice";

/** The studio's actions keep making ads after they answer, for up to 90 seconds. */
export const maxDuration = 120;

type Params = PageProps<"/studio/[chatId]">["params"];

async function OpenChat({ params }: { params: Params }) {
  const caller = await requireCaller();
  const id = idSchema.safeParse((await params).chatId);
  const chat = id.success ? await getChat(caller, id.data) : null;
  if (!chat) notFound();
  const [people, account] = await Promise.all([
    sendersOf(caller, chat.messages),
    getAccount(caller),
  ]);
  const why = whyBlocked(account);
  return (
    <>
      <SameWorkspace workspaceId={caller.workspaceId} plan={account.plan} />
      <ChatWorkspace
        chat={chat}
        people={people}
        blocked={
          why ? { why, notice: <PlanNotice caller={caller} account={account} inChat /> } : null
        }
      />
    </>
  );
}

export default function ChatPage({ params }: PageProps<"/studio/[chatId]">) {
  return (
    <Suspense fallback={<WorkspaceFallback />}>
      <OpenChat params={params} />
    </Suspense>
  );
}

import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireCaller } from "@/lib/auth";
import { sendersOf } from "@/lib/clerk/people";
import { getChat } from "@/lib/data/chats";
import { idSchema } from "@/lib/studio/schemas";
import { ChatWorkspace } from "../_parts/chat-workspace";
import { WorkspaceFallback } from "../_parts/fallbacks";
import { SameWorkspace } from "../_parts/same-workspace";

/** The studio's actions keep making ads after they answer, for up to 90 seconds. */
export const maxDuration = 120;

type Params = PageProps<"/studio/[chatId]">["params"];

async function OpenChat({ params }: { params: Params }) {
  const caller = await requireCaller();
  const id = idSchema.safeParse((await params).chatId);
  const chat = id.success ? await getChat(caller, id.data) : null;
  if (!chat) notFound();
  return (
    <>
      <SameWorkspace workspaceId={caller.workspaceId} />
      <ChatWorkspace chat={chat} people={await sendersOf(caller, chat.messages)} />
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

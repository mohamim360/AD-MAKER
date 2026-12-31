import type { NextRequest } from "next/server";
import { requireApiCaller } from "@/lib/auth";
import { sendersOf } from "@/lib/clerk/people";
import { countAttempts, getChat } from "@/lib/data/chats";
import type { ChatNews } from "@/lib/data/types";
import { idSchema, seenSchema } from "@/lib/studio/schemas";

const headers = { "Cache-Control": "no-store" };

const missing = () => Response.json({ error: "Not found" }, { status: 404, headers });

/**
 * The studio asks this every 5 seconds while a team chat is on screen, with the number of
 * attempts it knows. The same number is one small query and an empty answer.
 */
export async function GET(
  request: NextRequest,
  { params }: RouteContext<"/api/chats/[chatId]">,
) {
  const caller = await requireApiCaller();
  const id = idSchema.safeParse((await params).chatId);
  const seen = seenSchema.safeParse(request.nextUrl.searchParams.get("seen") ?? "");
  if (!id.success || !seen.success) return missing();

  const attempts = await countAttempts(caller, id.data);
  if (attempts === null) return missing();
  if (attempts === seen.data) return new Response(null, { status: 204, headers });

  const chat = await getChat(caller, id.data);
  if (!chat) return missing();
  const people = (await sendersOf(caller, chat.messages)) ?? {};
  return Response.json(
    { messages: chat.messages, attempts: chat.attempts, people } satisfies ChatNews,
    { headers },
  );
}

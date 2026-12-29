import { requireApiUserId } from "@/lib/auth";
import { getMessage } from "@/lib/data/chats";
import { idSchema } from "@/lib/studio/schemas";

/** The studio asks this every 2 seconds while a message has unfinished ads. */
export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/messages/[messageId]">,
) {
  const userId = await requireApiUserId();
  const id = idSchema.safeParse((await params).messageId);
  const message = id.success ? await getMessage(userId, id.data) : null;
  if (!message) return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json(message, { headers: { "Cache-Control": "no-store" } });
}

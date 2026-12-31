import { after } from "next/server";
import { requireApiCaller } from "@/lib/auth";
import { getMessage } from "@/lib/data/chats";
import { rescueAds } from "@/lib/jobs/ads";
import { isSettled } from "@/lib/studio/ads";
import { idSchema } from "@/lib/studio/schemas";

/** Long enough to make an ad, when a stopped server left one behind. */
export const maxDuration = 120;

/** The studio asks this every 2 seconds while a message has an unfinished ad or 16:9. */
export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/messages/[messageId]">,
) {
  const caller = await requireApiCaller();
  const id = idSchema.safeParse((await params).messageId);
  const message = id.success ? await getMessage(caller, id.data) : null;
  if (!message) return Response.json({ error: "Not found" }, { status: 404 });
  if (!message.ads.every(isSettled)) after(() => rescueAds(caller.workspaceId, message.id));
  return Response.json(message, { headers: { "Cache-Control": "no-store" } });
}

import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Notice } from "./_parts/notice";

export default function ChatNotFound() {
  return (
    <Notice title="No chat here" text="It was deleted, or the link is wrong.">
      <Button variant="action" icon={Plus} href="/studio">
        New chat
      </Button>
    </Notice>
  );
}

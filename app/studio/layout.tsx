import type { Metadata } from "next";
import { Suspense } from "react";
import { ProfileLink } from "@/app/_parts/profile-link";
import { SameWorkspace } from "@/app/_parts/same-workspace";
import { Header } from "@/components/ui/header";
import { requireCaller } from "@/lib/auth";
import { countHiddenChats, getAccount, listChats } from "@/lib/data/chats";
import { headerLinks } from "@/lib/links";
import { ChatSidebar } from "./_parts/chat-sidebar";
import { SidebarFallback } from "./_parts/fallbacks";

export const metadata: Metadata = { title: "Studio · AdMaker" };

async function AccountHeader() {
  const account = await getAccount(await requireCaller());
  return (
    <Header active="studio" hrefs={headerLinks} account={account} profile={<ProfileLink />} />
  );
}

async function Chats() {
  const caller = await requireCaller();
  const [chats, hidden] = await Promise.all([listChats(caller), countHiddenChats(caller)]);
  return (
    <>
      <SameWorkspace workspaceId={caller.workspaceId} plan={caller.allowed.plan} />
      <ChatSidebar chats={chats} hidden={hidden} />
    </>
  );
}

export default function StudioLayout({ children }: LayoutProps<"/studio">) {
  return (
    <div className="mx-auto flex w-full max-w-[1448px] flex-1 flex-col px-4 pt-4 lg:h-dvh lg:min-h-160 lg:flex-none lg:px-5.5 lg:pt-5 lg:pb-7">
      <Suspense
        fallback={<Header active="studio" hrefs={headerLinks} profile={<ProfileLink />} />}
      >
        <AccountHeader />
      </Suspense>
      <main className="mt-2 flex flex-1 flex-col lg:mt-8.75 lg:grid lg:min-h-0 lg:grid-cols-[309fr_576fr_490fr] lg:grid-rows-1 lg:gap-x-3.75">
        <Suspense fallback={<SidebarFallback />}>
          <Chats />
        </Suspense>
        {children}
      </main>
    </div>
  );
}

import type { Metadata } from "next";
import { unstable_rethrow } from "next/navigation";
import { connection } from "next/server";
import { cache, Suspense } from "react";
import { tryAccount } from "@/app/_parts/account";
import { ProfileLink } from "@/app/_parts/profile-link";
import { SameWorkspace } from "@/app/_parts/same-workspace";
import { Barcode } from "@/components/ui/barcode";
import { Frame } from "@/components/ui/frame";
import { Glow } from "@/components/ui/glow";
import { Header } from "@/components/ui/header";
import { requireCaller } from "@/lib/auth";
import { isLeaving } from "@/lib/data/deleting";
import { headerLinks } from "@/lib/links";
import { withTimeout } from "@/lib/with-timeout";
import { AccountRows } from "./_parts/account-rows";
import { DeleteAccount } from "./_parts/delete-account";
import { CardsFallback } from "./_parts/fallbacks";
import { Person, PhotoCard } from "./_parts/person";
import { PlanCard } from "./_parts/plan-card";
import { ProfileMenu } from "./_parts/profile-menu";
import { UsageCard } from "./_parts/usage-card";

export const metadata: Metadata = { title: "Profile · AdMaker" };

/** Deleting an account can take this many seconds. */
export const maxDuration = 120;

/** Read once for the header and the cards. */
const load = cache(async () => {
  const caller = await requireCaller();
  return { caller, account: await tryAccount(caller) };
});

/** True when this person's account was only partly deleted. Without the database nobody knows. */
const hasStarted = cache(async () => {
  const { userId } = await requireCaller();
  await connection();
  try {
    return await withTimeout(isLeaving(userId), 5000);
  } catch (problem) {
    unstable_rethrow(problem);
    console.error("It could not be read if this account is being deleted.");
    return false;
  }
});

async function AccountHeader() {
  const { caller, account } = await load();
  return (
    <>
      <SameWorkspace workspaceId={caller.workspaceId} plan={caller.allowed.plan} />
      <Header hrefs={headerLinks} account={account} profile={<ProfileLink />} />
    </>
  );
}

async function Cards() {
  const { caller, account } = await load();
  return (
    <div className="grid gap-5.5">
      <PlanCard caller={caller} />
      <UsageCard account={account} isTeam={caller.workspaceId !== caller.userId} />
    </div>
  );
}

async function FinishDeleting() {
  return (await hasStarted()) && <DeleteAccount hasStarted />;
}

async function DeleteRow() {
  return !(await hasStarted()) && <DeleteAccount />;
}

function Title() {
  return (
    <div className="@2xl:px-5.5 lg:pt-5.5">
      {/* Only where the column is wide enough to keep it off the words. */}
      <div aria-hidden className="absolute top-0 right-0 -z-10 h-54 w-112 @max-3xl:hidden">
        <svg className="absolute top-23 left-0 h-26 w-103 fill-none stroke-line-soft">
          <circle cx="206" cy="238" r="237.5" />
        </svg>
        <Glow variant="sweep" className="absolute top-17 left-16" />
        <div className="absolute top-4.5 right-4 flex gap-0.5">
          <span className="font-display text-micro text-barcode [writing-mode:vertical-rl]">
            ADMAKER 0123456789 PR01
          </span>
          <Barcode vertical className="h-39!" />
        </div>
      </div>
      <h1 className="font-display text-h1 lg:text-title">My Profile</h1>
      <p className="mt-2 text-body-lg">Manage your account and subscription</p>
    </div>
  );
}

/**
 * Who is signed in, what the open space may do, and the way out. The person comes from Clerk
 * in the browser, and the plan and the usage from the server.
 */
export default function ProfilePage() {
  return (
    <div className="mx-auto flex w-full max-w-[1448px] flex-1 flex-col px-4 pt-4 pb-10 lg:px-5.5 lg:pt-5">
      <Suspense fallback={<Header hrefs={headerLinks} profile={<ProfileLink />} />}>
        <AccountHeader />
      </Suspense>
      <main className="mt-8 grid gap-10 lg:mt-12.5 lg:grid-cols-[418fr_882fr] lg:gap-10.5 lg:px-7.5">
        <Frame
          omit={["top-left", "bottom-left"]}
          cornerClassName="size-8.5 max-lg:hidden"
          className="@container isolate min-w-0 lg:pb-10"
        >
          <div className="grid gap-9">
            <Title />
            <Suspense>
              <FinishDeleting />
            </Suspense>
            <Person />
            <Suspense fallback={<CardsFallback />}>
              <Cards />
            </Suspense>
            <AccountRows>
              <Suspense>
                <DeleteRow />
              </Suspense>
            </AccountRows>
          </div>
        </Frame>
        {/* On the left where there is room, and below everything on a phone. */}
        <aside className="flex flex-col gap-9 lg:order-first">
          <PhotoCard />
          <ProfileMenu />
        </aside>
      </main>
    </div>
  );
}

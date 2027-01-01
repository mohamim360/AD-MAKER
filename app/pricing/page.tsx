import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import { unstable_rethrow } from "next/navigation";
import { Suspense } from "react";
import { SameWorkspace } from "@/app/_parts/same-workspace";
import perfume from "@/app/_photos/perfume.jpg";
import { Barcode } from "@/components/ui/barcode";
import { Frame } from "@/components/ui/frame";
import { Glow } from "@/components/ui/glow";
import { Header } from "@/components/ui/header";
import { Pill } from "@/components/ui/pill";
import { findCaller } from "@/lib/auth";
import { getAccount } from "@/lib/data/chats";
import { headerLinks } from "@/lib/links";
import { type PlanKey, PLANS } from "@/lib/plans";
import { withTimeout } from "@/lib/with-timeout";
import { PlanButton, VisitorButton } from "./_parts/plan-buttons";
import { PlanCard } from "./_parts/plan-card";

export const metadata: Metadata = {
  title: "Pricing · AdMaker",
  description: "Compare the Free, Pro and Team plans.",
};

/** Loading the studio early would remember its "sign in first" answer for a visitor. */
const visitorHeader = <Header active="pricing" hrefs={headerLinks} prefetch={false} />;

async function AccountHeader() {
  const caller = await findCaller();
  if (!caller) return visitorHeader;

  // The plans don't need the database, so without it only the generations left are missing.
  const account = await withTimeout(getAccount(caller), 5000).catch((problem) => {
    // A preloaded page stops here on purpose, and only Next.js may catch that.
    unstable_rethrow(problem);
    console.error("The pricing page could not read the generations left.");
    return undefined;
  });
  return (
    <>
      <SameWorkspace workspaceId={caller.workspaceId} plan={caller.allowed.plan} />
      <Header active="pricing" hrefs={headerLinks} account={account} />
    </>
  );
}

const cards = [
  { plan: "free", pill: "sage" },
  { plan: "pro", pill: "mint", glow: true },
  { plan: "team", pill: "outline" },
] as const satisfies { plan: PlanKey; pill: string; glow?: boolean }[];

function Intro() {
  return (
    <div className="grid gap-8 md:max-xl:grid-cols-2 md:max-xl:items-center xl:flex xl:flex-col xl:pt-8">
      <div className="xl:pl-5.5">
        <Pill variant="sage" size="xl">
          Pricing
          <ArrowRight aria-hidden className="size-5" strokeWidth={1.75} />
        </Pill>
        <h1 className="mt-6 font-display text-h1 uppercase xl:mt-8 min-[1400px]:text-title">
          Choose
          <br />
          your plan
        </h1>
        <p className="mt-4 max-w-65 text-body-lg">
          Generate, edit, and create high-impact product ads with AI.
        </p>
      </div>
      <Frame className="isolate h-76 p-4 max-md:hidden xl:mt-auto">
        {/* Only where the column is wide enough to keep it off the words. */}
        <Glow className="absolute -top-22 -right-2 -z-10 max-[1400px]:hidden" />
        <div className="relative h-full overflow-hidden rounded-photo bg-sage">
          <Image
            src={perfume}
            alt="A perfume bottle standing in water between white lilies"
            fill
            preload
            placeholder="blur"
            sizes="(min-width: 1280px) 340px, (min-width: 768px) 48vw, 1px"
            className="object-cover object-[50%_36%]"
          />
        </div>
      </Frame>
    </div>
  );
}

/** Open to everyone. A plan is bought in Clerk's checkout, for the space that is open. */
export default function PricingPage() {
  return (
    <div className="mx-auto flex w-full max-w-[1448px] flex-1 flex-col px-4 pt-4 pb-6 lg:px-6.5 lg:pt-5">
      <Suspense fallback={visitorHeader}>
        <AccountHeader />
      </Suspense>
      <main className="mt-8 mb-10 lg:px-8.5 xl:mt-12">
        <Frame
          omit="bottom-left"
          cornerClassName="size-7.5 max-xl:hidden"
          className="grid gap-10 xl:grid-cols-[372fr_932fr] xl:gap-4"
        >
          <Intro />
          <section
            aria-label="Plans"
            className="grid gap-4 max-lg:mx-auto max-lg:w-full max-lg:max-w-xl lg:grid-cols-3 xl:py-12"
          >
            {cards.map(({ plan, ...look }) => (
              <PlanCard key={plan} plan={PLANS[plan]} {...look}>
                <Suspense fallback={<VisitorButton plan={plan} />}>
                  <PlanButton plan={plan} />
                </Suspense>
              </PlanCard>
            ))}
          </section>
        </Frame>
      </main>
      <footer className="mt-auto flex h-16 items-center justify-between gap-4 rounded-b-header border border-t-0 border-line px-4 lg:px-9">
        <Barcode />
        <p className="flex items-center gap-4 font-display text-pill-sm text-muted uppercase">
          AdMaker / Pricing
          <span aria-hidden className="flex gap-1.5 max-sm:hidden">
            {[1, 2, 3].map((square) => (
              <span key={square} className="size-3 bg-line" />
            ))}
          </span>
        </p>
      </footer>
    </div>
  );
}

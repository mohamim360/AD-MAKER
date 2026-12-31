import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import { Suspense } from "react";
import perfume from "@/app/_photos/perfume.jpg";
import { Barcode } from "@/components/ui/barcode";
import { Button } from "@/components/ui/button";
import { Frame } from "@/components/ui/frame";
import { Glow } from "@/components/ui/glow";
import { Header } from "@/components/ui/header";
import { Pill } from "@/components/ui/pill";
import { findCaller } from "@/lib/auth";
import { getAccount } from "@/lib/data/chats";
import { headerLinks } from "@/lib/links";
import { PLANS } from "@/lib/plans";
import { withTimeout } from "@/lib/with-timeout";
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

  // The plans don't need the database, so without it only the credits are missing.
  const account = await withTimeout(getAccount(caller), 5000).catch(() => {
    console.error("The pricing page could not read the credits.");
    return null;
  });
  return <Header active="pricing" hrefs={headerLinks} credits={account?.credits} />;
}

const getStarted = (
  <Button variant="secondary" size="xl" href="/sign-up" prefetch={false}>
    Get started
  </Button>
);

async function FreeButton() {
  if (!(await findCaller())) return getStarted;
  return (
    <Button variant="secondary" size="xl" href={headerLinks.studio}>
      Open studio
    </Button>
  );
}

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

/** Open to everyone. Payment isn't connected yet, so only Free has a button that works. */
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
            <PlanCard plan={PLANS.free} pill="sage">
              <Suspense fallback={getStarted}>
                <FreeButton />
              </Suspense>
            </PlanCard>
            <PlanCard plan={PLANS.pro} pill="mint" glow>
              <Button variant="action" size="xl" disabled>
                Coming soon
              </Button>
            </PlanCard>
            <PlanCard plan={PLANS.team} pill="outline">
              <Button variant="secondary" size="xl" disabled>
                Coming soon
              </Button>
            </PlanCard>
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

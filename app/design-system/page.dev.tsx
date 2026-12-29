import type { Metadata } from "next";
import { Suspense } from "react";
import { requireUserId } from "@/lib/auth";
import { Sheet } from "./_parts/sheet";
import { States } from "./_parts/states";

export const metadata: Metadata = { title: "Design system · AdMaker" };

async function Everything() {
  await requireUserId();
  return (
    <>
      <Sheet />
      <States />
    </>
  );
}

/**
 * Development only: `next.config.ts` skips `*.dev.tsx` pages in production.
 * Compare it with `prompt-assets/admuse-design-system.png`.
 */
export default function DesignSystemPage() {
  return (
    <main className="mx-auto w-full max-w-[1448px] overflow-x-clip p-4 lg:px-6 lg:pt-4.5">
      <Suspense>
        <Everything />
      </Suspense>
    </main>
  );
}

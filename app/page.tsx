import { redirect } from "next/navigation";
import { Suspense } from "react";
import { requireUserId } from "@/lib/auth";

async function ToStudio(): Promise<never> {
  await requireUserId();
  redirect("/studio");
}

/** There is no home page yet, so it leads to the studio. */
export default function Home() {
  return (
    <Suspense>
      <ToStudio />
    </Suspense>
  );
}

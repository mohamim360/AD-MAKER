import { SignIn } from "@clerk/nextjs";
import type { Metadata } from "next";
import { Suspense } from "react";
import { formLook } from "@/lib/clerk/look";
import { AuthPanel } from "../../_parts/auth-panel";
import { FormFailed, FormLoading } from "../../_parts/form-fallback";
import perfume from "../../_photos/perfume.jpg";

export const metadata: Metadata = { title: "Sign in · AdMaker" };

export default function SignInPage() {
  return (
    <AuthPanel
      eyebrow="Sign in"
      photo={perfume}
      photoAlt="A perfume bottle standing in water between white lilies"
      photoSide="right"
      note="Turn your products into stunning ads with AI"
    >
      <Suspense fallback={<FormLoading fields={1} />}>
        <SignIn appearance={formLook} fallback={<FormLoading fields={1} />} />
      </Suspense>
      <FormFailed />
    </AuthPanel>
  );
}

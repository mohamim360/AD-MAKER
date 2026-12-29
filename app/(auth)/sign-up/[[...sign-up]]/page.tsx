import { SignUp } from "@clerk/nextjs";
import type { Metadata } from "next";
import { Suspense } from "react";
import { formLook } from "@/lib/clerk/look";
import { AuthPanel } from "../../_parts/auth-panel";
import { FormFailed, FormLoading } from "../../_parts/form-fallback";
import headphones from "../../_photos/headphones.jpg";

export const metadata: Metadata = { title: "Sign up · AdMaker" };

export default function SignUpPage() {
  return (
    <AuthPanel
      eyebrow="Sign up"
      photo={headphones}
      photoAlt="Headphones standing in water between white lilies"
      photoSide="left"
      note="Turn products into stunning ads"
    >
      <Suspense fallback={<FormLoading fields={3} />}>
        <SignUp appearance={formLook} fallback={<FormLoading fields={3} />} />
      </Suspense>
      <FormFailed />
    </AuthPanel>
  );
}

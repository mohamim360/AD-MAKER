"use client";

import { useUser } from "@clerk/nextjs";

/**
 * Who is signed in, or null while Clerk loads. It is Clerk's own copy in the browser, so a new
 * name or photo shows as soon as it is saved in Clerk's window.
 */
export function usePerson() {
  const { user } = useUser();
  if (!user) return null;
  const email = user.primaryEmailAddress?.emailAddress ?? "";
  return {
    user,
    email,
    name: user.fullName || email.split("@")[0] || "You",
    photo: user.hasImage ? user.imageUrl : undefined,
  };
}

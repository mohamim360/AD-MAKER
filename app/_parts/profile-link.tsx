"use client";

import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { headerLinks } from "@/lib/links";
import { usePerson } from "./use-person";

/** The signed in person's photo in the header. Leads to their profile. */
export function ProfileLink() {
  const person = usePerson();
  return (
    <Link href={headerLinks.profile} aria-label="Your profile" className="focus-ring rounded-pill">
      {person ? (
        <Avatar name={person.name} src={person.photo} className="max-lg:size-11" />
      ) : (
        <span className="block size-tile rounded-pill bg-sage max-lg:size-11" />
      )}
    </Link>
  );
}

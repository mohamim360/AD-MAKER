"use client";

import { useClerk } from "@clerk/nextjs";
import { CalendarDays, Pencil } from "lucide-react";
import Image from "next/image";
import { usePerson } from "@/app/_parts/use-person";
import { Avatar, initials } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { cx } from "@/components/ui/cx";
import { Frame } from "@/components/ui/frame";
import { IconButton } from "@/components/ui/icon-button";
import { Logo } from "@/components/ui/logo";
import { PersonFallback } from "./fallbacks";

/** The large photo. Small screens leave it out, because the same photo is beside the name. */
export function PhotoCard() {
  const person = usePerson();
  return (
    <Frame className="p-5.5 max-lg:hidden" cornerClassName="size-8.5">
      <div className="relative flex aspect-[377/447] items-center justify-center overflow-hidden rounded-panel bg-mint">
        {person?.photo ? (
          <Image src={person.photo} alt="" fill sizes="380px" className="object-cover" />
        ) : (
          person && (
            <span aria-hidden className="font-display text-display uppercase">
              {initials(person.name)}
            </span>
          )
        )}
        {/* Without it the white words are lost on a light photo. */}
        {person?.photo && (
          <span className="absolute inset-x-0 bottom-0 h-2/5 bg-linear-to-t from-ink/70 to-transparent" />
        )}
        <div
          aria-hidden
          className={cx(
            "absolute inset-x-5 bottom-4 flex items-end justify-between",
            person?.photo && "text-white",
          )}
        >
          <p className="font-display text-tab uppercase">
            AdMaker
            <br />
            Creative
            <br />
            Profile
          </p>
          <Logo markOnly white={Boolean(person?.photo)} />
        </div>
      </div>
    </Frame>
  );
}

const monthOf = (date: Date) =>
  date.toLocaleDateString("en-US", { month: "short", year: "numeric" });

/** Who is signed in. Both pencils open Clerk's account window. */
export function Person() {
  const { openUserProfile } = useClerk();
  const person = usePerson();
  if (!person) return <PersonFallback />;
  const { user, name, email, photo } = person;
  return (
    <section aria-label="You" className="flex flex-wrap items-center gap-x-9.5 gap-y-5 @2xl:px-5.5">
      <div className="relative shrink-0">
        <Avatar name={name} src={photo} size="lg" />
        <IconButton
          icon={Pencil}
          label="Change your photo"
          shape="badge"
          onClick={() => openUserProfile()}
          className="absolute -right-3 -bottom-1"
        />
      </div>
      <div className="min-w-0 flex-1 basis-60">
        <h2 className="font-display text-logo break-words">{name}</h2>
        <p className="mt-2 truncate text-body-lg">{email}</p>
        {user.createdAt && (
          <p className="mt-2.5 flex items-center gap-4.5 text-body">
            <CalendarDays aria-hidden className="size-6 shrink-0" strokeWidth={1.25} />
            Member since {monthOf(user.createdAt)}
          </p>
        )}
      </div>
      <Button variant="secondary" size="lg" icon={Pencil} onClick={() => openUserProfile()}>
        Edit profile
      </Button>
    </section>
  );
}

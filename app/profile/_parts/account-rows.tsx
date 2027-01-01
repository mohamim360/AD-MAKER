"use client";

import { useClerk } from "@clerk/nextjs";
import { Link2, LockKeyhole, Mail } from "lucide-react";
import Image from "next/image";
import type { ReactNode } from "react";
import { usePerson } from "@/app/_parts/use-person";
import { Button } from "@/components/ui/button";
import type { IconType } from "@/components/ui/icons";
import { Pill } from "@/components/ui/pill";

type RowProps = {
  icon: IconType;
  label: string;
  /** What it is now. */
  children: ReactNode;
  action?: ReactNode;
};

/** One line of the account card. */
export function Row({ icon: Icon, label, children, action }: RowProps) {
  return (
    <div className="grid min-h-13.5 grid-cols-[1.5rem_1fr_auto] items-center gap-x-5 gap-y-1 py-2 @2xl:grid-cols-[1.5rem_15.25rem_1fr_auto] @2xl:gap-x-8">
      <Icon aria-hidden className="size-6.5" strokeWidth={1.25} />
      <p className="font-display text-tab">{label}</p>
      <div className="min-w-0 text-body @max-2xl:col-start-2 @max-2xl:row-start-2">{children}</div>
      <div className="@max-2xl:col-start-3 @max-2xl:row-span-2 @max-2xl:row-start-1">{action}</div>
    </div>
  );
}

/** How this person signs in. Everything is changed in Clerk's window. */
export function AccountRows({ children }: { children: ReactNode }) {
  const { openUserProfile } = useClerk();
  const person = usePerson();
  const blank = <span className="block h-5 w-40 max-w-full rounded-check bg-sage" />;
  const accounts = person?.user.externalAccounts ?? [];
  const hasPassword = person?.user.passwordEnabled;
  return (
    <section aria-labelledby="account">
      <h2 id="account" className="font-display text-logo @2xl:pl-3.5">
        Account
      </h2>
      <div className="mt-4 divide-y divide-line-soft rounded-header border border-line-strong px-5 @2xl:px-7">
        <Row icon={Mail} label="Email">
          {person ? <p className="truncate">{person.email}</p> : blank}
        </Row>
        <Row
          icon={LockKeyhole}
          label="Password"
          action={
            person && (
              <Button
                variant="secondary"
                aria-label={hasPassword ? "Change password" : "Add a password"}
                onClick={() => openUserProfile({ __experimental_startPath: "/security" })}
                className="@2xl:min-w-31"
              >
                {hasPassword ? "Change" : "Add"}
              </Button>
            )
          }
        >
          {!person && blank}
          {person && !hasPassword && "Not set"}
          {hasPassword && (
            <span role="img" aria-label="Hidden" className="flex gap-1.5">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((dot) => (
                <span key={dot} className="size-2 rounded-pill bg-ink" />
              ))}
            </span>
          )}
        </Row>
        <Row icon={Link2} label="Connected accounts">
          {!person && blank}
          {person && !accounts.length && "None"}
          {accounts.length > 0 && (
            <span className="flex flex-wrap gap-2">
              {accounts.map((account) => (
                <Pill key={account.id} variant="soft" size="lg">
                  <Image
                    src={`https://img.clerk.com/static/${account.provider}.svg`}
                    alt=""
                    width={22}
                    height={22}
                    unoptimized
                  />
                  {/* Clerk says "Google Account". */}
                  {account.providerTitle().replace(/ account$/i, "")}
                </Pill>
              ))}
            </span>
          )}
        </Row>
        {children}
      </div>
    </section>
  );
}

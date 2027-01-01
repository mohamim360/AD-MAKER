"use client";

import { useClerk, useOrganizationList } from "@clerk/nextjs";
import { Plus } from "lucide-react";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { PopoverBox } from "@/components/ui/menu";
import { headerLinks } from "@/lib/links";

/*
 * A plan is bought for the space that is open, so these open another one. Clerk draws the
 * page again by itself after that.
 */

export function SwitchToPersonal() {
  const { setActive } = useClerk();
  const [pending, setPending] = useState(false);

  async function open() {
    setPending(true);
    await setActive({ organization: null }).catch(() => {});
    setPending(false);
  }

  return (
    <Button variant="secondary" size="xl" loading={pending} onClick={open}>
      Switch to personal
    </Button>
  );
}

/** The teams this person is an admin of, because only admins can buy. */
export function ChooseTeam() {
  const { openCreateOrganization } = useClerk();
  const { isLoaded, setActive, userMemberships } = useOrganizationList({
    userMemberships: { pageSize: 50 },
  });
  const [pending, setPending] = useState(false);
  const box = useId();
  const teams = (userMemberships?.data ?? []).filter(({ role }) => role === "org:admin");

  async function open(organization: string) {
    setPending(true);
    await setActive?.({ organization }).catch(() => {});
    setPending(false);
  }

  const create = () =>
    openCreateOrganization({ afterCreateOrganizationUrl: headerLinks.pricing });

  if (!teams.length) {
    return (
      <Button
        variant="secondary"
        size="xl"
        disabled={!isLoaded || userMemberships?.isLoading}
        onClick={create}
      >
        Create a team
      </Button>
    );
  }
  return (
    <>
      <Button variant="secondary" size="xl" loading={pending} popoverTarget={box}>
        Choose a team
      </Button>
      <PopoverBox id={box}>
        <ul className="grid max-h-60 gap-2 overflow-y-auto">
          {teams.map(({ organization }) => (
            <li key={organization.id}>
              <Button
                variant="secondary"
                size="sm"
                popoverTarget={box}
                onClick={() => open(organization.id)}
                className="w-full"
              >
                <span className="truncate">{organization.name}</span>
              </Button>
            </li>
          ))}
        </ul>
        <Button
          variant="ghost"
          size="sm"
          icon={Plus}
          popoverTarget={box}
          onClick={create}
          className="mt-2 w-full"
        >
          Create a team
        </Button>
      </PopoverBox>
    </>
  );
}

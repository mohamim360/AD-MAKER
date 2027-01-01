"use client";

import { useOrganization } from "@clerk/nextjs";

/** The open team's name. It comes from the browser's session, so it can be a moment late. */
export function TeamName({ teamId }: { teamId: string }) {
  const { organization } = useOrganization();
  return organization?.id === teamId ? organization.name : "your team";
}

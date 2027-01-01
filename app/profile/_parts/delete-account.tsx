"use client";

import { useClerk, useReverification } from "@clerk/nextjs";
import { isReverificationCancelledError } from "@clerk/nextjs/errors";
import { Trash2 } from "lucide-react";
import { type FormEvent, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PLANS } from "@/lib/plans";
import { type AccountCheck, checkAccount, deleteAccount } from "../actions";
import { Row } from "./account-rows";
import { DELETE_WORD } from "./delete-word";

/*
 * Deleting an account. It opens in the page and not in a dialog, because Clerk's own window,
 * which asks who it is, has to open over it.
 */

const noAnswer = "We didn’t get an answer. Try again.";

/** The teams that need another admin first. */
function Blocked({ teams, onCheck }: { teams: AccountCheck["blocking"]; onCheck: () => void }) {
  const clerk = useClerk();

  async function manage(teamId: string) {
    await clerk.setActive({ organization: teamId });
    clerk.openOrganizationProfile({ __experimental_startPath: "/organization-members" });
  }

  return (
    <div className="grid gap-4">
      {teams.map(({ id, name }) => (
        <div key={id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <p className="min-w-0 flex-1 basis-70 text-body">
            You’re the only admin of <b>{name}</b>. Make someone else an admin first.
          </p>
          <Button onClick={() => manage(id).catch(() => {})}>Manage team</Button>
        </div>
      ))}
      <div>
        <Button variant="secondary" onClick={onCheck}>
          Check again
        </Button>
      </div>
    </div>
  );
}

type ReadyProps = { check: AccountCheck; onCancel: () => void };

/** What goes, and the last question. */
function Ready({ check: { alone, isPaid }, onCancel }: ReadyProps) {
  const remove = useReverification(deleteAccount);
  const [word, setWord] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setPending(true);
    try {
      const teamIds = alone.map(({ id }) => id);
      const answer = await remove({ word: word.trim(), teamIds });
      if (!answer?.error) {
        // A full load, so nothing of the account stays in this tab.
        window.location.replace("/sign-in");
        return;
      }
      setError(answer.error);
    } catch (problem) {
      setError(
        isReverificationCancelledError(problem)
          ? "Confirm that it’s you to delete your account."
          : noAnswer,
      );
    }
    setPending(false);
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <div className="grid max-w-160 gap-2 text-body">
        <p>
          This can’t be undone. Your personal chats, photos and ads are deleted, and your login
          with them. What you made in a team stays with the team.
        </p>
        {isPaid && <p>Your {PLANS.pro.name} plan ends now, without money back.</p>}
        {alone.map((team) => (
          <p key={team.id}>
            <b>{team.name}</b> is deleted too, because nobody else is in it.
            {team.isPaid && ` Its ${PLANS.team.name} plan ends now, without money back.`}
          </p>
        ))}
      </div>
      <Input
        label={`Type ${DELETE_WORD} to confirm`}
        value={word}
        onChange={(event) => setWord(event.target.value)}
        disabled={pending}
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        className="max-w-80"
      />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" loading={pending} disabled={word.trim() !== DELETE_WORD}>
          {pending ? "Deleting" : "Delete my account"}
        </Button>
        <Button variant="secondary" disabled={pending} onClick={onCancel}>
          Cancel
        </Button>
      </div>
      {pending && (
        <p role="status" className="text-small text-muted">
          This can take a minute. Keep this page open.
        </p>
      )}
      {error && (
        <p role="alert" className="text-body text-danger">
          {error}
        </p>
      )}
    </form>
  );
}

type DeleteAccountProps = {
  /** An earlier try stopped halfway. It is then a notice at the top of the page. */
  hasStarted?: boolean;
  /** Shows this answer without asking, for the design system page. */
  sample?: AccountCheck;
};

export function DeleteAccount({ hasStarted = false, sample }: DeleteAccountProps) {
  const panel = useId();
  const [check, setCheck] = useState<AccountCheck | null>(sample ?? null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function open() {
    setError(null);
    setPending(true);
    const answer = await checkAccount().catch(() => ({ error: noAnswer }));
    setPending(false);
    if ("error" in answer) setError(answer.error);
    else setCheck(answer);
  }
  const close = () => setCheck(null);

  const button = (
    <Button
      variant={hasStarted ? "primary" : "secondary"}
      loading={pending}
      aria-label={hasStarted ? undefined : "Delete account"}
      aria-expanded={check !== null}
      aria-controls={panel}
      onClick={check ? close : open}
      className="@2xl:min-w-31"
    >
      {hasStarted ? "Finish deleting" : "Delete"}
    </Button>
  );
  const details = (
    <div id={panel} className={check || error ? "pt-2 pb-5" : undefined}>
      {error && (
        <p role="alert" className="text-body text-danger">
          {error}
        </p>
      )}
      {check &&
        (check.blocking.length ? (
          <Blocked teams={check.blocking} onCheck={open} />
        ) : (
          <Ready check={check} onCancel={close} />
        ))}
    </div>
  );

  if (hasStarted) {
    return (
      <section aria-label="Delete account" className="rounded-header bg-sage px-6 @2xl:px-8.5">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-5">
          <p className="text-body-lg">Your account is partly deleted. Try again to finish.</p>
          {button}
        </div>
        {details}
      </section>
    );
  }
  return (
    <div>
      <Row icon={Trash2} label="Delete account" action={button}>
        <p>Your chats, images and login</p>
      </Row>
      {details}
    </div>
  );
}

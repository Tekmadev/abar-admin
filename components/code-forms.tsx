'use client';

import { useActionState, useEffect, useRef } from 'react';

import { enterCode, finishSetUp, startSetUp } from '@/lib/actions/sign-in';

import { Button, CodeField, Field, Problem } from './ui';

function Trust() {
  return (
    <label className="flex min-h-touch items-center gap-3 text-small">
      <input
        type="checkbox"
        name="trusted"
        value="yes"
        className="size-5 shrink-0 accent-primary"
      />
      Trust this device for 30 days. Only on your own phone or computer.
    </label>
  );
}

export function EnterCode() {
  const [state, send, sending] = useActionState(enterCode, {});
  return (
    <form action={send} className="grid gap-5">
      <CodeField id="code" />
      <Trust />
      {state.error === undefined ? null : <Problem>{state.error}</Problem>}
      <Button type="submit" disabled={sending}>
        {sending ? 'One moment…' : 'Continue'}
      </Button>
    </form>
  );
}

/** Adds an authenticator: name it, scan its picture, type its first code. */
export function SetUp({ first, onDone }: { first: boolean; onDone?: () => void }) {
  const [started, start, starting] = useActionState(startSetUp, {});
  const [finished, finish, finishing] = useActionState(finishSetUp, {});
  const told = useRef(false);

  useEffect(() => {
    if (finished.done !== undefined && !told.current) {
      told.current = true;
      onDone?.();
    }
  }, [finished.done, onDone]);

  const { authenticator } = started;
  if (authenticator === undefined) {
    return (
      <form action={start} className="grid gap-5">
        <Field
          id="authenticator-name"
          name="name"
          label="Name of the device it is on"
          defaultValue={first ? 'My phone' : ''}
          maxLength={40}
          required
        />
        {first ? null : <CodeField id="authenticator-old" label="A code from the one you have" />}
        {started.error === undefined ? null : <Problem>{started.error}</Problem>}
        <Button type="submit" disabled={starting}>
          {starting ? 'One moment…' : 'Show the QR code'}
        </Button>
      </form>
    );
  }
  return (
    <form action={finish} className="grid gap-5">
      <p>Scan this with Google Authenticator or another authenticator app.</p>
      {/* eslint-disable-next-line @next/next/no-img-element -- made on the server for this page */}
      <img
        src={authenticator.picture}
        alt="QR code to scan with your authenticator app"
        className="size-52 rounded-card bg-surface p-3 ring-line"
      />
      <details className="text-small">
        <summary className="min-h-touch cursor-pointer content-center font-semibold">
          Cannot scan it? Type this key
        </summary>
        <code className="block rounded-input bg-sunken px-4 py-3 break-all select-all">
          {authenticator.secret}
        </code>
      </details>
      <input type="hidden" name="authenticator" value={authenticator.id} />
      <input type="hidden" name="first" value={first ? 'yes' : 'no'} />
      <CodeField id="authenticator-new" label="The code it shows now" />
      {first ? <Trust /> : null}
      {finished.error === undefined ? null : <Problem>{finished.error}</Problem>}
      <Button type="submit" disabled={finishing}>
        {finishing ? 'One moment…' : 'Finish'}
      </Button>
    </form>
  );
}

'use client';

import { type ReactNode, useActionState, useEffect, useId, useRef } from 'react';

import type { FormState } from '@/lib/actions/state';

import { Button, CodeField, Problem } from './ui';

/**
 * A change worth a second look: a button that opens a box saying what will happen. When the
 * database asks for a new code, the box asks for it and sends the same change again.
 */
export function Confirm({
  open: openLabel,
  title,
  confirm,
  children,
  action,
  danger = false,
  needsCode = false,
  look,
}: {
  open: string;
  title: string;
  confirm: string;
  children: ReactNode;
  action: (before: FormState, form: FormData) => Promise<FormState>;
  danger?: boolean;
  /** The last code is too old for this change, so ask right away. */
  needsCode?: boolean;
  look?: 'secondary' | 'quiet' | 'dangerQuiet' | 'primary';
}) {
  const box = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [state, send, sending] = useActionState(action, {});

  useEffect(() => {
    if (state.done !== undefined) box.current?.close();
  }, [state.done]);

  return (
    <>
      <Button
        look={look ?? (danger ? 'dangerQuiet' : 'secondary')}
        size="small"
        onClick={() => box.current?.showModal()}
      >
        {openLabel}
      </Button>
      <dialog
        ref={box}
        aria-labelledby={`${id}-title`}
        className="m-auto w-[min(100%-2rem,28rem)] rounded-sheet bg-surface p-6 text-ink shadow-float backdrop:bg-scrim open:animate-pop-in"
      >
        <form action={send} className="grid gap-4">
          <h2 id={`${id}-title`} className="text-h2">
            {title}
          </h2>
          <div className="grid gap-3 text-body">{children}</div>
          {needsCode || state.codeNeeded === true ? (
            <CodeField id={`${id}-code`} label="A new code from your authenticator app" />
          ) : null}
          {state.error === undefined ? null : <Problem>{state.error}</Problem>}
          <div className="flex flex-wrap justify-end gap-2">
            <Button look="quiet" onClick={() => box.current?.close()}>
              Cancel
            </Button>
            <Button type="submit" look={danger ? 'danger' : 'primary'} disabled={sending}>
              {sending ? 'One moment…' : confirm}
            </Button>
          </div>
        </form>
      </dialog>
    </>
  );
}

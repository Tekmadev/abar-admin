'use client';

import { useActionState } from 'react';

import { signIn } from '@/lib/actions/sign-in';

import { RobotCheck } from './robot-check';
import { Button, Field, Problem } from './ui';

export function SignInForm({ siteKey, nonce }: { siteKey: string | null; nonce?: string }) {
  const [state, send, sending] = useActionState(signIn, {});
  return (
    <form action={send} className="grid gap-5">
      <Field id="email" name="email" type="email" label="Email" autoComplete="username" required />
      <Field
        id="password"
        name="password"
        type="password"
        label="Password"
        autoComplete="current-password"
        required
      />
      {siteKey === null ? null : <RobotCheck key={state.tries} siteKey={siteKey} nonce={nonce} />}
      {state.error === undefined ? null : <Problem>{state.error}</Problem>}
      <Button type="submit" disabled={sending}>
        {sending ? 'One moment…' : 'Sign in'}
      </Button>
    </form>
  );
}

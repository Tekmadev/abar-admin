'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { renderSVG } from 'uqr';

import { forgetSession, readSession, saveSession } from '@/lib/auth/cookie';
import { deviceName } from '@/lib/auth/device';
import {
  checkCode,
  endSession,
  getAuthenticators,
  removeAuthenticator,
  signInWithPassword,
  startAuthenticator,
} from '@/lib/auth/gotrue';
import type { Session } from '@/lib/auth/session';
import { AUTH_WORDS, readCode, verifyCode } from '@/lib/auth/verify';
import { rpcWith } from '@/lib/data/rpc';
import { doneSchema, meSchema } from '@/lib/data/schemas';

import { field } from './change';
import type { FormState } from './state';

// The same words for a wrong password and for somebody who is not on the team.
const NOT_IN = 'That email and password do not open the panel.';

export async function signIn(before: FormState, form: FormData): Promise<FormState> {
  const tries = (before.tries ?? 0) + 1;
  const email = field(form, 'email');
  const password = form.get('password');
  if (email === '' || typeof password !== 'string' || password === '') {
    return { tries, error: 'Type your email and your password.' };
  }
  const signedIn = await signInWithPassword(
    email,
    password,
    field(form, 'cf-turnstile-response') || null,
  );
  if (!signedIn.ok) {
    return { tries, error: signedIn.error === 'wrong' ? NOT_IN : AUTH_WORDS[signedIn.error] };
  }
  const me = await rpcWith(signedIn.value, 'team_me', {}, meSchema);
  if (!me.ok || me.value.state === 'none') {
    await endSession(signedIn.value);
    return { tries, error: me.ok ? NOT_IN : AUTH_WORDS.unavailable };
  }
  await saveSession(signedIn.value);
  redirect('/code');
}

export async function signOut(): Promise<void> {
  const session = await readSession();
  if (session !== null) await endSession(session);
  await forgetSession();
  redirect('/sign-in');
}

/** After a right code: tells the database about this device, and keeps the session. */
async function letIn(session: Session, trusted: boolean): Promise<FormState> {
  const device = deviceName((await headers()).get('user-agent'));
  const started = await rpcWith(
    session,
    'team_start_session',
    { p_trusted: trusted, p_device: device },
    doneSchema,
  );
  if (!started.ok) return { error: AUTH_WORDS.unavailable };
  await saveSession({ ...session, trusted });
  redirect('/');
}

export async function enterCode(_: FormState, form: FormData): Promise<FormState> {
  const session = await readSession();
  if (session === null) redirect('/sign-in');
  const code = readCode(form.get('code'));
  if (code === null) return { error: 'Type the six digits of the code.' };
  const verified = await verifyCode(session, code);
  if (!verified.ok) return { error: AUTH_WORDS[verified.error] };
  return letIn(verified.session, form.get('trusted') === 'yes');
}

export interface SetUpState extends FormState {
  authenticator?: { id: string; secret: string; picture: string };
}

const NAME = /^[\p{L}\p{N} .'()-]{1,40}$/u;

/** Starts a new authenticator, clearing away ones that were started and never finished. */
export async function startSetUp(_: SetUpState, form: FormData): Promise<SetUpState> {
  let session = await readSession();
  if (session === null) redirect('/sign-in');
  const name = field(form, 'name');
  if (!NAME.test(name)) return { error: 'Give it a short name, such as "My phone".' };
  const found = await getAuthenticators(session);
  if (!found.ok) return { error: AUTH_WORDS[found.error] };
  if (found.value.some((one) => one.verified && one.name.toLowerCase() === name.toLowerCase())) {
    return { error: 'You have an authenticator with that name.' };
  }
  // Another authenticator opens everything, so only a code from one that is there already adds it:
  // not whoever finds this browser open.
  if (found.value.some((one) => one.verified)) {
    const code = readCode(form.get('code'));
    if (code === null) {
      return { codeNeeded: true, error: 'Type the six digits of a code from the one you have.' };
    }
    const verified = await verifyCode(session, code);
    if (!verified.ok) return { codeNeeded: true, error: AUTH_WORDS[verified.error] };
    session = verified.session;
    await saveSession(session);
  }
  for (const one of found.value) {
    if (!one.verified) await removeAuthenticator(session, one.id);
  }
  const started = await startAuthenticator(session, name);
  if (!started.ok) return { error: AUTH_WORDS[started.error] };
  const { id, secret, uri } = started.value;
  // Drawn here, so the secret goes to no picture service.
  const picture = `data:image/svg+xml;base64,${Buffer.from(renderSVG(uri, { border: 2 })).toString('base64')}`;
  return { authenticator: { id, secret, picture } };
}

/** The first code of a new authenticator. The first one of all also lets its person in. */
export async function finishSetUp(before: FormState, form: FormData): Promise<FormState> {
  const session = await readSession();
  if (session === null) redirect('/sign-in');
  const code = readCode(form.get('code'));
  if (code === null) return { error: 'Type the six digits of the code.' };
  const checked = await checkCode(session, field(form, 'authenticator'), code);
  if (!checked.ok) return { error: AUTH_WORDS[checked.error] };
  if (form.get('first') === 'yes') {
    return letIn(checked.value, form.get('trusted') === 'yes');
  }
  await saveSession(checked.value);
  return { done: (before.done ?? 0) + 1 };
}

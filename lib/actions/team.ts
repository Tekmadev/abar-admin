'use server';

import { readSession, saveSession } from '@/lib/auth/cookie';
import { getAuthenticators, refreshSession, removeAuthenticator } from '@/lib/auth/gotrue';
import { AUTH_WORDS, readCode, verifyCode } from '@/lib/auth/verify';

import { change, field } from './change';
import type { FormState } from './state';

export async function addMember(before: FormState, form: FormData): Promise<FormState> {
  const email = field(form, 'email');
  const name = field(form, 'name');
  if (!email.includes('@') || name === '' || name.length > 60) {
    return { codeNeeded: before.codeNeeded, error: 'Type their email and their name.' };
  }
  return change(before, form, 'team_add_member', {
    p_email: email,
    p_name: name,
    p_role: field(form, 'role') === 'owner' ? 'owner' : 'viewer',
  });
}

export async function removeMember(id: string, before: FormState, form: FormData) {
  return change(before, form, 'team_remove_member', { p_user_id: id });
}

export async function endDevice(id: string, before: FormState, form: FormData) {
  return change(before, form, 'team_end_session', { p_session_id: id });
}

/** Always with a new code, from one that stays: so a lost phone cannot remove the other one. */
export async function dropAuthenticator(
  id: string,
  before: FormState,
  form: FormData,
): Promise<FormState> {
  const session = await readSession();
  if (session === null) return { error: AUTH_WORDS.ended };
  const code = readCode(form.get('code'));
  if (code === null) return { codeNeeded: true, error: 'Type the six digits of the code.' };
  const found = await getAuthenticators(session);
  if (!found.ok) return { codeNeeded: true, error: AUTH_WORDS[found.error] };
  if (!found.value.some((one) => one.verified && one.id !== id)) {
    return { error: 'This is your only authenticator. Add another one first.' };
  }
  const verified = await verifyCode(session, code, id);
  if (!verified.ok) return { codeNeeded: true, error: AUTH_WORDS[verified.error] };
  await saveSession(verified.session);
  const removed = await removeAuthenticator(verified.session, id);
  if (!removed.ok) return { error: AUTH_WORDS[removed.error] };
  const refreshed = await refreshSession(verified.session);
  if (refreshed.ok) await saveSession(refreshed.value);
  return { done: (before.done ?? 0) + 1 };
}

import 'server-only';

import { revalidatePath } from 'next/cache';

import { readSession, saveSession } from '@/lib/auth/cookie';
import { AUTH_WORDS, readCode, verifyCode } from '@/lib/auth/verify';
import { rpcWith, sendToSignIn } from '@/lib/data/rpc';
import { doneSchema } from '@/lib/data/schemas';

import type { FormState } from './state';

const WORDS: Record<string, string> = {
  not_found: 'It is not there any more. Reload the page.',
  not_open: 'It has not opened for the first time yet. Only its owner can do that.',
  not_deleted: 'It is not deleted any more. Reload the page.',
  no_owner: 'None of its owners has an account any more, so nobody could run it.',
  address_taken: 'Another restaurant has its address now.',
  no_account: 'There is no account with that email. Make it in Supabase first.',
  used_account:
    'That account cannot join: somebody has signed in with it before, or its email is not confirmed. Make a new one in Supabase, only for the panel.',
  already_member: 'They are on the team already.',
  yourself: 'You cannot remove yourself. Another owner has to.',
};

/**
 * Sends one change to the database. A form with a `code` field has that code checked first, which
 * is what lets the change through when the last one is over ten minutes old.
 */
export async function change(
  before: FormState,
  form: FormData,
  name: string,
  args: Record<string, unknown>,
): Promise<FormState> {
  let session = await readSession();
  if (session === null) {
    sendToSignIn('none');
    return {};
  }
  if (form.has('code')) {
    const code = readCode(form.get('code'));
    if (code === null) return { codeNeeded: true, error: 'Type the six digits of the code.' };
    const verified = await verifyCode(session, code);
    if (!verified.ok) return { codeNeeded: true, error: AUTH_WORDS[verified.error] };
    session = verified.session;
    await saveSession(session);
  }
  const answer = await rpcWith(session, name, args, doneSchema);
  if (!answer.ok) {
    sendToSignIn(answer.error);
    if (answer.error === 'fresh_code') return { codeNeeded: true };
    if (answer.error === 'owner_only') return { error: 'Only an owner can do this.' };
    return { error: 'That was not saved. Try again in a minute.' };
  }
  if (!answer.value.ok) return { error: WORDS[answer.value.error] ?? 'That was not saved.' };
  revalidatePath('/', 'layout');
  return { done: (before.done ?? 0) + 1 };
}

export function field(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === 'string' ? value.trim() : '';
}

import 'server-only';

import { type AuthError, checkCode, getAuthenticators } from './gotrue';
import type { Session } from './session';

export const AUTH_WORDS: Record<AuthError, string> = {
  wrong: 'That code is not right. Codes change every 30 seconds, so try the one showing now.',
  too_many: 'Too many tries. Wait a few minutes, then try again.',
  ended: 'You were signed out. Sign in again.',
  robot: 'The check against robots did not pass. Reload the page and try again.',
  unavailable: 'Sign-in could not be reached. Try again in a minute.',
};

/** The six digits in what was typed ("123 456"), or null. */
export function readCode(typed: FormDataEntryValue | null): string | null {
  if (typeof typed !== 'string') return null;
  const digits = typed.replace(/[\s-]/g, '');
  return /^\d{6}$/.test(digits) ? digits : null;
}

/** Tries the code with each of the person's authenticators: nobody has to say which one it is from. */
export async function verifyCode(
  session: Session,
  code: string,
  /** An authenticator whose codes do not count, because it is about to go. */
  except?: string,
): Promise<{ ok: true; session: Session } | { ok: false; error: AuthError }> {
  const found = await getAuthenticators(session);
  if (!found.ok) return found;
  for (const authenticator of found.value) {
    if (!authenticator.verified || authenticator.id === except) continue;
    const checked = await checkCode(session, authenticator.id, code);
    if (checked.ok) return { ok: true, session: checked.value };
    if (checked.error !== 'wrong') return checked;
  }
  return { ok: false, error: 'wrong' };
}

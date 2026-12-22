import 'server-only';

import { cookies, headers } from 'next/headers';

import {
  decodeSession,
  encodeSession,
  isSecure,
  type Session,
  sessionCookieName,
  sessionCookieOptions,
} from './session';

async function secure(): Promise<boolean> {
  return isSecure((await headers()).get('host') ?? '');
}

export async function readSession(): Promise<Session | null> {
  return decodeSession((await cookies()).get(sessionCookieName(await secure()))?.value);
}

/** Only in a server action: pages cannot set cookies. */
export async function saveSession(session: Session): Promise<void> {
  const safe = await secure();
  (await cookies()).set(
    sessionCookieName(safe),
    encodeSession(session),
    sessionCookieOptions(safe, session.trusted),
  );
}

export async function forgetSession(): Promise<void> {
  const safe = await secure();
  (await cookies()).set(sessionCookieName(safe), '', {
    ...sessionCookieOptions(safe, false),
    maxAge: 0,
  });
}

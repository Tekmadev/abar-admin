import { type NextRequest, NextResponse } from 'next/server';

import { refreshSession } from '@/lib/auth/gotrue';
import {
  decodeSession,
  encodeSession,
  isSecure,
  needsRefresh,
  sessionCookieName,
  sessionCookieOptions,
} from '@/lib/auth/session';
import { turnstileSiteKey } from '@/lib/env';
import { securityPolicy } from '@/lib/security-policy';

/**
 * Before every page: a session about to expire is refreshed (pages cannot set cookies), a browser
 * without one goes to the sign-in page, and the page gets its security policy. This is no access
 * check: the database makes that on every call (lib/data/rpc.ts).
 */
export async function proxy(request: NextRequest): Promise<NextResponse> {
  const secure = isSecure(request.headers.get('host') ?? '');
  const name = sessionCookieName(secure);
  const session = decodeSession(request.cookies.get(name)?.value);

  let save: { value: string; trusted: boolean } | 'forget' | null = null;
  if (session === null) {
    if (request.cookies.has(name)) save = 'forget';
  } else if (needsRefresh(session, Date.now())) {
    const refreshed = await refreshSession(session);
    if (refreshed.ok) {
      save = { value: encodeSession(refreshed.value), trusted: session.trusted };
    } else if (refreshed.error === 'ended' || refreshed.error === 'wrong') {
      save = 'forget';
    }
  }
  if (save === 'forget') request.cookies.delete(name);
  else if (save !== null) request.cookies.set(name, save.value);

  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const policy = securityPolicy({
    nonce,
    development: process.env.NODE_ENV === 'development',
    robotCheck: turnstileSiteKey() !== null,
  });
  const headers = new Headers(request.headers);
  headers.set('x-nonce', nonce);
  headers.set('content-security-policy', policy);

  let response: NextResponse;
  if (!request.cookies.has(name) && request.nextUrl.pathname !== '/sign-in') {
    response = NextResponse.redirect(new URL('/sign-in', request.url), 303);
  } else {
    response = NextResponse.next({ request: { headers } });
  }
  response.headers.set('content-security-policy', policy);
  response.headers.set('cache-control', 'private, no-store');
  if (save === 'forget') {
    response.cookies.set(name, '', { ...sessionCookieOptions(secure, false), maxAge: 0 });
  } else if (save !== null) {
    response.cookies.set(name, save.value, sessionCookieOptions(secure, save.trusted));
  }
  return response;
}

export const config = {
  matcher: ['/((?!_next/|.*\\.[a-zA-Z0-9]+$).*)'],
};

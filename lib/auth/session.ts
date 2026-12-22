/**
 * The signed-in person's Supabase session, kept in one httpOnly cookie. Page scripts never see
 * it. What the token says is only read here for timing: Postgres checks the token and decides.
 */

export interface Session {
  accessToken: string;
  refreshToken: string;
  /** When the access token expires, in seconds since 1970. */
  expiresAt: number;
  /** They chose to trust this device, so the cookie outlives the browser. */
  trusted: boolean;
}

const TRUSTED_SECONDS = 30 * 24 * 60 * 60;
const REFRESH_MARGIN_SECONDS = 60;

/** `__Host-` ties the cookie to this exact host over https; localhost has no https. */
export function sessionCookieName(secure: boolean): string {
  return secure ? '__Host-abar_admin' : 'abar_admin';
}

export function isSecure(host: string): boolean {
  const name = host.replace(/:\d+$/, '');
  return !(name === 'localhost' || name === '127.0.0.1');
}

export function sessionCookieOptions(secure: boolean, trusted: boolean) {
  return {
    httpOnly: true,
    secure,
    sameSite: 'lax',
    path: '/',
    // Without an age the cookie goes when the browser closes.
    ...(trusted ? { maxAge: TRUSTED_SECONDS } : {}),
  } as const;
}

export function encodeSession(session: Session): string {
  return Buffer.from(
    JSON.stringify([
      session.accessToken,
      session.refreshToken,
      session.expiresAt,
      session.trusted ? 1 : 0,
    ]),
  ).toString('base64url');
}

export function decodeSession(value: string | undefined): Session | null {
  if (!value || value.length > 8192) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(value, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
  if (!Array.isArray(parsed)) return null;
  const [accessToken, refreshToken, expiresAt, trusted] = parsed as unknown[];
  if (
    typeof accessToken !== 'string' ||
    typeof refreshToken !== 'string' ||
    typeof expiresAt !== 'number' ||
    accessToken.split('.').length !== 3 ||
    refreshToken === ''
  ) {
    return null;
  }
  return { accessToken, refreshToken, expiresAt, trusted: trusted === 1 };
}

export function needsRefresh(session: Session, nowMs: number): boolean {
  return session.expiresAt - REFRESH_MARGIN_SECONDS <= nowMs / 1000;
}

import 'server-only';

import { z } from 'zod';

import { settings } from '@/lib/env';

import type { Session } from './session';

/**
 * Supabase Auth over its REST API, from server code only and with the publishable key. Every call
 * answers `{ ok: true, value }` or one of the reasons below; none throws.
 */

export type AuthError =
  /** Wrong email or password, or a wrong or used code. */
  | 'wrong'
  | 'too_many'
  /** The session has ended. */
  | 'ended'
  /** The check against robots did not pass. */
  | 'robot'
  | 'unavailable';

export type AuthResult<T> = { ok: true; value: T } | { ok: false; error: AuthError };

const TIMEOUT_MS = 10_000;

const tokenAnswer = z.object({
  access_token: z.string(),
  refresh_token: z.string(),
  expires_in: z.number(),
});

const factor = z.object({
  id: z.string(),
  friendly_name: z.string().nullish(),
  factor_type: z.string(),
  status: z.string(),
  created_at: z.string(),
});

const userAnswer = z.object({ email: z.string().nullish(), factors: z.array(factor).nullish() });

const enrollAnswer = z.object({
  id: z.string(),
  totp: z.object({ secret: z.string(), uri: z.string() }),
});

export interface Authenticator {
  id: string;
  name: string;
  verified: boolean;
  addedAt: string;
}

function reason(status: number, code: string): AuthError {
  if (status === 429 || code.startsWith('over_')) return 'too_many';
  if (code === 'captcha_failed') return 'robot';
  if (
    [
      'invalid_credentials',
      'mfa_verification_failed',
      'mfa_challenge_expired',
      'email_not_confirmed',
      'validation_failed',
      'user_banned',
    ].includes(code)
  ) {
    return 'wrong';
  }
  if (
    [
      'refresh_token_not_found',
      'refresh_token_already_used',
      'session_not_found',
      'session_expired',
      'bad_jwt',
      'user_not_found',
    ].includes(code) ||
    status === 401
  ) {
    return 'ended';
  }
  return 'unavailable';
}

async function call<T>(
  schema: z.ZodType<T>,
  method: 'GET' | 'POST' | 'DELETE',
  path: string,
  { body, accessToken }: { body?: unknown; accessToken?: string } = {},
): Promise<AuthResult<T>> {
  const to = settings();
  if (to === null) return { ok: false, error: 'unavailable' };
  try {
    const response = await fetch(`${to.url}/auth/v1${path}`, {
      method,
      headers: {
        apikey: to.key,
        accept: 'application/json',
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
        ...(accessToken === undefined ? {} : { authorization: `Bearer ${accessToken}` }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const text = await response.text();
    const answer: unknown = text === '' ? {} : JSON.parse(text);
    if (!response.ok) {
      const said = z
        .object({
          error_code: z.string().optional(),
          code: z.union([z.string(), z.number()]).optional(),
        })
        .safeParse(answer);
      const code = said.success ? (said.data.error_code ?? String(said.data.code ?? '')) : '';
      return { ok: false, error: reason(response.status, code) };
    }
    const parsed = schema.safeParse(answer);
    return parsed.success ? { ok: true, value: parsed.data } : { ok: false, error: 'unavailable' };
  } catch {
    return { ok: false, error: 'unavailable' };
  }
}

function toSession(
  result: AuthResult<z.infer<typeof tokenAnswer>>,
  trusted: boolean,
): AuthResult<Session> {
  if (!result.ok) return result;
  return {
    ok: true,
    value: {
      accessToken: result.value.access_token,
      refreshToken: result.value.refresh_token,
      expiresAt: Math.floor(Date.now() / 1000) + result.value.expires_in,
      trusted,
    },
  };
}

export async function signInWithPassword(
  email: string,
  password: string,
  robotToken: string | null,
): Promise<AuthResult<Session>> {
  return toSession(
    await call(tokenAnswer, 'POST', '/token?grant_type=password', {
      body: {
        email,
        password,
        ...(robotToken === null ? {} : { gotrue_meta_security: { captcha_token: robotToken } }),
      },
    }),
    false,
  );
}

export async function refreshSession(session: Session): Promise<AuthResult<Session>> {
  return toSession(
    await call(tokenAnswer, 'POST', '/token?grant_type=refresh_token', {
      body: { refresh_token: session.refreshToken },
    }),
    session.trusted,
  );
}

/** Ends this session only: other devices stay signed in. */
export async function endSession(session: Session): Promise<void> {
  await call(z.unknown(), 'POST', '/logout?scope=local', { accessToken: session.accessToken });
}

export async function getAuthenticators(session: Session): Promise<AuthResult<Authenticator[]>> {
  const user = await call(userAnswer, 'GET', '/user', { accessToken: session.accessToken });
  if (!user.ok) return user;
  return {
    ok: true,
    value: (user.value.factors ?? [])
      .filter((one) => one.factor_type === 'totp')
      .map((one) => ({
        id: one.id,
        name: one.friendly_name ?? '',
        verified: one.status === 'verified',
        addedAt: one.created_at,
      })),
  };
}

export interface NewAuthenticator {
  id: string;
  secret: string;
  uri: string;
}

/** Starts a new authenticator. It counts only after its first code. */
export async function startAuthenticator(
  session: Session,
  name: string,
): Promise<AuthResult<NewAuthenticator>> {
  const started = await call(enrollAnswer, 'POST', '/factors', {
    accessToken: session.accessToken,
    body: { factor_type: 'totp', friendly_name: name, issuer: 'Abar admin' },
  });
  if (!started.ok) return started;
  return { ok: true, value: { id: started.value.id, ...started.value.totp } };
}

export async function removeAuthenticator(
  session: Session,
  id: string,
): Promise<AuthResult<unknown>> {
  return call(z.unknown(), 'DELETE', `/factors/${encodeURIComponent(id)}`, {
    accessToken: session.accessToken,
  });
}

/** Tries a code with one authenticator. The session that comes back carries the time of it. */
export async function checkCode(
  session: Session,
  authenticatorId: string,
  code: string,
): Promise<AuthResult<Session>> {
  const path = `/factors/${encodeURIComponent(authenticatorId)}`;
  const { accessToken } = session;
  const challenge = await call(z.object({ id: z.string() }), 'POST', `${path}/challenge`, {
    accessToken,
    body: {},
  });
  if (!challenge.ok) return challenge;
  return toSession(
    await call(tokenAnswer, 'POST', `${path}/verify`, {
      accessToken,
      body: { challenge_id: challenge.value.id, code },
    }),
    session.trusted,
  );
}

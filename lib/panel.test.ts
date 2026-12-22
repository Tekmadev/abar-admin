import { afterEach, describe, expect, it, vi } from 'vitest';

import { readList } from '@/components/lists';

import { deviceName } from './auth/device';
import { refreshSession, signInWithPassword } from './auth/gotrue';
import {
  decodeSession,
  encodeSession,
  isSecure,
  needsRefresh,
  sessionCookieName,
  sessionCookieOptions,
} from './auth/session';
import { readCode } from './auth/verify';
import { rpcWith } from './data/rpc';
import { doneSchema, type LogEntry } from './data/schemas';
import { settings } from './env';
import { isId } from './ids';
import { securityPolicy } from './security-policy';
import { describeChange, showPhone, waited } from './words';

const session = { accessToken: 'a.b.c', refreshToken: 'r', expiresAt: 1000, trusted: true };

function connect(answer: () => Response | Promise<Response>) {
  vi.stubEnv('SUPABASE_URL', 'https://example.test/');
  vi.stubEnv('SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_example');
  const fetched = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () =>
    answer(),
  );
  vi.stubGlobal('fetch', fetched);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  return fetched;
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('the session cookie', () => {
  it('comes back as it was', () => {
    expect(decodeSession(encodeSession(session))).toEqual(session);
  });

  it.each([undefined, '', 'x', Buffer.from('[1,2,3]').toString('base64url'), 'a'.repeat(9000)])(
    'is nothing when it is broken',
    (value) => {
      expect(decodeSession(value)).toBeNull();
    },
  );

  it('is httpOnly, tied to its host, and outlives the browser only when trusted', () => {
    expect(sessionCookieName(isSecure('admin.abar.food'))).toBe('__Host-abar_admin');
    expect(isSecure('localhost:3100')).toBe(false);
    expect(isSecure('localhost.example.com')).toBe(true);
    expect(sessionCookieOptions(true, true)).toMatchObject({
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      maxAge: 2_592_000,
    });
    expect(sessionCookieOptions(true, false)).not.toHaveProperty('maxAge');
  });

  it('is refreshed a minute early', () => {
    expect(needsRefresh(session, 939_000)).toBe(false);
    expect(needsRefresh(session, 940_000)).toBe(true);
  });
});

describe('settings', () => {
  it('refuses a secret key', () => {
    vi.stubEnv('SUPABASE_URL', 'https://example.test');
    vi.stubEnv('SUPABASE_PUBLISHABLE_KEY', ['sb', 'secret', 'x'].join('_'));
    expect(() => settings()).toThrow(/secret key/);
  });
});

describe('signing in', () => {
  it('sends the publishable key and nothing about robots without a check', async () => {
    const fetched = connect(() =>
      Response.json({ access_token: 'a.b.c', refresh_token: 'r', expires_in: 3600 }),
    );
    const answer = await signInWithPassword('sam@example.com', 'pw', null);
    expect(answer).toMatchObject({ ok: true, value: { trusted: false } });
    const [url, init] = fetched.mock.calls[0] ?? [];
    expect(url).toBe('https://example.test/auth/v1/token?grant_type=password');
    expect(init?.body).toBe('{"email":"sam@example.com","password":"pw"}');
  });

  it.each([
    [400, { error_code: 'invalid_credentials' }, 'wrong'],
    [429, { error_code: 'over_request_rate_limit' }, 'too_many'],
    [400, { error_code: 'captcha_failed' }, 'robot'],
    [400, { error_code: 'refresh_token_not_found' }, 'ended'],
    [500, {}, 'unavailable'],
  ])('reads a %i as its reason', async (status, body, error) => {
    connect(() => Response.json(body, { status }));
    expect(await signInWithPassword('sam@example.com', 'pw', null)).toEqual({ ok: false, error });
  });

  it('keeps a session trusted when it is refreshed, and survives a lost connection', async () => {
    connect(() => Response.json({ access_token: 'a.b.c', refresh_token: 'n', expires_in: 60 }));
    expect(await refreshSession(session)).toMatchObject({ value: { trusted: true } });
    connect(() => Promise.reject(new Error('offline')));
    expect(await refreshSession(session)).toEqual({ ok: false, error: 'unavailable' });
  });
});

describe('the database', () => {
  it.each([
    ['team_none', 'none'],
    ['team_code', 'code'],
    ['team_owner_only', 'owner_only'],
    ['team_fresh_code', 'fresh_code'],
    ['something else', 'unavailable'],
  ])('refuses with %s', async (message, error) => {
    connect(() => Response.json({ code: '42501', message }, { status: 403 }));
    expect(await rpcWith(session, 'team_x', {}, doneSchema)).toEqual({ ok: false, error });
  });

  it('never logs what an answer held', async () => {
    connect(() => Response.json({ email: 'asha@example.com' }));
    expect(await rpcWith(session, 'team_x', {}, doneSchema)).toMatchObject({ ok: false });
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain('asha');
  });
});

describe('what people type', () => {
  it('reads a code with spaces, and only six digits', () => {
    expect(readCode('123 456')).toBe('123456');
    expect(readCode('12345')).toBeNull();
    expect(readCode('12345a')).toBeNull();
    expect(readCode(null)).toBeNull();
  });

  it('reads a list from any address', () => {
    expect(readList({ status: 'new', q: ' soup ', from: '50' }, ['new'])).toEqual({
      status: 'new',
      search: 'soup',
      from: 50,
    });
    expect(readList({ status: ['a', 'b'], q: undefined, from: '-1' }, ['new'])).toEqual({
      status: undefined,
      search: '',
      from: 0,
    });
  });

  it('knows an id', () => {
    expect(isId('11111111-1111-4111-8111-111111111111')).toBe(true);
    expect(isId('11111111-1111-4111-8111-111111111111 or 1=1')).toBe(false);
  });
});

describe('words', () => {
  const entry = (action: string, details = {}, target_name: string | null = null): LogEntry => ({
    seq: 1,
    at: '2026-12-22T00:00:00Z',
    who: 'Sam',
    action,
    target_id: null,
    target_name,
    details,
  });

  it('describes a change, also one it does not know', () => {
    expect(
      describeChange(entry('lead.status_changed', { from: 'new', to: 'not_now' }, 'Soup')),
    ).toBe('moved Soup from New to Not now');
    expect(describeChange(entry('lead.note_added'))).toBe(
      'wrote a note on a sign-up that was erased',
    );
    expect(describeChange(entry('plan.changed'))).toBe('plan.changed');
  });

  it('says how long somebody waited', () => {
    const now = Date.parse('2026-12-22T00:00:00Z');
    expect(waited('2026-12-21T23:30:00Z', now)).toBe('under an hour');
    expect(waited('2026-12-21T23:00:00Z', now)).toBe('1 hour');
    expect(waited('2026-12-19T00:00:00Z', now)).toBe('3 days');
  });

  it('writes a phone number and names a device', () => {
    expect(showPhone('+16135550142')).toBe('+1 613 555 0142');
    expect(showPhone('+441632960961')).toBe('+441632960961');
    expect(
      deviceName(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605 Version/19.0 Mobile/15E148 Safari/604.1',
      ),
    ).toBe('Safari on iPhone');
    expect(deviceName(null)).toBe('A browser on an unknown device');
  });
});

describe('the security policy', () => {
  it('runs only scripts with the number of the request, and lets nobody frame the panel', () => {
    const policy = securityPolicy({ nonce: 'abc', development: false, robotCheck: false });
    expect(policy).toContain("script-src 'self' 'nonce-abc' 'strict-dynamic';");
    expect(policy).not.toContain('unsafe-eval');
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).toContain("frame-src 'none'");
    expect(securityPolicy({ nonce: 'abc', development: false, robotCheck: true })).toContain(
      'frame-src https://challenges.cloudflare.com;',
    );
  });
});

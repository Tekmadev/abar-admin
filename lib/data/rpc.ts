import 'server-only';

import { redirect } from 'next/navigation';
import { z } from 'zod';

import { readSession } from '@/lib/auth/cookie';
import type { Session } from '@/lib/auth/session';
import { settings } from '@/lib/env';

/**
 * The panel's only way to data: the `team_*` functions of abar-web's database, called with the
 * token of the person signed in. Postgres checks who they are on every call.
 */

export type Refusal =
  /** Not on the team, or signed out. */
  | 'none'
  /** An authenticator's code is due. */
  | 'code'
  | 'owner_only'
  /** This action needs a code from the last ten minutes. */
  | 'fresh_code'
  | 'unavailable';

export type Answer<T> = { ok: true; value: T } | { ok: false; error: Refusal };

const REFUSALS: Record<string, Refusal> = {
  team_none: 'none',
  team_code: 'code',
  team_owner_only: 'owner_only',
  team_fresh_code: 'fresh_code',
};

export async function rpcWith<T>(
  session: Session,
  name: string,
  args: Record<string, unknown>,
  schema: z.ZodType<T>,
): Promise<Answer<T>> {
  const to = settings();
  if (to === null) return { ok: false, error: 'unavailable' };
  try {
    const response = await fetch(`${to.url}/rest/v1/rpc/${name}`, {
      method: 'POST',
      headers: {
        apikey: to.key,
        authorization: `Bearer ${session.accessToken}`,
        'content-type': 'application/json',
        accept: 'application/json',
      },
      body: JSON.stringify(args),
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(15_000),
    });
    const answer: unknown = await response.json();
    if (!response.ok) {
      const said = z.object({ message: z.string() }).safeParse(answer);
      const refusal = said.success ? REFUSALS[said.data.message] : undefined;
      if (refusal !== undefined) return { ok: false, error: refusal };
      // PostgREST turns away a token that has expired or is not signed by the project.
      if (response.status === 401) return { ok: false, error: 'none' };
      console.error(`${name} answered ${response.status}`);
      return { ok: false, error: 'unavailable' };
    }
    const parsed = schema.safeParse(answer);
    if (parsed.success) return { ok: true, value: parsed.data };
    // The paths only: an answer can hold personal details.
    console.error(
      `${name} answered in another shape`,
      parsed.error.issues.map((issue) => issue.path.join('.')),
    );
    return { ok: false, error: 'unavailable' };
  } catch {
    console.error(`${name} could not be reached`);
    return { ok: false, error: 'unavailable' };
  }
}

export async function rpc<T>(
  name: string,
  args: Record<string, unknown>,
  schema: z.ZodType<T>,
): Promise<Answer<T>> {
  const session = await readSession();
  if (session === null) return { ok: false, error: 'none' };
  return rpcWith(session, name, args, schema);
}

/** Sends whoever is not in to where they get in. Returns for the other refusals. */
export function sendToSignIn(error: Refusal): void {
  if (error === 'none') redirect('/sign-in');
  if (error === 'code') redirect('/code');
}

/** For a page: its data, or the error page (app/error.tsx) when it could not be read. */
export async function load<T>(
  name: string,
  args: Record<string, unknown>,
  schema: z.ZodType<T>,
): Promise<T> {
  const answer = await rpc(name, args, schema);
  if (answer.ok) return answer.value;
  sendToSignIn(answer.error);
  throw new Error(`${name}: ${answer.error}`);
}

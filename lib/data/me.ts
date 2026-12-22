import 'server-only';

import { cache } from 'react';

import { load } from './rpc';
import { meSchema } from './schemas';

/** Who is signed in, asked once for each page. */
export const getMe = cache(() => load('team_me', {}, meSchema));

/** What the person may do: the database checks both again on every change. */
export async function getRights(): Promise<{ owner: boolean; needsCode: boolean }> {
  const me = await getMe();
  if (me.state === 'none') return { owner: false, needsCode: true };
  return {
    owner: me.role === 'owner',
    // A minute to spare, for the time it takes to read the box and press.
    needsCode: me.fresh_until === null || Date.parse(me.fresh_until) < Date.now() + 60_000,
  };
}

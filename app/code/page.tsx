import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { EnterCode, SetUp } from '@/components/code-forms';
import { Door } from '@/components/door';
import { Button } from '@/components/ui';
import { signOut } from '@/lib/actions/sign-in';
import { readSession } from '@/lib/auth/cookie';
import { getAuthenticators } from '@/lib/auth/gotrue';
import { rpcWith } from '@/lib/data/rpc';
import { meSchema } from '@/lib/data/schemas';

export const metadata: Metadata = { title: 'Your code' };

export default async function CodePage() {
  const session = await readSession();
  if (session === null) redirect('/sign-in');
  const [me, found] = await Promise.all([
    rpcWith(session, 'team_me', {}, meSchema),
    getAuthenticators(session),
  ]);
  if (me.ok && me.value.state === 'in') redirect('/');
  const out = (!me.ok && me.error === 'none') || (me.ok && me.value.state === 'none');
  if (!out && (!me.ok || !found.ok)) throw new Error('The sign-in could not be read');

  const first = found.ok && !found.value.some((one) => one.verified);
  return (
    <Door
      title={out ? 'You were signed out' : first ? 'Set up your authenticator' : 'Type your code'}
    >
      {out ? (
        <p>This sign-in has ended. Sign in again to go on.</p>
      ) : first ? (
        <>
          <p>The panel asks for a code from your phone after your password. This is done once.</p>
          <SetUp first />
        </>
      ) : (
        <EnterCode />
      )}
      <form action={signOut}>
        <Button type="submit" look="quiet" size="small" className="-ml-4">
          {out ? 'Sign in again' : 'Use another account'}
        </Button>
      </form>
    </Door>
  );
}

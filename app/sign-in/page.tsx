import type { Metadata } from 'next';
import { headers } from 'next/headers';

import { Door } from '@/components/door';
import { SignInForm } from '@/components/sign-in-form';
import { settings, turnstileSiteKey } from '@/lib/env';

export const metadata: Metadata = { title: 'Sign in' };

export default async function SignInPage() {
  const nonce = (await headers()).get('x-nonce') ?? undefined;
  return (
    <Door title="Sign in to the admin panel">
      {settings() === null ? (
        <p>
          This copy of the panel is not connected to a database. The README says how to do that.
        </p>
      ) : (
        <SignInForm siteKey={turnstileSiteKey()} nonce={nonce} />
      )}
    </Door>
  );
}

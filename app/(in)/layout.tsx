import { LogOut } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';

import { Nav } from '@/components/nav';
import { Button } from '@/components/ui';
import { signOut } from '@/lib/actions/sign-in';
import { getMe } from '@/lib/data/me';

export default async function InLayout({ children }: { children: ReactNode }) {
  const me = await getMe();
  if (me.state === 'none') redirect('/sign-in');
  if (me.state === 'code') redirect('/code');
  return (
    <div className="mx-auto max-w-6xl lg:grid lg:min-h-dvh lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-10 lg:px-8">
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-20 focus:rounded-pill focus:bg-ink focus:px-4 focus:py-3 focus:text-surface"
      >
        Skip to the page
      </a>
      <header className="flex items-center justify-between gap-4 px-screen pt-4 lg:sticky lg:top-0 lg:h-dvh lg:flex-col lg:items-stretch lg:justify-start lg:gap-8 lg:px-0 lg:py-8">
        <Link
          href="/"
          prefetch={false}
          className="flex min-h-touch items-center rounded-input focus-visible:focus-ring"
        >
          <Image
            src="/abar-logo-horizontal-color.svg"
            alt="Abar admin, home"
            width={96}
            height={32}
            unoptimized
            preload
            className="h-8 w-auto"
          />
        </Link>
        <div className="contents lg:block lg:grow">
          <Nav />
        </div>
        <form action={signOut} className="flex items-center gap-1 lg:justify-between">
          <span className="max-w-32 truncate text-small text-muted">{me.name}</span>
          <Button type="submit" look="quiet" size="small" aria-label="Sign out" className="px-3">
            <LogOut aria-hidden className="size-5" />
          </Button>
        </form>
      </header>
      <main
        id="content"
        className="grid min-w-0 content-start gap-8 px-screen pt-4 pb-28 lg:px-0 lg:py-8"
      >
        {children}
      </main>
    </div>
  );
}

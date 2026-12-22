'use client';

import { House, Inbox, Store, UsersRound } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { cn } from '@/lib/cn';

const PLACES = [
  { href: '/', label: 'Home', Icon: House },
  { href: '/sign-ups', label: 'Sign-ups', Icon: Inbox },
  { href: '/restaurants', label: 'Restaurants', Icon: Store },
  { href: '/team', label: 'Team', Icon: UsersRound },
] as const;

/** Along the bottom on a phone, down the side on a computer. */
export function Nav() {
  const path = usePathname();
  return (
    <nav
      aria-label="Pages"
      className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:static lg:border-0 lg:bg-transparent lg:pb-0"
    >
      <ul className="grid grid-cols-4 lg:grid-cols-1 lg:gap-1">
        {PLACES.map(({ href, label, Icon }) => {
          const here = href === '/' ? path === '/' : path.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={href}
                prefetch={false}
                aria-current={here ? 'page' : undefined}
                className={cn(
                  'flex min-h-touch flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-caption font-semibold text-muted',
                  'focus-visible:focus-ring lg:flex-row lg:justify-start lg:gap-3 lg:rounded-input lg:px-3 lg:text-small lg:hover:bg-sunken',
                  here && 'text-brand lg:bg-primary-soft lg:text-ink',
                )}
              >
                <Icon aria-hidden className="size-5 shrink-0" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

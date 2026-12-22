import type { Metadata } from 'next';
import Link from 'next/link';

import { Changes } from '@/components/lists';
import { button, PageTitle } from '@/components/ui';
import { load } from '@/lib/data/rpc';
import { logSchema } from '@/lib/data/schemas';

export const metadata: Metadata = { title: 'Change log' };

export default async function ChangesPage({ searchParams }: PageProps<'/team/changes'>) {
  const { before } = await searchParams;
  const from = typeof before === 'string' && /^\d{1,15}$/.test(before) ? Number(before) : null;
  const log = await load('team_changes', { p_before: from }, logSchema);
  const last = log.at(-1);
  return (
    <>
      <div className="grid gap-2">
        <Link
          href="/team"
          prefetch={false}
          className="inline-flex min-h-touch items-center justify-self-start text-small underline underline-offset-4"
        >
          Team
        </Link>
        <PageTitle title="Change log" />
        <p className="text-small text-muted">
          Every sign-in, every change, and every look at contact details. Nobody can edit it.
        </p>
      </div>
      <Changes log={log} none={from === null ? 'Nothing yet.' : 'That was the first one.'} />
      <div className="flex gap-2">
        {from === null ? null : (
          <Link href="/team/changes" className={button({ look: 'secondary', size: 'small' })}>
            Newest
          </Link>
        )}
        {log.length === 50 && last !== undefined ? (
          <Link
            href={`/team/changes?before=${last.seq}`}
            className={button({ look: 'secondary', size: 'small' })}
          >
            Older
          </Link>
        ) : null}
      </div>
    </>
  );
}

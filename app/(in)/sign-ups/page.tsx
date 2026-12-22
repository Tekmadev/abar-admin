import type { Metadata } from 'next';

import { Filters, LeadRows, Pages, readList, SearchBox } from '@/components/lists';
import { Empty, PageTitle } from '@/components/ui';
import { searchLeads } from '@/lib/actions/sign-ups';
import { load } from '@/lib/data/rpc';
import { LEAD_STATUSES, leadsSchema } from '@/lib/data/schemas';
import { LEAD_WORDS } from '@/lib/words';

export const metadata: Metadata = { title: 'Sign-ups' };

const SHOWN = [...LEAD_STATUSES, 'starred'] as const;

export default async function SignUpsPage({ searchParams }: PageProps<'/sign-ups'>) {
  const query = await searchParams;
  const { status, search, from } = readList(query, SHOWN);
  const { counts, leads } = await load(
    'team_leads',
    { p_status: status ?? null, p_search: search, p_offset: from },
    leadsSchema,
  );
  return (
    <>
      <PageTitle title="Sign-ups" />
      <div className="grid gap-4">
        <SearchBox
          status={status}
          search={search}
          hint="Restaurant, city or whole email"
          action={searchLeads}
        />
        {query.email === 'none' ? <p role="status">No sign-up has that email.</p> : null}
        <Filters
          base="/sign-ups"
          current={status}
          search={search}
          choices={[
            { label: 'All', count: counts.all },
            ...LEAD_STATUSES.map((one) => ({
              status: one,
              label: LEAD_WORDS[one],
              count: counts[one],
            })),
            { status: 'starred', label: 'Starred', count: counts.starred },
          ]}
        />
        {leads.length === 0 ? (
          <Empty>
            {search !== ''
              ? `Nothing matches "${search}".`
              : status === undefined
                ? 'Nobody has signed up on the website yet.'
                : 'No sign-ups here.'}
          </Empty>
        ) : (
          <LeadRows leads={leads} />
        )}
        <Pages
          base="/sign-ups"
          status={status}
          search={search}
          from={from}
          total={counts[status ?? 'all']}
        />
      </div>
    </>
  );
}

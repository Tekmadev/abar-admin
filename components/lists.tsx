import { Search, Star } from 'lucide-react';
import Link from 'next/link';

import { cn } from '@/lib/cn';
import type { Lead, LeadStatus, LogEntry, RestaurantStatus } from '@/lib/data/schemas';
import { describeChange, LEAD_WORDS, RESTAURANT_WORDS, showDay, showTime } from '@/lib/words';

import { button, Empty, Sheet, Tag, type Tone } from './ui';

const LEAD_TONES: Record<LeadStatus, Tone> = {
  new: 'wait',
  contacted: 'plain',
  joined: 'good',
  not_now: 'plain',
};
const RESTAURANT_TONES: Record<RestaurantStatus, Tone> = {
  live: 'good',
  paused: 'wait',
  draft: 'plain',
  deleted: 'bad',
};

export function LeadTag({ lead }: { lead: Pick<Lead, 'status' | 'withdrawn_at'> }) {
  if (lead.withdrawn_at !== null) return <Tag tone="bad">Do not contact</Tag>;
  return <Tag tone={LEAD_TONES[lead.status]}>{LEAD_WORDS[lead.status]}</Tag>;
}

export function RestaurantTag({ status }: { status: RestaurantStatus }) {
  return <Tag tone={RESTAURANT_TONES[status]}>{RESTAURANT_WORDS[status]}</Tag>;
}

export function Row({
  href,
  name,
  about,
  children,
}: {
  href: string;
  name: string;
  about: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      prefetch={false}
      className="flex min-h-touch items-center justify-between gap-4 px-4 py-3 first:rounded-t-card last:rounded-b-card hover:bg-sunken focus-visible:focus-ring"
    >
      <span className="grid min-w-0">
        <span className="font-semibold wrap-break-word">{name}</span>
        <span className="text-small wrap-break-word text-muted">{about}</span>
      </span>
      <span className="flex shrink-0 items-center gap-2">{children}</span>
    </Link>
  );
}

export function LeadRows({ leads, about }: { leads: Lead[]; about?: (lead: Lead) => string }) {
  return (
    <Sheet>
      {leads.map((lead) => (
        <Row
          key={lead.id}
          href={`/sign-ups/${lead.id}`}
          name={lead.restaurant_name}
          about={
            about?.(lead) ??
            [lead.city, showDay(lead.created_at)].filter((part) => part !== null).join(' · ')
          }
        >
          {lead.starred ? (
            <Star role="img" aria-label="Starred" className="size-4 fill-reward text-ink" />
          ) : null}
          <LeadTag lead={lead} />
        </Row>
      ))}
    </Sheet>
  );
}

export function Changes({
  log,
  none,
  stacked = false,
}: {
  log: LogEntry[];
  none: string;
  /** The time under the words, where the column is narrow. */
  stacked?: boolean;
}) {
  if (log.length === 0) return <Empty>{none}</Empty>;
  return (
    <Sheet>
      {log.map((entry) => (
        <p
          key={entry.seq}
          className={cn(
            'grid gap-x-6 px-4 py-3 text-small',
            !stacked && 'sm:flex sm:justify-between',
          )}
        >
          <span className="min-w-0 wrap-break-word">
            <span className="font-semibold">{entry.who}</span> {describeChange(entry)}
          </span>
          <time dateTime={entry.at} className="shrink-0 text-muted tabular-nums">
            {showTime(entry.at)}
          </time>
        </p>
      ))}
    </Sheet>
  );
}

export function SearchBox({
  status,
  search,
  hint,
  action,
}: {
  status?: string;
  search: string;
  hint: string;
  /** Without one the search goes straight into the address. */
  action?: (form: FormData) => Promise<void>;
}) {
  return (
    <form role="search" action={action} className="flex gap-2">
      {status === undefined ? null : <input type="hidden" name="status" value={status} />}
      <input
        type="search"
        name="q"
        aria-label={hint}
        placeholder={hint}
        defaultValue={search}
        className="h-input w-full min-w-0 rounded-input bg-surface px-4 text-body ring-control placeholder:text-muted focus-visible:focus-ring sm:max-w-96"
      />
      <button type="submit" className={cn(button({ look: 'secondary' }), 'h-input px-4')}>
        <Search aria-hidden className="size-5" />
        <span className="sr-only">Search</span>
      </button>
    </form>
  );
}

export function listHref(
  base: string,
  { status, search, from }: { status?: string; search: string; from?: number },
): string {
  const query = new URLSearchParams();
  if (status !== undefined) query.set('status', status);
  if (search !== '') query.set('q', search);
  if (from !== undefined && from > 0) query.set('from', String(from));
  const text = query.toString();
  return text === '' ? base : `${base}?${text}`;
}

export function Filters({
  base,
  current,
  search,
  choices,
}: {
  base: string;
  current?: string;
  search: string;
  choices: { status?: string; label: string; count: number }[];
}) {
  return (
    <nav aria-label="Show" className="flex flex-wrap gap-2">
      {choices.map(({ status, label, count }) => (
        <Link
          key={label}
          href={listHref(base, { status, search })}
          prefetch={false}
          aria-current={status === current ? 'true' : undefined}
          className={cn(
            'inline-flex min-h-touch items-center gap-2 rounded-pill bg-surface px-4 text-small font-semibold ring-line-strong hover:bg-sunken focus-visible:focus-ring',
            status === current && 'bg-ink text-surface ring-ink hover:bg-ink',
          )}
        >
          {label}
          <span
            className={cn(
              'font-normal text-muted tabular-nums',
              status === current && 'text-surface',
            )}
          >
            {count}
          </span>
        </Link>
      ))}
    </nav>
  );
}

const PAGE = 50;

export function Pages({
  base,
  status,
  search,
  from,
  total,
}: {
  base: string;
  status?: string;
  search: string;
  from: number;
  total: number;
}) {
  if (total <= PAGE && from === 0) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-small text-muted">
      <span className="tabular-nums">
        {from + 1} to {Math.min(from + PAGE, total)} of {total}
      </span>
      <span className="flex gap-2">
        {from > 0 ? (
          <Link
            href={listHref(base, { status, search, from: from - PAGE })}
            className={button({ look: 'secondary', size: 'small' })}
          >
            Newer
          </Link>
        ) : null}
        {from + PAGE < total ? (
          <Link
            href={listHref(base, { status, search, from: from + PAGE })}
            className={button({ look: 'secondary', size: 'small' })}
          >
            Older
          </Link>
        ) : null}
      </span>
    </div>
  );
}

/** What a list's address asks for, whatever was typed into it. */
export function readList<S extends string>(
  query: Record<string, string | string[] | undefined>,
  statuses: readonly S[],
): { status?: S; search: string; from: number } {
  const one = (value: string | string[] | undefined) => (typeof value === 'string' ? value : '');
  const from = Number(one(query.from));
  return {
    status: statuses.find((status) => status === query.status),
    search: one(query.q).trim().slice(0, 120),
    from: Number.isInteger(from) && from > 0 && from < 1_000_000 ? from : 0,
  };
}

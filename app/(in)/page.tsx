import Link from 'next/link';

import { Changes, LeadRows } from '@/components/lists';
import { Empty, PageTitle, Section, Sheet } from '@/components/ui';
import { load } from '@/lib/data/rpc';
import { homeSchema } from '@/lib/data/schemas';
import { showNumber, waited } from '@/lib/words';

function Week({ name, week, before }: { name: string; week: number; before: number }) {
  return (
    <tr>
      <th scope="row" className="py-3 pr-2 pl-4 text-left font-normal">
        {name}
      </th>
      <td className="px-2 py-3 text-right font-semibold">{showNumber(week)}</td>
      <td className="py-3 pr-4 pl-2 text-right text-muted">{showNumber(before)}</td>
    </tr>
  );
}

const more =
  'inline-flex min-h-touch items-center text-small font-semibold underline underline-offset-4';

export default async function HomePage() {
  const home = await load('team_home', {}, homeSchema);
  const now = new Date().getTime();
  return (
    <>
      <PageTitle title="Home" />
      <Section
        title={
          home.leads.new === 0
            ? 'Nobody is waiting for an answer'
            : home.leads.new === 1
              ? '1 sign-up waits for an answer'
              : `${home.leads.new} sign-ups wait for an answer`
        }
        aside={
          <Link href="/sign-ups" prefetch={false} className={more}>
            All {home.leads.all} sign-ups
          </Link>
        }
      >
        {home.waiting.length === 0 ? (
          <Empty>New sign-ups from the website show here, the longest wait first.</Empty>
        ) : (
          <LeadRows
            leads={home.waiting}
            about={(lead) =>
              [lead.city, `waiting ${waited(lead.created_at, now)}`]
                .filter((part) => part !== null)
                .join(' · ')
            }
          />
        )}
      </Section>
      <div className="grid gap-8 md:grid-cols-2">
        <Section title="Last 7 days">
          <Sheet>
            <table className="w-full text-small tabular-nums">
              <thead className="text-muted">
                <tr>
                  <th scope="col" className="py-3 pl-4 text-left font-normal">
                    New
                  </th>
                  <th scope="col" className="px-2 py-3 text-right font-normal">
                    This week
                  </th>
                  <th scope="col" className="py-3 pr-4 text-right font-normal">
                    Week before
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line border-t border-line">
                <Week name="Sign-ups" week={home.leads.week} before={home.leads.week_before} />
                <Week name="Guests" week={home.guests.week} before={home.guests.week_before} />
                <Week name="Orders" week={home.orders.week} before={home.orders.week_before} />
              </tbody>
            </table>
          </Sheet>
        </Section>
        <Section title="Now">
          <Sheet>
            <table className="w-full text-small tabular-nums">
              <tbody className="divide-y divide-line">
                {(
                  [
                    ['Restaurants open', home.restaurants.live],
                    ['Closed for a while', home.restaurants.paused],
                    ['Setting up', home.restaurants.draft],
                    ['Guests with an account', home.guests.all],
                  ] as const
                ).map(([name, count]) => (
                  <tr key={name}>
                    <th scope="row" className="py-3 pr-2 pl-4 text-left font-normal">
                      {name}
                    </th>
                    <td className="py-3 pr-4 pl-2 text-right font-semibold">{showNumber(count)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Sheet>
        </Section>
      </div>
      <Section
        title="Latest changes"
        aside={
          <Link href="/team/changes" prefetch={false} className={more}>
            The whole log
          </Link>
        }
      >
        <Changes log={home.log} none="What the team does in the panel shows here." />
      </Section>
    </>
  );
}

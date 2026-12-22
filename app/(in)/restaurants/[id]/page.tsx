import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { Confirm } from '@/components/confirm';
import { RestaurantPeople } from '@/components/contact';
import { Changes, RestaurantTag } from '@/components/lists';
import { Empty, Facts, Field, PageTitle, Section } from '@/components/ui';
import { restoreRestaurant, setPaused, setPointsRate } from '@/lib/actions/restaurants';
import { getRights } from '@/lib/data/me';
import { load } from '@/lib/data/rpc';
import { type RestaurantPage, restaurantPageSchema } from '@/lib/data/schemas';
import { isId } from '@/lib/ids';
import { showDay, showMoney, showNumber, showTime } from '@/lib/words';

export const metadata: Metadata = { title: 'Restaurant' };

const ORDERING: Record<string, string> = {
  abar_screen: 'On the Orders screen',
  abar_screen_printer: 'Orders screen and printer',
  loyalty_only: 'Loyalty only',
};

function pointsWords(cents: number): string {
  if (cents === 0) return 'Gives no points';
  return cents === 1
    ? '1 point for each cent spent'
    : `1 point for every ${showNumber(cents)} cents spent`;
}

function Actions({ one, needsCode }: { one: RestaurantPage; needsCode: boolean }) {
  if (one.status === 'deleted') {
    return (
      <Confirm
        open="Bring it back"
        title={`Bring back ${one.name}?`}
        confirm="Bring it back"
        needsCode={needsCode}
        action={restoreRestaurant.bind(null, one.id)}
      >
        <p>Its owner can run it again. It stays closed to guests until they open it.</p>
      </Confirm>
    );
  }
  return (
    <div className="flex flex-wrap gap-2">
      {one.status === 'live' ? (
        <Confirm
          open="Close for a while"
          title={`Close ${one.name}?`}
          confirm="Close it"
          look="secondary"
          danger
          needsCode={needsCode}
          action={setPaused.bind(null, one.id, true)}
        >
          <p>Guests can no longer order or collect points there.</p>
          <p>Its owner can open it again from their own settings.</p>
        </Confirm>
      ) : null}
      {one.status === 'paused' ? (
        <Confirm
          open="Open again"
          title={`Open ${one.name}?`}
          confirm="Open it"
          needsCode={needsCode}
          action={setPaused.bind(null, one.id, false)}
        >
          <p>Guests can order and collect points there right away.</p>
        </Confirm>
      ) : null}
      <Confirm
        key={one.cents_per_point}
        open="Change how points are earned"
        title={`Points at ${one.name}`}
        confirm="Save"
        needsCode={needsCode}
        action={setPointsRate.bind(null, one.id)}
      >
        <Field
          id="cents"
          name="cents"
          label="Cents a guest spends for 1 point"
          hint="0 gives no points. Points guests already have stay."
          inputMode="numeric"
          defaultValue={one.cents_per_point}
          required
          className="max-w-56"
        />
      </Confirm>
    </div>
  );
}

export default async function RestaurantPageView({ params }: PageProps<'/restaurants/[id]'>) {
  const { id } = await params;
  if (!isId(id)) notFound();
  const [one, rights] = await Promise.all([
    load('team_restaurant', { p_restaurant_id: id }, restaurantPageSchema),
    getRights(),
  ]);
  if (one === null) notFound();
  return (
    <>
      <div className="grid gap-2">
        <Link
          href="/restaurants"
          prefetch={false}
          className="inline-flex min-h-touch items-center justify-self-start text-small underline underline-offset-4"
        >
          All restaurants
        </Link>
        <PageTitle title={one.name} tag={<RestaurantTag status={one.status} />} />
      </div>
      {rights.owner ? <Actions one={one} needsCode={rights.needsCode} /> : null}
      <div className="grid gap-8 lg:grid-cols-2">
        <div className="grid content-start gap-8">
          <Section title="Last 30 days">
            <Facts
              facts={[
                ['Orders', showNumber(one.month.orders)],
                ['Ordered for', showMoney(one.month.order_cents, one.currency)],
                ['Visits', showNumber(one.month.visits)],
                ['Guests so far', showNumber(one.guests)],
              ]}
            />
          </Section>
          <Section title="Who runs it">
            {rights.owner ? (
              <RestaurantPeople id={id} />
            ) : (
              <Empty>Only an owner can open contact details.</Empty>
            )}
          </Section>
          <Section title="Orders screens">
            {one.screens.length === 0 ? (
              <Empty>No tablet is set up yet.</Empty>
            ) : (
              <Facts
                facts={one.screens.map(
                  (screen, index) =>
                    [
                      screen.label ?? `Screen ${index + 1}`,
                      screen.last_seen_at === null
                        ? 'Never seen'
                        : `Last seen ${showTime(screen.last_seen_at)}`,
                    ] as const,
                )}
              />
            )}
          </Section>
        </div>
        <div className="grid content-start gap-8">
          <Section title="About it">
            <Facts
              facts={[
                ['Address on Abar', `abar.food/r/${one.slug}`],
                [
                  'Place',
                  [one.city, one.region].filter((part) => part !== null).join(', ') || 'Not given',
                ],
                ['Kitchen', one.cuisine ?? 'Not given'],
                ['Started setting up', showDay(one.created_at)],
                ['Opened', one.opened_at === null ? 'Not yet' : showDay(one.opened_at)],
                ...(one.deleted_at === null
                  ? []
                  : [['Deleted', showTime(one.deleted_at)] as const]),
                ['Orders arrive', ORDERING[one.ordering_mode] ?? one.ordering_mode],
                ['Points', pointsWords(one.cents_per_point)],
                ['Dishes', showNumber(one.dishes)],
                ['Tables', showNumber(one.tables)],
                ['Owners and managers', showNumber(one.members)],
                ['Staff', showNumber(one.staff)],
                ['Time zone', one.timezone],
              ]}
            />
          </Section>
          <Section title="Changes by the team">
            <Changes log={one.log} none="Nothing yet." />
          </Section>
        </div>
      </div>
    </>
  );
}

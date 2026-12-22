import type { Metadata } from 'next';

import { Filters, Pages, readList, RestaurantTag, Row, SearchBox } from '@/components/lists';
import { Empty, PageTitle, Sheet } from '@/components/ui';
import { load } from '@/lib/data/rpc';
import { RESTAURANT_STATUSES, restaurantsSchema } from '@/lib/data/schemas';
import { RESTAURANT_WORDS, showNumber } from '@/lib/words';

export const metadata: Metadata = { title: 'Restaurants' };

export default async function RestaurantsPage({ searchParams }: PageProps<'/restaurants'>) {
  const { status, search, from } = readList(await searchParams, RESTAURANT_STATUSES);
  const { counts, restaurants } = await load(
    'team_restaurants',
    { p_status: status ?? null, p_search: search, p_offset: from },
    restaurantsSchema,
  );
  return (
    <>
      <PageTitle title="Restaurants" />
      <div className="grid gap-4">
        <SearchBox status={status} search={search} hint="Name, address or city" />
        <Filters
          base="/restaurants"
          current={status}
          search={search}
          choices={[
            { label: 'All', count: counts.all },
            ...RESTAURANT_STATUSES.map((one) => ({
              status: one,
              label: RESTAURANT_WORDS[one],
              count: counts[one],
            })),
          ]}
        />
        {restaurants.length === 0 ? (
          <Empty>
            {search !== ''
              ? `Nothing matches "${search}".`
              : status === undefined
                ? 'No restaurant has started setting up yet.'
                : 'No restaurants here.'}
          </Empty>
        ) : (
          <Sheet>
            {restaurants.map((one) => (
              <Row
                key={one.id}
                href={`/restaurants/${one.id}`}
                name={one.name}
                about={[
                  one.city,
                  one.orders_week === 1
                    ? '1 order this week'
                    : `${showNumber(one.orders_week)} orders this week`,
                ]
                  .filter((part) => part !== null)
                  .join(' · ')}
              >
                <RestaurantTag status={one.status} />
              </Row>
            ))}
          </Sheet>
        )}
        <Pages
          base="/restaurants"
          status={status}
          search={search}
          from={from}
          total={counts[status ?? 'all']}
        />
      </div>
    </>
  );
}

'use client';

import { useActionState } from 'react';

import { openPeople } from '@/lib/actions/restaurants';
import { openLeadContact } from '@/lib/actions/sign-ups';
import { showPhone } from '@/lib/words';

import { Button, Empty, Facts, Problem } from './ui';

const link = 'inline-flex min-h-touch items-center underline underline-offset-4 break-all';

function Email({ value }: { value: string | null }) {
  if (value === null) return 'None';
  return (
    <a className={link} href={`mailto:${value}`}>
      {value}
    </a>
  );
}

function Phone({ value }: { value: string | null }) {
  if (value === null) return 'None';
  return (
    <a className={link} href={`tel:${value}`}>
      {showPhone(value)}
    </a>
  );
}

function Closed({ error, opening }: { error?: string; opening: boolean }) {
  return (
    <>
      {error === undefined ? null : <Problem>{error}</Problem>}
      <p className="text-small text-muted">Opening them is written in the change log.</p>
      <Button
        type="submit"
        look="secondary"
        size="small"
        disabled={opening}
        className="justify-self-start"
      >
        {opening ? 'One moment…' : 'Show contact details'}
      </Button>
    </>
  );
}

/** Personal details stay out of the page until somebody asks for them. */
export function LeadContact({ id }: { id: string }) {
  const [state, open, opening] = useActionState(openLeadContact.bind(null, id), {});
  if (state.contact === undefined) {
    return (
      <form action={open} className="grid gap-3">
        <Closed error={state.error} opening={opening} />
      </form>
    );
  }
  const { contact_name, email, phone } = state.contact;
  return (
    <Facts
      facts={[
        ['Name', contact_name],
        ['Email', <Email key="email" value={email} />],
        ['Phone', <Phone key="phone" value={phone} />],
      ]}
    />
  );
}

const ROLES: Record<string, string> = { owner: 'Owner', manager: 'Manager' };

export function RestaurantPeople({ id }: { id: string }) {
  const [state, open, opening] = useActionState(openPeople.bind(null, id), {});
  if (state.people === undefined) {
    return (
      <form action={open} className="grid gap-3">
        <Closed error={state.error} opening={opening} />
      </form>
    );
  }
  if (state.people.length === 0) return <Empty>Nobody runs this restaurant now.</Empty>;
  return (
    <div className="grid gap-3">
      {state.people.map((person, index) => (
        <Facts
          key={index}
          facts={[
            ['Role', ROLES[person.role] ?? person.role],
            ['Email', <Email key="email" value={person.email} />],
            ['Phone', <Phone key="phone" value={person.phone} />],
          ]}
        />
      ))}
    </div>
  );
}

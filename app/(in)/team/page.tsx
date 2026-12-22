import type { Metadata } from 'next';
import Link from 'next/link';

import { AddAuthenticator } from '@/components/add-authenticator';
import { Confirm } from '@/components/confirm';
import { Empty, Field, PageTitle, Section, Sheet, Tag } from '@/components/ui';
import { addMember, dropAuthenticator, endDevice, removeMember } from '@/lib/actions/team';
import { readSession } from '@/lib/auth/cookie';
import { getAuthenticators } from '@/lib/auth/gotrue';
import { getRights } from '@/lib/data/me';
import { load } from '@/lib/data/rpc';
import { membersSchema } from '@/lib/data/schemas';
import { showDay, showTime } from '@/lib/words';

export const metadata: Metadata = { title: 'Team' };

export default async function TeamPage() {
  const session = await readSession();
  const [members, rights, found] = await Promise.all([
    load('team_members', {}, membersSchema),
    getRights(),
    session === null ? null : getAuthenticators(session),
  ]);
  const mine = found?.ok === true ? found.value.filter((one) => one.verified) : null;
  return (
    <>
      <PageTitle title="Team">
        <Link
          href="/team/changes"
          prefetch={false}
          className="inline-flex min-h-touch items-center text-small font-semibold underline underline-offset-4"
        >
          Change log
        </Link>
      </PageTitle>
      <Section title="People and their devices">
        <div className="grid gap-4">
          {members.map((member) => (
            <Sheet key={member.user_id}>
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                <div className="min-w-0">
                  <h3 className="text-h3 wrap-break-word">
                    {member.name}
                    {member.you ? ' (you)' : ''}
                  </h3>
                  <p className="text-small text-muted">
                    {member.role === 'owner' ? 'Owner' : 'Can look only'}, since{' '}
                    {showDay(member.added_at)},{' '}
                    {member.authenticators === 0
                      ? 'no authenticator yet'
                      : member.authenticators === 1
                        ? '1 authenticator'
                        : `${member.authenticators} authenticators`}
                  </p>
                </div>
                {rights.owner && !member.you ? (
                  <Confirm
                    open="Remove"
                    title={`Remove ${member.name} from the team?`}
                    confirm="Remove"
                    danger
                    needsCode={rights.needsCode}
                    action={removeMember.bind(null, member.user_id)}
                  >
                    <p>They lose the panel at once, on every device.</p>
                  </Confirm>
                ) : null}
              </div>
              {member.devices.map((device) => (
                <div
                  key={device.session_id}
                  className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-small"
                >
                  <div className="grid min-w-0 gap-1">
                    <span className="flex flex-wrap items-center gap-2">
                      {device.device}
                      {device.this_device ? <Tag>This device</Tag> : null}
                      {device.trusted ? <Tag tone="good">Trusted</Tag> : null}
                    </span>
                    <span className="text-muted">Signed in {showTime(device.signed_in_at)}</span>
                  </div>
                  {device.this_device || !(member.you || rights.owner) ? null : (
                    <Confirm
                      open="Sign out"
                      title={`Sign out ${device.device}?`}
                      confirm="Sign it out"
                      action={endDevice.bind(null, device.session_id)}
                    >
                      <p>It needs the password and a new code to get back in.</p>
                    </Confirm>
                  )}
                </div>
              ))}
            </Sheet>
          ))}
        </div>
        {rights.owner ? (
          <div>
            <Confirm
              open="Add a person"
              title="Add a person"
              confirm="Add them"
              needsCode={rights.needsCode}
              action={addMember}
            >
              <p>First make an account for them in Supabase, only for the panel.</p>
              <Field id="member-email" name="email" type="email" label="Their email" required />
              <Field id="member-name" name="name" label="Their name" maxLength={60} required />
              <fieldset className="grid">
                <legend className="text-small font-semibold">What they can do</legend>
                <label className="flex min-h-touch items-center gap-3">
                  <input
                    type="radio"
                    name="role"
                    value="viewer"
                    defaultChecked
                    className="size-5 accent-primary"
                  />
                  Look only
                </label>
                <label className="flex min-h-touch items-center gap-3">
                  <input type="radio" name="role" value="owner" className="size-5 accent-primary" />
                  Everything, as an owner
                </label>
              </fieldset>
            </Confirm>
          </div>
        ) : null}
      </Section>
      <Section title="Your authenticators">
        {mine === null ? (
          <Empty>Your authenticators could not be read. Reload the page to try again.</Empty>
        ) : (
          <>
            {mine.length === 1 ? (
              <p className="max-w-prose rounded-card bg-reward-soft px-4 py-3 text-small">
                You have one authenticator. Add a second on another device: if you lose the only
                one, you can get back in only through Supabase.
              </p>
            ) : null}
            <Sheet>
              {mine.map((one) => (
                <div
                  key={one.id}
                  className="flex min-h-touch flex-wrap items-center justify-between gap-2 px-4 py-3 text-small"
                >
                  <span className="min-w-0 wrap-break-word">
                    <span className="font-semibold">{one.name || 'No name'}</span>
                    <span className="text-muted">, added {showDay(one.addedAt)}</span>
                  </span>
                  {mine.length > 1 ? (
                    <Confirm
                      open="Remove"
                      title={`Remove ${one.name || 'this authenticator'}?`}
                      confirm="Remove"
                      danger
                      needsCode
                      action={dropAuthenticator.bind(null, one.id)}
                    >
                      <p>Its codes stop working. Type a code from one you keep.</p>
                    </Confirm>
                  ) : null}
                </div>
              ))}
            </Sheet>
            <AddAuthenticator />
          </>
        )}
      </Section>
    </>
  );
}

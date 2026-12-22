import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { Confirm } from '@/components/confirm';
import { LeadContact } from '@/components/contact';
import { LeadStanding, NewNote } from '@/components/lead-work';
import { Changes, LeadTag } from '@/components/lists';
import { Empty, Facts, PageTitle, Section, Sheet } from '@/components/ui';
import { deleteNote, eraseLead, withdrawLead } from '@/lib/actions/sign-ups';
import { getRights } from '@/lib/data/me';
import { load } from '@/lib/data/rpc';
import { leadPageSchema } from '@/lib/data/schemas';
import { isId } from '@/lib/ids';
import { capital, LEAD_WORDS, showLanguage, showTime } from '@/lib/words';

export const metadata: Metadata = { title: 'Sign-up' };

export default async function SignUpPage({ params }: PageProps<'/sign-ups/[id]'>) {
  const { id } = await params;
  if (!isId(id)) notFound();
  const [lead, rights] = await Promise.all([
    load('team_lead', { p_lead_id: id }, leadPageSchema),
    getRights(),
  ]);
  if (lead === null) notFound();
  const withdrawn = lead.withdrawn_at !== null;
  return (
    <>
      <div className="grid gap-2">
        <Link
          href="/sign-ups"
          prefetch={false}
          className="inline-flex min-h-touch items-center justify-self-start text-small underline underline-offset-4"
        >
          All sign-ups
        </Link>
        <PageTitle title={lead.restaurant_name} tag={<LeadTag lead={lead} />} />
      </div>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="grid content-start gap-8">
          <Section title="Where it stands">
            {rights.owner ? (
              <LeadStanding id={id} status={lead.status} starred={lead.starred} />
            ) : (
              <p>{LEAD_WORDS[lead.status]}</p>
            )}
          </Section>
          <Section title="Contact details">
            {withdrawn ? (
              <p className="text-small">
                They asked not to be contacted, {showTime(lead.withdrawn_at ?? '')}.
              </p>
            ) : null}
            {rights.owner ? <LeadContact id={id} /> : <Empty>Only an owner can open them.</Empty>}
          </Section>
          <Section title="Notes">
            {lead.notes.length === 0 ? null : (
              <Sheet>
                {lead.notes.map((note) => (
                  <div key={note.id} className="grid gap-1 px-4 py-3">
                    <p className="wrap-break-word whitespace-pre-wrap">{note.body}</p>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-small text-muted">
                      {note.who}, {showTime(note.at)}
                      {rights.owner ? (
                        <Confirm
                          open="Delete"
                          title="Delete this note?"
                          confirm="Delete note"
                          danger
                          action={deleteNote.bind(null, note.id)}
                        >
                          <p>It cannot be brought back.</p>
                        </Confirm>
                      ) : null}
                    </div>
                  </div>
                ))}
              </Sheet>
            )}
            {rights.owner ? <NewNote id={id} /> : null}
            {!rights.owner && lead.notes.length === 0 ? <Empty>No notes yet.</Empty> : null}
          </Section>
        </div>
        <div className="grid content-start gap-8">
          <Section title="About it">
            <Facts
              facts={[
                ['Signed up', showTime(lead.created_at)],
                ['City', lead.city ?? 'Not given'],
                ['Phone number', lead.has_phone ? 'Given' : 'Not given'],
                ['News by email', lead.news_opt_in ? 'Yes' : 'No'],
                ['Came from', capital(lead.came_from ?? 'unknown')],
                ['Campaign', lead.campaign ?? 'None'],
                ['Device', capital(lead.device_class ?? 'unknown')],
                ['Language', showLanguage(lead.locale)],
                ['Terms they accepted', lead.terms_version],
                ['Privacy notice', lead.privacy_version],
              ]}
            />
          </Section>
          <Section title="Changes">
            <Changes stacked log={lead.log} none="Nothing yet." />
          </Section>
        </div>
      </div>
      {rights.owner ? (
        <Section title="If they ask us to stop">
          <div className="flex flex-wrap gap-2">
            {withdrawn ? null : (
              <Confirm
                open="Do not contact"
                title={`Stop contacting ${lead.restaurant_name}?`}
                confirm="Do not contact"
                action={withdrawLead.bind(null, id)}
              >
                <p>Use this when they ask us to stop. It cannot be undone from the panel.</p>
              </Confirm>
            )}
            <Confirm
              open="Erase sign-up"
              title={`Erase ${lead.restaurant_name}?`}
              confirm="Erase for good"
              danger
              needsCode={rights.needsCode}
              action={eraseLead.bind(null, id)}
            >
              <p>The sign-up, its contact details and its notes go for good.</p>
              <p>Copies elsewhere, such as in emails, have to be deleted by hand.</p>
            </Confirm>
          </div>
        </Section>
      ) : null}
    </>
  );
}

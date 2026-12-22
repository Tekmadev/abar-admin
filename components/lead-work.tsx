'use client';

import { Star } from 'lucide-react';
import { useActionState, useState } from 'react';

import { addNote, updateLead } from '@/lib/actions/sign-ups';
import { LEAD_STATUSES, type LeadStatus } from '@/lib/data/schemas';
import { LEAD_WORDS } from '@/lib/words';

import { Button, Problem } from './ui';

/** Where a sign-up stands: one press saves it. */
export function LeadStanding({
  id,
  status,
  starred,
}: {
  id: string;
  status: LeadStatus;
  starred: boolean;
}) {
  const [state, send, sending] = useActionState(updateLead.bind(null, id), {});
  return (
    <div className="grid gap-3">
      <form action={send} className="flex flex-wrap gap-2">
        <input type="hidden" name="starred" value={starred ? 'yes' : 'no'} />
        {LEAD_STATUSES.map((one) => (
          <Button
            key={one}
            type="submit"
            name="status"
            value={one}
            size="small"
            look="secondary"
            aria-pressed={one === status}
            disabled={sending}
            className={one === status ? 'bg-ink text-surface ring-ink hover:bg-ink' : undefined}
          >
            {LEAD_WORDS[one]}
          </Button>
        ))}
      </form>
      <form action={send}>
        <input type="hidden" name="status" value={status} />
        <Button
          type="submit"
          name="starred"
          value={starred ? 'no' : 'yes'}
          size="small"
          look="quiet"
          disabled={sending}
          className="-ml-4"
        >
          <Star aria-hidden className={starred ? 'size-5 fill-reward' : 'size-5'} />
          {starred ? 'Remove the star' : 'Star it'}
        </Button>
      </form>
      {state.error === undefined ? null : <Problem>{state.error}</Problem>}
    </div>
  );
}

function NoteForm({ id, onSaved }: { id: string; onSaved: () => void }) {
  // The note's id is made once, so sending the same note twice saves it once.
  const [note] = useState(() => crypto.randomUUID());
  const [state, send, sending] = useActionState(
    async (before: Awaited<ReturnType<typeof addNote>>, form: FormData) => {
      const after = await addNote(id, before, form);
      if (after.error === undefined && after.done !== undefined) onSaved();
      return after;
    },
    {},
  );
  const [body, setBody] = useState('');
  return (
    <form action={send} className="grid gap-3">
      <input type="hidden" name="note" value={note} suppressHydrationWarning />
      <label htmlFor="note-body" className="text-small font-semibold">
        New note
      </label>
      <textarea
        id="note-body"
        name="body"
        rows={3}
        maxLength={1000}
        required
        value={body}
        onChange={(event) => {
          setBody(event.target.value);
        }}
        className="w-full rounded-input bg-surface px-4 py-3 text-body ring-control focus-visible:focus-ring"
      />
      {state.error === undefined ? null : <Problem>{state.error}</Problem>}
      <Button type="submit" size="small" disabled={sending} className="justify-self-start">
        {sending ? 'One moment…' : 'Save note'}
      </Button>
    </form>
  );
}

export function NewNote({ id }: { id: string }) {
  const [saved, setSaved] = useState(0);
  return (
    <NoteForm
      key={saved}
      id={id}
      onSaved={() => {
        setSaved((count) => count + 1);
      }}
    />
  );
}

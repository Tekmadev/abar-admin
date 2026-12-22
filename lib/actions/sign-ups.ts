'use server';

import { redirect } from 'next/navigation';

import { rpc, sendToSignIn } from '@/lib/data/rpc';
import { leadContactSchema, leadsSchema } from '@/lib/data/schemas';

import { change, field } from './change';
import type { FormState } from './state';

/**
 * A search goes into the address, so that it can be reloaded and paged. An email does not: addresses
 * end up in logs. It opens its sign-up right away.
 */
export async function searchLeads(form: FormData): Promise<void> {
  const typed = field(form, 'q').slice(0, 320);
  if (typed.includes('@')) {
    const answer = await rpc('team_leads', { p_search: typed }, leadsSchema);
    if (!answer.ok) sendToSignIn(answer.error);
    const found = answer.ok ? answer.value.leads[0] : undefined;
    redirect(found === undefined ? '/sign-ups?email=none' : `/sign-ups/${found.id}`);
  }
  const query = new URLSearchParams();
  if (field(form, 'status') !== '') query.set('status', field(form, 'status'));
  if (typed !== '') query.set('q', typed);
  redirect(query.size === 0 ? '/sign-ups' : `/sign-ups?${query.toString()}`);
}

export async function updateLead(id: string, before: FormState, form: FormData) {
  return change(before, form, 'team_update_lead', {
    p_lead_id: id,
    p_status: field(form, 'status'),
    p_starred: field(form, 'starred') === 'yes',
  });
}

export async function addNote(id: string, before: FormState, form: FormData): Promise<FormState> {
  const body = field(form, 'body');
  if (body === '') return { ...before, error: 'Write something first.' };
  if (body.length > 1000) return { ...before, error: 'A note has at most 1,000 characters.' };
  return change(before, form, 'team_add_lead_note', {
    p_note_id: field(form, 'note'),
    p_lead_id: id,
    p_body: body,
  });
}

export async function deleteNote(id: string, before: FormState, form: FormData) {
  return change(before, form, 'team_delete_lead_note', { p_note_id: id });
}

export async function withdrawLead(id: string, before: FormState, form: FormData) {
  return change(before, form, 'team_withdraw_lead', { p_lead_id: id });
}

export async function eraseLead(id: string, before: FormState, form: FormData) {
  const after = await change(before, form, 'team_delete_lead', { p_lead_id: id });
  if (after.done !== undefined) redirect('/sign-ups');
  return after;
}

export interface LeadContactState extends FormState {
  contact?: { contact_name: string; email: string; phone: string | null };
}

export async function openLeadContact(id: string): Promise<LeadContactState> {
  const answer = await rpc('team_open_lead_contact', { p_lead_id: id }, leadContactSchema);
  if (!answer.ok) sendToSignIn(answer.error);
  if (!answer.ok || answer.value === null) {
    return { error: 'The contact details could not be read. Try again in a minute.' };
  }
  return { contact: answer.value };
}

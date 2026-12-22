'use server';

import { rpc, sendToSignIn } from '@/lib/data/rpc';
import { peopleSchema } from '@/lib/data/schemas';

import { change, field } from './change';
import type { FormState } from './state';

export async function setPaused(
  id: string,
  paused: boolean,
  before: FormState,
  form: FormData,
): Promise<FormState> {
  return change(before, form, 'team_set_restaurant_paused', {
    p_restaurant_id: id,
    p_paused: paused,
  });
}

export async function setPointsRate(
  id: string,
  before: FormState,
  form: FormData,
): Promise<FormState> {
  const cents = field(form, 'cents');
  if (!/^\d{1,6}$/.test(cents) || Number(cents) > 100_000) {
    return {
      codeNeeded: before.codeNeeded,
      error: 'Type whole cents, from 0 (no points) to 100000.',
    };
  }
  return change(before, form, 'team_set_points_rate', {
    p_restaurant_id: id,
    p_cents_per_point: Number(cents),
  });
}

export async function restoreRestaurant(id: string, before: FormState, form: FormData) {
  return change(before, form, 'team_restore_restaurant', { p_restaurant_id: id });
}

export interface PeopleState extends FormState {
  people?: { role: string; email: string | null; phone: string | null }[];
}

export async function openPeople(id: string): Promise<PeopleState> {
  const answer = await rpc('team_open_restaurant_contact', { p_restaurant_id: id }, peopleSchema);
  if (!answer.ok) sendToSignIn(answer.error);
  if (!answer.ok || answer.value === null) {
    return { error: 'The contact details could not be read. Try again in a minute.' };
  }
  return { people: answer.value };
}

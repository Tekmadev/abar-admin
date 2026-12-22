import type { LeadStatus, LogEntry, RestaurantStatus } from './data/schemas';

/** Words and numbers that more than one page shows. Dates are in the team's own time. */

const ZONE = 'America/Toronto';

const day = new Intl.DateTimeFormat('en-CA', {
  timeZone: ZONE,
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});
const minute = new Intl.DateTimeFormat('en-CA', {
  timeZone: ZONE,
  day: 'numeric',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
});

export const showDay = (at: string) => day.format(new Date(at));
export const showTime = (at: string) => minute.format(new Date(at));
export const showNumber = (value: number) => value.toLocaleString('en-CA');

/** "3 days", for how long something has waited. */
export function waited(at: string, now: number): string {
  const hours = Math.max(0, Math.floor((now - Date.parse(at)) / 3_600_000));
  if (hours < 1) return 'under an hour';
  if (hours < 48) return hours === 1 ? '1 hour' : `${hours} hours`;
  return `${Math.floor(hours / 24)} days`;
}

export function showMoney(cents: number, currency: string): string {
  return new Intl.NumberFormat('en-CA', { style: 'currency', currency }).format(cents / 100);
}

/** "+16135550142" as people write it; a number from elsewhere stays as it is. */
export function showPhone(phone: string): string {
  return phone.replace(/^\+1(\d{3})(\d{3})(\d{4})$/, '+1 $1 $2 $3');
}

/** A word from the database, such as "instagram", at the start of a line. */
export function capital(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

export function showLanguage(code: string): string {
  try {
    return new Intl.DisplayNames('en', { type: 'language' }).of(code) ?? code;
  } catch {
    return code;
  }
}

export const LEAD_WORDS: Record<LeadStatus, string> = {
  new: 'New',
  contacted: 'Contacted',
  joined: 'Joined',
  not_now: 'Not now',
};

export const RESTAURANT_WORDS: Record<RestaurantStatus, string> = {
  live: 'Open',
  paused: 'Closed for a while',
  draft: 'Setting up',
  deleted: 'Deleted',
};

function text(value: unknown): string {
  return typeof value === 'string' || typeof value === 'number' ? String(value) : '?';
}

function leadWord(value: unknown): string {
  const word = Object.entries(LEAD_WORDS).find(([status]) => status === value)?.[1];
  return word ?? text(value);
}

/** What a line of the change log says after the person's name. */
export function describeChange({ action, target_name, details }: LogEntry): string {
  const signUp = target_name ?? 'a sign-up that was erased';
  const restaurant = target_name ?? 'a restaurant';
  switch (action) {
    case 'lead.opened':
      return `looked at the contact details of ${signUp}`;
    case 'lead.status_changed':
      return `moved ${signUp} from ${leadWord(details.from)} to ${leadWord(details.to)}`;
    case 'lead.note_added':
      return `wrote a note on ${signUp}`;
    case 'lead.note_deleted':
      return `deleted a note on ${signUp}`;
    case 'lead.withdrawn':
      return `marked ${signUp} as not to be contacted`;
    case 'lead.deleted':
      return 'erased a sign-up';
    case 'restaurant.contact_opened':
      return `looked at who runs ${restaurant}`;
    case 'restaurant.paused':
      return `closed ${restaurant} for a while`;
    case 'restaurant.resumed':
      return `opened ${restaurant} again`;
    case 'restaurant.points_rate_changed':
      return `changed what guests spend for a point at ${restaurant} from ${text(details.from)} to ${text(details.to)} cents`;
    case 'restaurant.restored':
      return `brought back ${restaurant}`;
    case 'member.added':
      return `added ${text(details.name)} to the team`;
    case 'member.removed':
      return `removed ${text(details.name)} from the team`;
    case 'device.signed_in':
      return details.trusted === true ? 'signed in on a trusted device' : 'signed in';
    case 'device.signed_out':
      return 'signed a device out';
    default:
      return action;
  }
}

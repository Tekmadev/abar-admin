import 'server-only';

export interface Settings {
  url: string;
  key: string;
}

/**
 * Where Supabase is, read when it is needed so that a build needs no settings. Null while the
 * panel is not set up (a preview, a fresh clone): its pages then say so.
 */
export function settings(): Settings | null {
  const url = process.env.SUPABASE_URL?.trim().replace(/\/+$/, '');
  const key = process.env.SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!url || !key) return null;
  // A secret key here would be a mistake: the panel must never hold one.
  if (key.startsWith('sb_secret_')) {
    throw new Error('SUPABASE_PUBLISHABLE_KEY holds a secret key. Use the publishable one.');
  }
  return { url, key };
}

/** The site key of Cloudflare Turnstile, when Supabase asks for its check on sign-in. */
export function turnstileSiteKey(): string | null {
  const key = process.env.TURNSTILE_SITE_KEY?.trim();
  return key === undefined || key === '' ? null : key;
}

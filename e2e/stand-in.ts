import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';

/**
 * Plays Supabase for the tests: its sign-in, and the `team_*` functions with the refusals of the
 * real ones (abar-web, supabase/migrations/20270107090000_team_panel.sql). Everything is
 * fictional. Each email has a world of its own, so tests do not meet. The start of the email says
 * who it is: `owner-`, `viewer-`, `new-` (no authenticator yet), `stale-` (an owner whose last
 * code is old) or `nobody-` (an account that is not on the team).
 */

export const STAND_IN = {
  port: 3198,
  url: 'http://127.0.0.1:3198',
  key: 'sb_publishable_e2e_stand_in',
  password: 'fictional password',
  code: '123456',
  lead: '11111111-1111-4111-8111-111111111111',
  restaurant: '22222222-2222-4222-8222-222222222222',
  deleted: '22222222-2222-4222-8222-222222222223',
} as const;

const NOW = Date.now();
const ago = (hours: number) => new Date(NOW - hours * 3_600_000).toISOString();

interface Session {
  id: string;
  in: boolean;
  trusted: boolean;
  codeAt: number;
  device: string;
}

function makeWorld(email: string) {
  const lead = (id: string, name: string, city: string | null, hours: number, status: string) => ({
    id,
    restaurant_name: name,
    city,
    created_at: ago(hours),
    status,
    starred: false,
    withdrawn_at: null as string | null,
  });
  const place = (id: string, name: string, slug: string, city: string, status: string) => ({
    id,
    name,
    slug,
    city,
    status,
    created_at: ago(900),
    orders_week: status === 'live' ? 128 : 0,
    cents_per_point: 10,
  });
  return {
    email,
    role: email.startsWith('viewer-') ? 'viewer' : 'owner',
    factors: email.startsWith('new-')
      ? []
      : [{ id: randomUUID(), name: 'My phone', status: 'verified', created_at: ago(700) }],
    sessions: new Map<string, Session>(),
    members: [] as { user_id: string; name: string; role: string }[],
    leads: [
      lead(STAND_IN.lead, 'Example Noodle House', 'Ottawa', 70, 'new'),
      lead(randomUUID(), 'The Fictional Bistro and Late Night Kitchen', 'Montréal', 30, 'new'),
      lead(randomUUID(), 'Sample Tacos', null, 200, 'contacted'),
      lead(randomUUID(), 'Demo Diner', 'Toronto', 500, 'joined'),
    ],
    notes: [] as { id: string; who: string; body: string; at: string }[],
    restaurants: [
      place(STAND_IN.restaurant, 'Test Kitchen A', 'test-a', 'Ottawa', 'live'),
      place(randomUUID(), 'Test Kitchen B', 'test-b', 'Vancouver', 'draft'),
      place(STAND_IN.deleted, 'Test Kitchen C', 'test-c', 'Halifax', 'deleted'),
    ],
    log: [] as {
      seq: number;
      at: string;
      who: string;
      action: string;
      target_id: string | null;
      target_name: string | null;
      details: Record<string, unknown>;
    }[],
  };
}
type World = ReturnType<typeof makeWorld>;

const worlds = new Map<string, World>();
function worldOf(email: string): World {
  const known = worlds.get(email) ?? makeWorld(email);
  worlds.set(email, known);
  return known;
}

class Refused extends Error {
  readonly status: number;
  constructor(message: string, status = 403) {
    super(message);
    this.status = status;
  }
}

const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');

function tokens(world: World, session: Session) {
  return {
    access_token: `${encode({ alg: 'none' })}.${encode({ email: world.email, sid: session.id })}.x`,
    refresh_token: encode([world.email, session.id]),
    expires_in: 3600,
    token_type: 'bearer',
  };
}

type Args = Record<string, unknown>;

const text = (value: unknown) => (typeof value === 'string' ? value : '');

function call(name: string, args: Args, world: World, session: Session): unknown {
  const none = world.email.startsWith('nobody-');
  const freshUntil = session.codeAt + 600_000;
  if (name === 'team_me') {
    if (none) return { state: 'none' };
    return {
      state: session.in ? 'in' : 'code',
      name: 'Sam Example',
      role: world.role,
      fresh_until: session.codeAt === 0 ? null : new Date(freshUntil).toISOString(),
    };
  }
  if (none) throw new Refused('team_none');
  const record = (
    action: string,
    target: { id: string; name: string } | null,
    details: Args = {},
  ) =>
    world.log.unshift({
      seq: world.log.length + 1,
      at: new Date().toISOString(),
      who: 'Sam Example',
      action,
      target_id: target?.id ?? null,
      target_name: target?.name ?? null,
      details,
    });
  const done = { ok: true };
  const refuse = (error: string) => ({ ok: false, error });
  if (name === 'team_start_session') {
    if (session.codeAt === 0) throw new Refused('team_code');
    session.in = true;
    session.trusted = args.p_trusted === true;
    session.device = text(args.p_device);
    record('device.signed_in', null, { trusted: session.trusted });
    if (world.email.startsWith('stale-')) session.codeAt = NOW - 3_600_000;
    return done;
  }
  if (!session.in) throw new Refused('team_code');
  const owner = () => {
    if (world.role !== 'owner') throw new Refused('team_owner_only');
  };
  const fresh = () => {
    owner();
    if (freshUntil < Date.now()) throw new Refused('team_fresh_code');
  };
  const matches = (
    row: { status: string; city: string | null },
    title: string,
    starred = false,
  ) => {
    const search = text(args.p_search).toLowerCase();
    const status = args.p_status;
    return {
      search: `${title} ${row.city ?? ''}`.toLowerCase().includes(search),
      status:
        status === null ||
        status === undefined ||
        status === row.status ||
        (status === 'starred' && starred),
    };
  };
  const lead = world.leads.find((one) => one.id === args.p_lead_id);
  const leadTarget = lead === undefined ? null : { id: lead.id, name: lead.restaurant_name };
  const restaurant = world.restaurants.find((one) => one.id === args.p_restaurant_id);

  switch (name) {
    case 'team_home':
      return {
        leads: {
          all: 4,
          new: world.leads.filter((one) => one.status === 'new').length,
          week: 2,
          week_before: 1,
        },
        restaurants: { live: 1, paused: 0, draft: 1 },
        orders: { week: 128, week_before: 96 },
        guests: { all: 1420, week: 61, week_before: 74 },
        waiting: world.leads.filter((one) => one.status === 'new' && one.withdrawn_at === null),
        log: world.log.slice(0, 5),
      };
    case 'team_leads': {
      if (text(args.p_search) === 'asha@example.com')
        return { counts: leadCounts([]), leads: [world.leads[0]] };
      const found = world.leads.filter((one) => matches(one, one.restaurant_name).search);
      return {
        counts: leadCounts(found),
        leads: found.filter((one) => matches(one, one.restaurant_name, one.starred).status),
      };
    }
    case 'team_lead':
      if (lead === undefined) return null;
      return {
        ...lead,
        locale: 'en',
        has_phone: true,
        news_opt_in: false,
        came_from: 'instagram',
        campaign: null,
        device_class: 'phone',
        terms_version: '2026-12-12',
        privacy_version: '2026-12-12',
        notes: world.notes,
        log: world.log.filter((one) => one.target_id === lead.id),
      };
    case 'team_open_lead_contact':
      owner();
      record('lead.opened', leadTarget);
      return { contact_name: 'Asha Example', email: 'asha@example.com', phone: '+16135550142' };
    case 'team_update_lead':
      owner();
      if (lead === undefined) return refuse('not_found');
      if (lead.status !== args.p_status) {
        record('lead.status_changed', leadTarget, { from: lead.status, to: args.p_status });
      }
      lead.status = text(args.p_status);
      lead.starred = args.p_starred === true;
      return done;
    case 'team_add_lead_note':
      owner();
      if (!world.notes.some((one) => one.id === args.p_note_id)) {
        world.notes.unshift({
          id: text(args.p_note_id),
          who: 'Sam Example',
          body: text(args.p_body),
          at: new Date().toISOString(),
        });
        record('lead.note_added', leadTarget);
      }
      return done;
    case 'team_delete_lead_note':
      owner();
      world.notes = world.notes.filter((one) => one.id !== args.p_note_id);
      return done;
    case 'team_withdraw_lead':
      owner();
      if (lead === undefined) return refuse('not_found');
      lead.withdrawn_at = new Date().toISOString();
      record('lead.withdrawn', leadTarget);
      return done;
    case 'team_delete_lead':
      fresh();
      if (lead === undefined) return refuse('not_found');
      world.leads = world.leads.filter((one) => one !== lead);
      record('lead.deleted', null);
      return done;
    case 'team_restaurants': {
      const found = world.restaurants.filter((one) => matches(one, one.name).search);
      const count = (status: string) => found.filter((one) => one.status === status).length;
      return {
        counts: {
          all: found.length,
          live: count('live'),
          paused: count('paused'),
          draft: count('draft'),
          deleted: count('deleted'),
        },
        restaurants: found.filter((one) => matches(one, one.name).status),
      };
    }
    case 'team_restaurant':
      if (restaurant === undefined) return null;
      return {
        ...restaurant,
        region: 'ON',
        cuisine: 'Italian',
        timezone: 'America/Toronto',
        currency: 'CAD',
        ordering_mode: 'abar_screen',
        opened_at: ago(600),
        deleted_at: restaurant.status === 'deleted' ? ago(20) : null,
        members: 2,
        staff: 6,
        tables: 14,
        screens: [{ label: 'Counter tablet', last_seen_at: ago(1) }],
        dishes: 48,
        guests: 312,
        month: { orders: 512, order_cents: 1_843_250, visits: 604 },
        log: world.log.filter((one) => one.target_id === restaurant.id),
      };
    case 'team_open_restaurant_contact':
      owner();
      return [{ role: 'owner', email: 'owner-a@example.com', phone: null }];
    case 'team_set_restaurant_paused':
      fresh();
      if (restaurant === undefined) return refuse('not_found');
      restaurant.status = args.p_paused === true ? 'paused' : 'live';
      record(`restaurant.${args.p_paused === true ? 'paused' : 'resumed'}`, restaurant);
      return done;
    case 'team_set_points_rate':
      fresh();
      if (restaurant === undefined) return refuse('not_found');
      record('restaurant.points_rate_changed', restaurant, {
        from: restaurant.cents_per_point,
        to: args.p_cents_per_point,
      });
      restaurant.cents_per_point = Number(args.p_cents_per_point);
      return done;
    case 'team_restore_restaurant':
      fresh();
      if (restaurant === undefined) return refuse('not_found');
      restaurant.status = 'paused';
      record('restaurant.restored', restaurant);
      return done;
    case 'team_members':
      return [
        {
          user_id: '33333333-3333-4333-8333-333333333333',
          name: 'Sam Example',
          role: world.role,
          you: true,
          added_at: ago(700),
          authenticators: world.factors.filter((one) => one.status === 'verified').length,
          devices: [...world.sessions.values()]
            .filter((one) => one.in)
            .map((one) => ({
              session_id: one.id,
              device: one.device,
              trusted: one.trusted,
              signed_in_at: ago(1),
              this_device: one.id === session.id,
            })),
        },
        ...world.members.map((one) => ({
          ...one,
          you: false,
          added_at: ago(0),
          authenticators: 0,
          devices: [],
        })),
      ];
    case 'team_end_session':
      world.sessions.delete(text(args.p_session_id));
      record('device.signed_out', null);
      return done;
    case 'team_add_member':
      fresh();
      if (text(args.p_email) !== 'robin@example.com') return refuse('no_account');
      world.members.push({
        user_id: randomUUID(),
        name: text(args.p_name),
        role: text(args.p_role),
      });
      record('member.added', null, { name: args.p_name });
      return done;
    case 'team_remove_member':
      fresh();
      world.members = world.members.filter((one) => one.user_id !== args.p_user_id);
      return done;
    case 'team_changes':
      return world.log;
    default:
      throw new Refused(`no function ${name}`, 404);
  }
}

function leadCounts(found: { status: string; starred: boolean }[]) {
  const count = (status: string) => found.filter((one) => one.status === status).length;
  return {
    all: found.length,
    new: count('new'),
    contacted: count('contacted'),
    joined: count('joined'),
    not_now: count('not_now'),
    starred: found.filter((one) => one.starred).length,
  };
}

function auth(
  method: string,
  path: string,
  body: Args,
  who: { world: World; session: Session } | null,
) {
  if (path === '/token?grant_type=password') {
    const email = text(body.email);
    if (body.password !== STAND_IN.password) return [400, { error_code: 'invalid_credentials' }];
    const world = worldOf(email);
    const session = { id: randomUUID(), in: false, trusted: false, codeAt: 0, device: '' };
    world.sessions.set(session.id, session);
    return [200, tokens(world, session)];
  }
  if (path === '/token?grant_type=refresh_token') {
    const [email, id] = JSON.parse(
      Buffer.from(text(body.refresh_token), 'base64url').toString(),
    ) as [string, string];
    const world = worldOf(email);
    const session = world.sessions.get(id);
    if (session === undefined) return [400, { error_code: 'refresh_token_not_found' }];
    return [200, tokens(world, session)];
  }
  if (who === null) return [403, { error_code: 'session_not_found' }];
  const { world, session } = who;
  if (path === '/user') {
    return [
      200,
      {
        email: world.email,
        factors: world.factors.map(({ name, ...one }) => ({
          ...one,
          friendly_name: name,
          factor_type: 'totp',
        })),
      },
    ];
  }
  if (path === '/logout?scope=local') {
    world.sessions.delete(session.id);
    return [204, null];
  }
  if (path === '/factors') {
    const made = {
      id: randomUUID(),
      name: text(body.friendly_name),
      status: 'unverified',
      created_at: new Date().toISOString(),
    };
    world.factors.push(made);
    const secret = 'EXAMPLEEXAMPLEEXAMPLEEXAMPLE2345';
    return [
      200,
      {
        id: made.id,
        totp: { secret, uri: `otpauth://totp/Abar:sam?secret=${secret}&issuer=Abar` },
      },
    ];
  }
  const [, id, step] = /^\/factors\/([^/]+)(?:\/(\w+))?$/.exec(path) ?? [];
  const factor = world.factors.find((one) => one.id === id);
  if (factor === undefined) return [404, { error_code: 'mfa_factor_not_found' }];
  if (method === 'DELETE') {
    world.factors = world.factors.filter((one) => one !== factor);
    return [200, { id }];
  }
  if (step === 'challenge') return [200, { id: randomUUID() }];
  if (body.code !== STAND_IN.code) return [422, { error_code: 'mfa_verification_failed' }];
  factor.status = 'verified';
  session.codeAt = Date.now();
  return [200, tokens(world, session)];
}

export function startStandIn() {
  return createServer((request, response) => {
    let raw = '';
    request.on('data', (chunk: Buffer) => {
      raw += chunk.toString();
    });
    request.on('end', () => {
      const answer = (status: number, value: unknown) => {
        response.writeHead(status, { 'content-type': 'application/json' });
        response.end(value === null && status === 204 ? undefined : JSON.stringify(value));
      };
      const url = request.url ?? '';
      if (url === '/health') {
        answer(200, 'ok');
        return;
      }
      if (request.headers.apikey !== STAND_IN.key) {
        answer(401, { message: 'No API key' });
        return;
      }
      const body = (raw === '' ? {} : JSON.parse(raw)) as Args;
      const claims = request.headers.authorization?.split('.')[1];
      let who: { world: World; session: Session } | null = null;
      if (claims !== undefined) {
        const { email, sid } = JSON.parse(Buffer.from(claims, 'base64url').toString()) as {
          email: string;
          sid: string;
        };
        const world = worldOf(email);
        const session = world.sessions.get(sid);
        if (session !== undefined) who = { world, session };
      }
      if (url.startsWith('/auth/v1')) {
        const [status, value] = auth(request.method ?? '', url.slice(8), body, who) as [
          number,
          unknown,
        ];
        answer(status, value);
        return;
      }
      const name = url.replace('/rest/v1/rpc/', '');
      try {
        // A session that has ended: the real token still counts for a while, the guard refuses it.
        if (who === null) {
          if (name === 'team_me') answer(200, { state: 'none' });
          else throw new Refused('team_none');
          return;
        }
        answer(200, call(name, body, who.world, who.session));
      } catch (error) {
        if (!(error instanceof Refused)) throw error;
        answer(error.status, { code: '42501', message: error.message });
      }
    });
  }).listen(STAND_IN.port, '127.0.0.1');
}

if (import.meta.main) startStandIn();

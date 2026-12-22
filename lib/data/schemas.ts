import { z } from 'zod';

/** The answers of the `team_*` functions (abar-web, supabase/migrations, team_panel). */

const at = z.string();

export const LEAD_STATUSES = ['new', 'contacted', 'joined', 'not_now'] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const RESTAURANT_STATUSES = ['live', 'paused', 'draft', 'deleted'] as const;
export type RestaurantStatus = (typeof RESTAURANT_STATUSES)[number];

export const meSchema = z.discriminatedUnion('state', [
  z.object({ state: z.literal('none') }),
  z.object({
    state: z.enum(['code', 'in']),
    name: z.string(),
    role: z.enum(['owner', 'viewer']),
    fresh_until: at.nullable(),
  }),
]);
export type Me = z.infer<typeof meSchema>;

export const doneSchema = z.union([
  z.object({ ok: z.literal(true) }),
  z.object({ ok: z.literal(false), error: z.string() }),
]);

const logEntry = z.object({
  seq: z.number(),
  at,
  who: z.string(),
  action: z.string(),
  target_id: z.string().nullable(),
  target_name: z.string().nullable(),
  details: z.record(z.string(), z.unknown()),
});
export type LogEntry = z.infer<typeof logEntry>;
export const logSchema = z.array(logEntry);

const lead = z.object({
  id: z.string(),
  restaurant_name: z.string(),
  city: z.string().nullable(),
  created_at: at,
  status: z.enum(LEAD_STATUSES),
  starred: z.boolean(),
  withdrawn_at: at.nullable(),
});
export type Lead = z.infer<typeof lead>;

export const leadsSchema = z.object({
  counts: z.record(z.enum(['all', 'starred', ...LEAD_STATUSES]), z.number()),
  leads: z.array(lead),
});

export const leadPageSchema = lead
  .extend({
    locale: z.string(),
    has_phone: z.boolean(),
    news_opt_in: z.boolean(),
    came_from: z.string().nullable(),
    campaign: z.string().nullable(),
    device_class: z.string().nullable(),
    terms_version: z.string(),
    privacy_version: z.string(),
    notes: z.array(z.object({ id: z.string(), who: z.string(), body: z.string(), at })),
    log: logSchema,
  })
  .nullable();

export const leadContactSchema = z
  .object({ contact_name: z.string(), email: z.string(), phone: z.string().nullable() })
  .nullable();

const restaurant = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  city: z.string().nullable(),
  status: z.enum(RESTAURANT_STATUSES),
  created_at: at,
});

export const restaurantsSchema = z.object({
  counts: z.record(z.enum(['all', ...RESTAURANT_STATUSES]), z.number()),
  restaurants: z.array(restaurant.extend({ orders_week: z.number() })),
});

export const restaurantPageSchema = restaurant
  .extend({
    region: z.string().nullable(),
    cuisine: z.string().nullable(),
    timezone: z.string(),
    currency: z.string(),
    ordering_mode: z.string(),
    cents_per_point: z.number(),
    opened_at: at.nullable(),
    deleted_at: at.nullable(),
    members: z.number(),
    staff: z.number(),
    tables: z.number(),
    screens: z.array(z.object({ label: z.string().nullable(), last_seen_at: at.nullable() })),
    dishes: z.number(),
    guests: z.number(),
    month: z.object({ orders: z.number(), order_cents: z.number(), visits: z.number() }),
    log: logSchema,
  })
  .nullable();
export type RestaurantPage = NonNullable<z.infer<typeof restaurantPageSchema>>;

export const peopleSchema = z
  .array(z.object({ role: z.string(), email: z.string().nullable(), phone: z.string().nullable() }))
  .nullable();

export const membersSchema = z.array(
  z.object({
    user_id: z.string(),
    name: z.string(),
    role: z.enum(['owner', 'viewer']),
    you: z.boolean(),
    added_at: at,
    authenticators: z.number(),
    devices: z.array(
      z.object({
        session_id: z.string(),
        device: z.string(),
        trusted: z.boolean(),
        signed_in_at: at,
        this_device: z.boolean(),
      }),
    ),
  }),
);

const weeks = { week: z.number(), week_before: z.number() };
export const homeSchema = z.object({
  leads: z.object({ all: z.number(), new: z.number(), ...weeks }),
  restaurants: z.object({ live: z.number(), paused: z.number(), draft: z.number() }),
  orders: z.object(weeks),
  guests: z.object({ all: z.number(), ...weeks }),
  waiting: z.array(lead),
  log: logSchema,
});

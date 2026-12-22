# Abar admin

The panel the Abar team works in: the restaurants that signed up on [abar.food](https://abar.food), the restaurants on Abar, and the team itself. It is not for restaurants or guests; they use the website and the app ([abar-web](https://github.com/Tekmadev/abar-web)).

## How it stays safe while its code is public

- The panel holds **no secret**: only the Supabase project's address and its publishable key.
- All data comes from the `team_*` functions of abar-web's database, called with the token of the person signed in. The database decides who is on the team, who may change things, and when a new code is due. A change to this code cannot open more than that.
- There is no sign-up. A person gets in with an account made for them in Supabase, a password, and a code from an authenticator app. A device can be trusted for 30 days; risky changes ask for a new code anyway.
- Contact details show only after a press, and each look is written in a log nobody can edit.
- The session lives in an httpOnly cookie, and pages run only their own scripts (`lib/security-policy.ts`).

Never put into this repo, its issues or its pull requests: keys, the team's emails, real sign-ups or guests, or screenshots of them.

## Run it

Node 26 and pnpm 12.

```bash
pnpm install
pnpm build && pnpm e2e
```

The browser tests bring a stand-in for Supabase (`e2e/stand-in.ts`) with fictional restaurants. To look around in it, run `node e2e/stand-in.ts`, copy `.env.example` to `.env.local` with the address and key from the top of that file, run `pnpm dev`, and sign in at http://localhost:3100 as `owner-me@example.com` with the password and code written there.

| Command                                    | What it does                          |
| ------------------------------------------ | ------------------------------------- |
| `pnpm dev`                                 | The panel on http://localhost:3100    |
| `pnpm typecheck`, `pnpm lint`, `pnpm test` | What CI checks                        |
| `pnpm e2e`                                 | Browser tests with axe, after a build |

## Put it online

1. abar-web's migration `20270107090000_team_panel.sql` has to be on the database, and its RUNBOOK ("The team's panel") says how to make the first owner.
2. In Vercel, import this repo and set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`, for Production only: a preview then says it is not connected, instead of reaching real data.
3. Add the domain.
4. If Supabase's CAPTCHA protection is on, set `TURNSTILE_SITE_KEY` to the website's Turnstile site key and allow the panel's domain in that widget.

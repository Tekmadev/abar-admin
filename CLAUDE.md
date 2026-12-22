# abar-admin: rules for Claude Code

- This repo is PUBLIC. No secrets, team emails, real sign-ups, guests or restaurants, and no private business notes, in code, history, issues or screenshots. Tests use example.com and 555-01xx numbers.
- The panel never holds a secret key and never decides access. Data comes only from the `team_*` functions in abar-web (`supabase/migrations`, docs/DATA_MODEL.md "The team's panel"), through `lib/data/rpc.ts`. A new page that needs new data starts with a migration and pgTAP tests there.
- Never run tests or a dev server against the hosted Supabase project. It holds real people's details.
- Every change to data is a server action that goes through `change()` (`lib/actions/change.ts`), which asks for a new code when the database wants one. Risky ones are behind `Confirm`.
- Personal details never go into an address, a log line or an error. They show only after somebody asks (`components/contact.tsx`).
- Next.js 16: read `node_modules/next/dist/docs/` before using an API you are not sure of. `proxy.ts`, not middleware. Error pages get `{ error, retry }`.
- Design: the Impeccable skill inside Abar's brand. `app/tokens.css` is a copy of `@tekmadev/abar-shared/tokens.css`: change tokens in abar-web and copy them again. Parts are in `components/ui.tsx`. Every page works at 360 px.
- `checkPage` (`e2e/helpers.ts`) runs axe and finds what sticks out: call it for every new page and state. WebKit runs in CI.
- Commands: pnpm dev | pnpm typecheck | pnpm lint | pnpm test | pnpm build && pnpm e2e

# safety-car

A private-app starter built with TanStack Start, Cloudflare Workers + D1,
Drizzle ORM, and Better Auth.

## Authentication and access

- Email/password bootstrap and recovery
- WebAuthn passkey registration and sign-in
- New accounts default to `pending`
- The configured owner can approve or revoke users at `/admin`
- Revocation deletes the user's active sessions
- Protected routes require both a valid session and active access, and send
  signed-out visitors back to the page they asked for after login
- Server functions use `requireActive` / `requireOwner` middleware from
  `src/lib/auth.middleware.ts`

The account whose email matches `ADMIN_OWNER_EMAIL` is always treated as the owner.
Set that value before exposing the app publicly.

## Local setup

```sh
pnpm install
cp .env.local.example .env.local
cp .env.production.example .env.production
```

Set a high-entropy `BETTER_AUTH_SECRET` of at least 32 characters and set
`ADMIN_OWNER_EMAIL` to your email. Alchemy declares the Worker, D1 database,
bindings, secrets, and migrations in `alchemy.run.ts`.

```sh
pnpm dev
```

`pnpm dev` loads `.env.local` and uses Alchemy's default personal stage,
`dev_$USER`. The Worker runs locally while Alchemy provisions a separate,
stage-namespaced D1 database in Cloudflare. Local development therefore uses
real Cloudflare bindings without changing production resources.

Create the owner account using the exact `ADMIN_OWNER_EMAIL`. Other accounts remain
pending until the owner approves them.

## Production

Set the production HTTPS origin in `BETTER_AUTH_URL`. Alchemy reads the three
values from `.env.production`; the auth secret and owner email are deployed as
encrypted Worker secrets. Both environment files are ignored by Git, while
their `.example` templates are committed.

```sh
pnpm verify
pnpm plan
pnpm run deploy
```

Passkeys are origin/domain sensitive, so use a stable production hostname.
To serve production from a custom domain, set `productionDomain` in
`alchemy.run.ts` (the zone must already be in the Cloudflare account). Alchemy
attaches the domain and aliases, uses the domain as `BETTER_AUTH_URL`, and passes
every hostname to Better Auth as a trusted origin. The production D1 database is
retained by Alchemy, so `alchemy destroy` or renaming the resource leaves the
database and its users in place. Worker logs are enabled in the Cloudflare
dashboard.
The plan and deploy commands target the isolated `prod` stage. Production uses
the existing `safety-car` Worker and `safety_car_db` database; Alchemy reconciles
those resources and applies pending SQL migrations automatically.

Keep generating migrations with `pnpm db:generate`. The stack stages every
top-level SQL file from `drizzle/migrations` into ignored
`.alchemy/sql-migrations` on each run, preserving filenames and bytes. This
keeps Alchemy beta.87 from reading incompatible Drizzle v0 metadata while
preserving `drizzle/migrations/meta` for future generation. Do not edit applied
migrations; add new migrations instead.

Shell environment variables are a fallback for values absent from the selected
file. This is useful in CI, where secrets can be injected by the CI provider
instead of written to disk; omit `--env-file` there if no environment file is
created.

## Tooling

- `pnpm verify` — typecheck, lint, format check and build (what CI runs)
- `pnpm lint` / `pnpm lint:fix` — oxlint
- `pnpm format` / `pnpm format:check` — oxfmt
- `pnpm deps` / `pnpm deps:major` — interactive dependency updates with taze

GitHub Actions runs the same checks on pushes to `main` and on pull requests.

## Important files

- `src/lib/auth.ts` — Better Auth and passkey configuration
- `src/lib/auth.middleware.ts` — session loading and authorization middleware
- `src/lib/auth.functions.ts` — server functions for sessions and user access
- `src/lib/redirect.ts` — safe post-login redirect targets
- `src/db/schema.ts` — users, sessions, and passkeys
- `alchemy.run.ts` — Cloudflare infrastructure, bindings, secrets, and deploy
- `src/routes/_protected.tsx` — protected-route boundary
- `src/routes/_protected/admin.tsx` — owner access management

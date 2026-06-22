# CLAUDE.md

Guidance for AI assistants (Claude Code) working in this repository.

## Project overview

**Mysterium** is the website + admin CMS for an escape-room business in Warsaw.
It combines a bilingual (PL/EN) public marketing/booking site with a full
back-office panel for managing content, reservations, staff scheduling, payroll,
payments, inventory, and operations.

Stack: **Next.js 14 (App Router) · TypeScript · Tailwind CSS · Prisma · PostgreSQL**.
Deployment target is **Vercel** (with **Neon** Postgres and **Vercel Blob** for
uploads); a VPS with SQLite is the documented fallback.

> **Language note:** The product, UI copy, code comments, model field comments,
> DB enum values (e.g. `URLOP`, `RECEPCJA`), and route segments are in **Polish**.
> Keep new user-facing strings and comments in Polish to match the codebase.
> This CLAUDE.md is in English for the assistant's benefit only.

## Commands

```bash
npm run dev        # next dev — http://localhost:3000 (panel at /admin)
npm run build      # prisma generate && next build
npm run start      # run production build
npm run lint       # next lint

npm run db:push    # prisma db push (sync schema → DB, no migrations)
npm run db:seed    # tsx prisma/seed.ts (owner account + starter content)
npm run db:reset   # prisma db push --force-reset && seed (wipes data!)
```

- There is **no test runner** configured. Verify changes via `npm run build`
  and `npm run lint`.
- `vercel-build` (`prisma generate && prisma db push --accept-data-loss && tsx prisma/seed.ts && next build`)
  runs on Vercel — schema changes are auto-applied on deploy. The project uses
  **`prisma db push`, not migrations** (no `prisma/migrations/` directory).
- After editing `prisma/schema.prisma`, run `npm run db:push` then restart dev so
  the Prisma client regenerates (`postinstall` also runs `prisma generate`).

## Environment

Copy `.env.example` → `.env`. Key variables:

- `DATABASE_URL` — Postgres connection string (required).
- `AUTH_SECRET` — signs admin session JWTs (required; falls back to an insecure
  dev default if unset).
- `ADMIN_EMAIL` / `ADMIN_PASSWORD` — used by the seed to create the first owner.
- Optional: `NEXT_PUBLIC_SITE_URL` (SEO/OG/return URLs), `RESEND_API_KEY` +
  `EMAIL_FROM` (transactional email), `CRON_SECRET` (manual cron auth),
  Stripe (`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`), Przelewy24
  (`P24_*`), `BLOB_READ_WRITE_TOKEN` (auto-set by Vercel Blob — uploads switch to
  Blob automatically when present, otherwise write to `public/uploads`).

Most integrations (Telegram, LockMe, Google Calendar, payments toggle, web push)
are configured at runtime via the `SiteSettings` row, not env vars — see below.

## Architecture & layout

```
src/
  middleware.ts        – locale redirect (/ → /pl) + CODE-role kiosk lockdown
  app/
    [locale]/          – PUBLIC bilingual site (pl/en); slugged CMS pages
    admin/
      login/, reset/   – auth screens
      (panel)/         – authenticated back-office (route group, force-dynamic)
    api/               – route handlers (see API conventions)
    robots.ts, globals.css
  components/
    site/              – public-site sections (Hero, Rooms, Booking, …)
    admin/             – panel widgets/managers (…Manager.tsx CRUD UIs)
  lib/                 – server + shared logic (prisma, auth, domain modules)
prisma/                – schema.prisma (single file, ~40 models) + seed.ts
public/                – static assets + uploads/ (local file storage)
docs/                  – INSTRUKCJA-PANELU.md (Polish end-user panel guide)
```

Path alias: `@/*` → `./src/*`.

### Authentication & roles (`src/lib/auth.ts`)

- Sessions are **JWTs (jose, HS256)** stored in the `mysterium_session` httpOnly
  cookie, 7-day expiry. `getSession()` / `requireSession()` / `requireManager()`
  read it server-side.
- Roles: `OWNER`, `ADMIN`, `EMPLOYEE`, `CODE` (QR kiosk), `RECEPCJA`, `KSIEGOWA`,
  `TECHNIK`. Use the capability helpers — `isManager`, `canFinance`,
  `canReservations`, `canCustomers`, `canExpenses`, `canOps`, `canShowCode`, etc.
  — rather than comparing role strings inline.
- `middleware.ts` is **edge-safe** (verifies the JWT with jose, no Prisma) and
  confines the `CODE` role to `/admin/kod`.

### CMS resource system (the central pattern)

Generic content types (rooms, gallery, videos, reviews, FAQ, pages, posts,
packages, vouchers, codes, etc.) are **config-driven**, not hand-written per type:

- `src/lib/resourceConfig.ts` — **shared, no server imports.** Declares each
  resource's form fields (`Field[]`), list columns, icon, labels. This is the
  source of truth for what the admin UI renders and what the API accepts.
- `src/lib/resources.server.ts` — maps each resource name → Prisma delegate,
  builds a Zod schema from the config (`buildSchema`), and whitelists fields
  (`pickFields`).
- `src/app/api/admin/[resource]/route.ts` + `[resource]/[id]/route.ts` —
  generic CRUD (GET/POST/PATCH/DELETE), manager-gated, with audit logging.

**To add a new CMS content type:** add the Prisma model, register it in both
`resourceConfig.ts` (UI/fields) and the `delegates` map in `resources.server.ts`,
then `db:push`. No new route file is needed.

Bilingual content uses paired `*Pl` / `*En` columns; read them with
`pick(obj, "name", locale)` from `src/lib/i18n.ts`. Many CMS rows carry
`published`/`order` columns and are listed `orderBy: { order: "asc" }`.

### Domain modules (`src/lib/`)

Business logic lives in focused modules consumed by API routes — e.g.
`scheduler.ts`/`payroll.ts`/`earnings.ts` (shifts & pay by day/night/weekend
rates), `slots.ts`/`reservations.ts`/`waitlist.ts` (booking), `payments.ts`
(Stripe + Przelewy24 behind one interface), `notify.ts` (Telegram + Resend
email + web push — all "safe", never throw), `clock.ts` (QR time tracking),
`inventory.ts`, `expenses.ts`, `customers.ts`, `bans.ts`, `leave.ts`,
`google.ts` (iCal/Calendar), `audit.ts`, `rateLimit.ts` (login lockout),
`seo.ts`, `report.ts`, `csv.ts`. `prisma.ts` exports the singleton client.

### API routes

- Next.js **route handlers** (`route.ts`). Validate input with **Zod**, gate with
  the auth helpers, return `NextResponse.json`.
- Admin endpoints under `/api/admin/*` require a manager session (or the specific
  capability). Public endpoints: `/api/booking`, `/api/contact`, `/api/voucher`,
  `/api/newsletter`, `/api/survey`, `/api/account`, `/api/pay/*`.
- Payment webhooks: `/api/pay/webhook/stripe`, `/api/pay/webhook/p24`.
- Cron (declared in `vercel.json`): `/api/cron/daily` (11:00) and
  `/api/cron/backup` (02:00); also `reminders`, `thankyou`. Protect with
  `CRON_SECRET`.

## Conventions

- **TypeScript strict mode** is on. `@/*` import alias.
- Match surrounding style: server logic in `lib/`, thin route handlers, Zod for
  all external input, capability helpers for authz.
- Keep new comments and user-facing copy **in Polish**.
- Styling: Tailwind + CSS custom properties in `src/app/globals.css` (gold
  `--gold #c9a84c`, navy/teal palette). Fonts: Cinzel Decorative / Cinzel /
  Raleway. Prefer the existing CSS variables over hard-coded colors.
- Uploads go through `src/app/api/admin/upload/route.ts` (Blob when
  `BLOB_READ_WRITE_TOKEN` is set, else local `public/uploads`).
- The admin panel is an installable **PWA** (`/panel.webmanifest`); panel layout
  is `force-dynamic`.

## Git workflow

- Active development branch for this task: **`claude/claude-md-docs-80qph8`**.
  Develop, commit, and push there; do not push to `main` without explicit
  permission. Do not open a PR unless asked.

## Reference docs

- `README.md` — feature overview + local setup (Polish).
- `DEPLOY.md` — Vercel + Neon + Blob deployment walkthrough (Polish).
- `docs/INSTRUKCJA-PANELU.md` — end-user panel manual (Polish).
</content>
</invoke>

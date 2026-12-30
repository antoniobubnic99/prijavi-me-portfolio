# prijave-app — job applications for Croatian public tenders, sent by post

Next.js 15 · TypeScript · Supabase (PostgreSQL) · Stripe

> **Archived portfolio project.** The hosted service was shut down in December 2026. This
> repository is a cleaned snapshot of its code, published without the original commit history.
> Contact details, analytics keys and marketing assets have been removed or replaced with placeholders.

Croatian public-sector job tenders published in *Narodne novine* and by the HZZ employment
service still require a **printed application sent by mail**. That means printing a CV, a
diploma, certificates and a cover letter, assembling them in the right order, and getting to a
post office during working hours.

This app removes that step. A candidate picks a tender, uploads their documents, pays online,
and the service assembles the application, prints it and mails it. Documents are encrypted and
deleted automatically after 30 days.

---

## Screenshots

All data shown is fictional and comes from [`supabase/seed.sql`](supabase/seed.sql). The interface is in Croatian.

| Home | Tender list |
|---|---|
| ![Home page](docs/screenshots/home.jpg) | ![Tender list with filters](docs/screenshots/contests.png) |
| **Upload documents and see the cost** | **Application status** |
| ![Document upload with cost estimate](docs/screenshots/apply.png) | ![Application timeline from payment to delivery](docs/screenshots/application-detail.png) |
| **My applications** | **Admin: print queue** |
| ![List of applications](docs/screenshots/applications.png) | ![Admin print queue](docs/screenshots/admin.png) |

## Features

- **Tender aggregation** — daily ingest from *Narodne novine* and HZZ, normalised into one
  searchable list with location, contract type and deadline
- **Application builder** — upload PDF/DOCX, automatic page counting and cost calculation,
  merge into a single correctly ordered document
- **Alerts** — saved searches that email a candidate when a matching tender appears
- **Payments & subscriptions** — Stripe checkout with idempotency keys, plan quotas enforced
  atomically in the database
- **B2B organisations** — shared accounts with invitations, seats and per-organisation quota
- **Admin panel** — tender review and correction, PDF job status, backfills, GDPR cleanup

## Tech stack

| Layer | Technology | Why |
|---|---|---|
| Framework | Next.js 15 (App Router), React 19 | Server components keep tender listings cheap to render and indexable |
| Language | TypeScript (strict) | Contracts between 40 API routes and generated database types |
| Database | Supabase / PostgreSQL | Row-level security keeps authorisation next to the data, not only in app code |
| Documents | pdf-lib, @pdf-lib/fontkit, mammoth | Merging PDFs and converting DOCX server-side, with Croatian diacritics intact |
| Payments | Stripe | Checkout, webhooks, subscription state |
| Ingest | cheerio | Scraping and normalising tender sources |
| Email | Resend | Alerts and transactional mail |
| Limits | Upstash Redis + @upstash/ratelimit | Abuse protection on public endpoints |
| Monitoring | Sentry | Client, server and edge instrumentation |
| Testing | Vitest | 74 unit tests over the money-, document- and security-critical paths |

## Architecture

```
Narodne novine / HZZ  ──scrape──►  /api/cron/*  ──►  contests
                                                        │
candidate ──► /contests ──► /contests/[id]/apply ──► upload + Stripe checkout
                                                        │
                                          pdf_build_jobs (async queue)
                                                        │
                                      merge → validate → print & mail
                                                        │
                                   GDPR cleanup cron deletes after 30 days
```

Long-running PDF work never blocks a request: checkout writes a job into `pdf_build_jobs`, a
cron route processes it, and the admin panel exposes job status and a retry path. Scheduled
work (ingest, alerts, GDPR cleanup, delivery tracking) runs as cron routes.

## Database

**30 hand-written migrations** in [`supabase/migrations/`](supabase/migrations) — no ORM
scaffolding. The ones worth reading:

| Migration | What it establishes |
|---|---|
| `001_schema.sql` | Core entities: contests, applications, documents, users |
| `002_rls.sql`, `015_rls_soft_delete.sql` | Row-level security, including correct behaviour for soft-deleted rows |
| `013_stripe_idempotency.sql` | Payment idempotency — a retried webhook cannot double-charge |
| `024_pdf_build_queue.sql`, `026_pdf_jobs_rls_unique.sql` | Async job queue with a uniqueness guard against duplicate builds |
| `025_atomic_quota.sql`, `030_org_plan_quota.sql` | Quota decrement in one atomic statement — no read-modify-write race |
| `028_org_stripe_and_pgcron.sql` | Scheduled database jobs for subscription reconciliation |
| `029_contests_izvor_link_unique.sql` | Deduplication of tenders arriving from two sources |
| `031_lock_sensitive_columns.sql` | Column-level grants, because RLS limits rows but not columns |

Generated types stay in sync via `npm run gen-types`.

## Testing & QA

```bash
npm test          # Vitest, single run
npm run test:watch
```

74 tests across seven suites, aimed at what breaks expensively:

- **`business-logic`** — application cost, HMAC invite tokens including tampered and malformed
  ones, DOCX structure validation
- **`pdf-validation`**, **`merge-pdf`** — magic-byte checks, page counts, merge correctness
- **`payment-idempotency`** — replayed Stripe webhooks, retry after a failed write, refunds
- **`nn-ingest`**, **`deadline`** — reading deadlines out of free-text tenders, closing on time
- **`security`** — cron authorisation, invite secret, safe JSON-LD output

The manual test plan, bug-report format and release regression checklist are in
[`docs/QA.md`](docs/QA.md).

## Running locally

```bash
git clone <repository-url>
cd <repository-folder>
npm install
cp .env.example .env.local     # fill in Supabase, Stripe, Resend and Upstash keys
npm run dev                    # http://localhost:3000
```

Database, with Docker and the [Supabase CLI](https://supabase.com/docs/guides/local-development):

```bash
npx supabase init
npx supabase start
npx supabase db reset          # applies all migrations and the fictional demo data
npx supabase status            # local URL and keys for .env.local
```

Demo logins are listed at the top of `supabase/seed.sql`. Use the seed on a local database only.

## Project status

Retired and no longer maintained. Known gaps if you run it yourself:

- `npm audit` still reports issues, some of which need a major upgrade (Next.js 16)
- rate limiting is skipped when Upstash is not configured
- the legal pages contain placeholders and are not legal advice

---

© Antonio Bubnić. Source-available for portfolio review — see [NOTICE.md](NOTICE.md).

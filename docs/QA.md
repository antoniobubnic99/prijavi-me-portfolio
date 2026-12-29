# QA — test plan, bug reports, release checklist

This document is the manual counterpart to the Vitest suite. Automated tests cover pure logic
(cost, PDF/DOCX validation, merging); everything below covers what only a human or a full
environment can verify: payments, mail delivery, authorisation across roles, and data handling
under GDPR rules.

---

## 1. Scope

**In scope**
- Tender discovery: listing, filtering, search, detail page
- Application flow: document upload → page count → cost → Stripe checkout → PDF build
- Alerts: creation, matching, email delivery
- Subscriptions and quota: plan limits, renewal, downgrade
- B2B: organisation creation, invitations, seat and quota sharing
- Admin: tender review, PDF job status, retry, backfills
- Data protection: encryption at rest, 30-day deletion

**Out of scope**
- Stripe's own payment processing (exercised in test mode only)
- The physical print-and-mail step performed after the PDF is produced
- Load and performance testing

## 2. Risk assessment

Priority follows cost of failure, not code size.

| # | Risk | Impact | Priority |
|---|---|---|---|
| R1 | Double charge on a retried webhook | Financial loss, refund handling, trust | **Critical** |
| R2 | Wrong or incomplete PDF mailed to an employer | Candidate misses a deadline — unrecoverable | **Critical** |
| R3 | User A can read user B's documents | Personal data breach, GDPR incident | **Critical** |
| R4 | Documents survive past 30 days | GDPR non-compliance | High |
| R5 | Quota bypass under concurrent requests | Revenue leak | High |
| R6 | Duplicate tender from two sources | Candidate applies twice, pays twice | High |
| R7 | Diacritics broken in the generated PDF | Application looks unprofessional | Medium |
| R8 | Alert email never sent | Missed tender, silent failure | Medium |

## 3. Test matrix

| ID | Area | Case | Precondition | Steps | Expected |
|---|---|---|---|---|---|
| T-01 | Upload | PDF accepted | Logged in, tender open | Upload a 3-page PDF | Page count = 3, cost recalculated |
| T-02 | Upload | DOCX accepted | — | Upload a valid .docx | Converted, page estimate shown |
| T-03 | Upload | Renamed executable rejected | — | Rename `.exe` → `.pdf`, upload | Rejected on magic bytes, clear message |
| T-04 | Cost | Zero pages | — | Remove all documents | Cost = 0, checkout disabled |
| T-05 | Payment | Successful checkout | Stripe test mode | Pay with `4242…` | Application → `paid`, job queued |
| T-06 | Payment | **Webhook replayed** (R1) | Completed payment | Re-send the same webhook event | Second event ignored, one charge, one job |
| T-07 | Payment | Card declined | — | Pay with a declining test card | No job created, application stays unpaid, user informed |
| T-08 | PDF | Order preserved (R2) | 3 documents in a set order | Build the PDF | Pages appear in the same order, total = sum |
| T-09 | PDF | Diacritics (R7) | Name with č, ć, š, đ, ž | Build the PDF | All characters render correctly |
| T-10 | PDF | Job retry | Job in `failed` | Admin → retry | Rebuild succeeds, no duplicate row |
| T-11 | Authz | **Cross-user document access** (R3) | Two accounts | Request user B's document id as user A | 403/404, nothing leaked in the body |
| T-12 | Authz | Admin route as normal user | Normal account | Open `/admin` | Redirected, no admin data fetched |
| T-13 | Quota | **Concurrent requests** (R5) | Plan with 1 remaining | Fire two applications simultaneously | Exactly one succeeds |
| T-14 | Subscription | Downgrade mid-cycle | Active higher plan | Downgrade | Quota adjusted per plan rules, never negative |
| T-15 | Alerts | Match and send (R8) | Alert matching a new tender | Run the ingest cron | Email delivered once, not repeated on the next run |
| T-16 | Ingest | **Duplicate tender** (R6) | Same tender in NN and HZZ | Run both ingests | One row — unique constraint on source link holds |
| T-17 | GDPR | 30-day deletion (R4) | Document older than 30 days | Run the cleanup cron | Row and stored file both gone |
| T-18 | B2B | Invitation | Organisation with a free seat | Invite, accept | Member joins, shares the organisation quota |
| T-19 | B2B | Tampered invite token | Valid invite | Alter one character of the HMAC | Rejected |
| T-20 | Limits | Rate limiting | — | Exceed the limit on a public endpoint | 429, service stays up for other users |

## 4. Bug report format

Every bug is filed with these fields. A report without steps and an environment goes back to
the reporter.

```
ID:          BUG-###
Title:       <what is wrong, in one line>
Severity:    Critical | High | Medium | Low
Environment: production | preview | local · browser/OS · date
Precondition:<account state, data required>
Steps:       1. …
             2. …
             3. …
Expected:    <what should happen, and why — spec or migration reference>
Actual:      <what happened, verbatim message, request id, Sentry link>
Evidence:    screenshot / log excerpt / failing SQL
Workaround:  <if any>
```

### Example — BUG-014

```
ID:          BUG-014
Title:       Retried Stripe webhook creates a second PDF job for the same application
Severity:    Critical
Environment: preview · Stripe test mode · 2026-06-11
Precondition:One paid application, event id evt_test_… delivered once
Steps:       1. Complete checkout for application #482
             2. Re-send evt_test_… from the Stripe dashboard
             3. Open admin → PDF job status
Expected:    One job for #482. The event id is recorded and repeats are ignored
             (013_stripe_idempotency.sql)
Actual:      Two rows in pdf_build_jobs, both built, application marked paid twice
Evidence:    SELECT id, application_id, created_at FROM pdf_build_jobs
             WHERE application_id = 482;  → 2 rows
Workaround:  Cancel the second job manually before the print step
```

### Example — BUG-021

```
ID:          BUG-021
Title:       Croatian diacritics render as blank boxes in the generated cover letter
Severity:    High
Environment: production · 2026-06-19
Precondition:Candidate name contains č, š and đ
Steps:       1. Build an application for a candidate named "Đurđica Škrlj"
             2. Download the produced PDF
Expected:    Name renders exactly as entered
Actual:      Đ, š and lj render as empty rectangles; surrounding text is fine
Evidence:    screenshot page 1; embedded font subset is missing Latin Extended-A
Workaround:  none — the application would be mailed with an unreadable name
```

### Example — BUG-027

```
ID:          BUG-027
Title:       Files of a deleted application are not removed after 30 days
Severity:    High
Environment: production · 2026-07-02
Precondition:Application soft-deleted 35 days ago
Steps:       1. Run the GDPR cleanup cron
             2. Query documents for that application, then list the storage bucket
Expected:    Rows and stored files both removed (008_documents_deleted_at.sql +
             015_rls_soft_delete.sql)
Actual:      Rows gone, files still present in storage
Evidence:    storage listing shows 4 orphaned objects
Workaround:  manual bucket cleanup
```

## 5. Release regression checklist

Run before every production deploy. Anything unchecked blocks the release.

- [ ] `npm test` green
- [ ] `npm run build` clean, no new TypeScript errors
- [ ] New migrations applied to staging **and** rolled forward without manual repair
- [ ] T-05, T-06, T-07 — payment path in Stripe test mode
- [ ] T-08, T-09 — PDF assembled in the right order, diacritics intact
- [ ] T-11, T-12 — authorisation checked with two accounts and one admin
- [ ] T-16 — ingest run twice, no duplicates
- [ ] T-17 — GDPR cleanup verified on a seeded old record
- [ ] Sentry shows no new error group in the first hour after deploy
- [ ] Cron routes reported success in their first scheduled window

## 6. Defect severity

| Severity | Definition | Response |
|---|---|---|
| Critical | Money, mailed applications, or personal data affected. No workaround | Block the release, hotfix |
| High | A main flow is broken, a workaround exists | Fix before the next release |
| Medium | Secondary functionality, or a visible fault in the printed output | Schedule |
| Low | Wording, minor layout, developer ergonomics | Backlog |

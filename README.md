# Bantay Kanal

**Bantay Kanal** ("drain watch") is a web app for reporting and tracking clogged drains and
illegal dumping in a Philippine barangay. Residents send a photo, a GPS pin or landmark, and
answer a few quick questions. An AI image model checks the photo, rules set the urgency,
and barangay officials verify, schedule the cleanup, and close the case with an after photo.
Anyone can follow a report with its tracking code.

IT 415 Final Project, Davao del Norte State College, Institute of Computing.

## The problem

Barangays usually learn about clogged drains and dumping through walk-ins, phone calls or
social media posts. These reports have no photo, no exact location and no record, so urgent
cases are not prioritized, residents never hear back, and nobody can see where dumping keeps
happening. Bantay Kanal turns each report into a case that can be tracked from photo to cleanup.

## Users

| Role | How they get an account | What they do |
|---|---|---|
| Resident | Signs up on the site | Sends reports, follows them, deletes a report before it is verified, rates the cleanup |
| Barangay official | Created by the admin | Verifies or corrects reports, schedules cleanups, uploads after photos, prints formal reports, views the hotspot map |
| Barangay admin | Promoted in the database (see setup) | Everything an official does, plus manages accounts, deletes any report, generates weekly summaries |
| Anyone | No account | Checks a report's status with its tracking code |

## Core features

- **Photo report**: camera upload (compressed in the phone's browser to under 1 MB), GPS pin with a landmark fallback, purok, checklist questions, note.
- **AI photo check**: an image model (CLIP) suggests the waste type and flags photos that do not show waste. It runs in the official's browser, so there is no API cost. Officials always confirm or correct it.
- **Rules-based triage**: the resident's answers set an urgency from 1 to 5 and a flood risk ([lib/triage/index.ts](lib/triage/index.ts)).
- **Tracking code and timeline**: every report gets a code like `BK-7F3K2Q`. The public tracking page shows only the status timeline.
- **Official dashboard**: sorted by urgency, filters for status, purok and category, overdue highlighting.
- **Case workflow**: Submitted → Verified → Scheduled → Cleared (or Rejected with a reason). Every step is logged in the timeline.
- **Formal report**: filled from an English or Filipino template when a report is verified. Officials can edit and print it.
- **Hotspot map**: OpenStreetMap with grouped pins. Spots with 3 or more reports in 30 days are highlighted.
- **Weekly summary**: database counts of hotspots, open and overdue cases, response times and AI accuracy, filled into a one-page template for the barangay session.
- **Accounts**: the admin creates official accounts, edits them, and deactivates or reactivates them.

### Where AI is (and is not) used inside the app

| Feature | How it works |
|---|---|
| Waste type and "is this waste?" | **AI**: OpenAI CLIP (`Xenova/clip-vit-base-patch32`) zero-shot image classification with Transformers.js, run in a Web Worker in the official's browser. Labels are in [lib/ai/labels.ts](lib/ai/labels.ts). |
| Urgency and flood risk | Fixed rules ([lib/triage/index.ts](lib/triage/index.ts)) |
| Formal report text | Template ([lib/templates/formal-report.ts](lib/templates/formal-report.ts)) |
| Weekly summary text | Template filled with database counts ([lib/templates/weekly-summary.ts](lib/templates/weekly-summary.ts)) |

Every AI or rules result is shown as a suggestion until an official verifies it. Each time an
official changes the AI category or the rules' urgency, the change is logged in
`triage_corrections`, and the weekly summary reports the match rate.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 16 (App Router, TypeScript, Server Components and Server Actions), Tailwind CSS 4 |
| Backend / database | Supabase: PostgreSQL, Auth (email and password), Storage (private bucket), Row Level Security |
| AI | Transformers.js running CLIP in the browser (free, no API key) |
| Maps | Leaflet with react-leaflet and OpenStreetMap tiles |
| Validation and tests | zod, Vitest, PGlite (database and RLS tests) |
| Hosting and version control | Vercel and GitHub |

## Data model

Seven related tables, defined in [supabase/migrations/20261205000000_init.sql](supabase/migrations/20261205000000_init.sql):

| Table | What it holds | Key relationships |
|---|---|---|
| `profiles` | Name, role (`resident`/`official`/`admin`), purok, mobile, active flag | `id` → `auth.users.id` |
| `reports` | Photo path, location, checklist answers, AI result, triage result, verified category and urgency, formal report, status, tracking code | `reporter_id` → `profiles`, `verified_by` → `profiles` |
| `report_status_history` | One row per status change (the timeline) | `report_id` → `reports`, `changed_by` → `profiles` |
| `cleanups` | Schedule date, crew, after photo, cleared time (one per report) | `report_id` → `reports` (unique), `assigned_by` → `profiles` |
| `ratings` | Resident's 1–5 rating and comment (one per report) | `report_id` → `reports` (unique), `resident_id` → `profiles` |
| `triage_corrections` | Each time an official changed the AI category or the rules' urgency | `report_id` → `reports`, `corrected_by` → `profiles` |
| `weekly_summaries` | Saved weekly summary text and the raw counts | `generated_by` → `profiles` |

**Security** (all enforced in the database, not only in the app):
- Row Level Security is on for every table. Residents see only their own reports. Officials and admins see all of them.
- A trigger gives every sign-up the `resident` role. Users can never change their own role or active status.
- Another trigger blocks a resident's 6th report within 24 hours and clears any official-only fields a resident tries to set.
- The public tracking function `track_report(code)` returns only the status timeline.
- Photos are in a private bucket and shown with signed URLs that expire after 1 hour.
- The service role key is used only on the server, to create official accounts.

Each RLS policy has a one-line comment explaining it in the migration file.

## Run locally

### 1. Create a Supabase project
1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor**, paste the whole of `supabase/migrations/20261205000000_init.sql`, and run it. This creates the tables, policies and the `report-photos` bucket.
3. For quick testing, go to **Authentication → Sign In / Providers → Email** and turn off **Confirm email**. If you leave it on, new residents must click the link in the email first.
4. Go to **Authentication → URL Configuration**. Set **Site URL** to `http://localhost:3000` and add `http://localhost:3000/auth/callback` to the Redirect URLs.

### 2. Configure and start the app
```bash
npm install
cp .env.example .env.local     # then fill in the values (see below)
npm run dev
```
Open http://localhost:3000.

### 3. Create the first admin
1. Sign up in the app as a normal resident, using the admin's email.
2. In the Supabase SQL Editor, run:
   ```sql
   update public.profiles set role = 'admin'
   where id = (select id from auth.users where email = 'admin@example.com');
   ```
3. Log out and log in again. The admin can now create official accounts at **Officials**.

### 4. (Optional) Sample data
Sign up at least one resident, then run `supabase/seed.sql` in the SQL Editor. It adds 8 sample reports in every status around Panabo City. Their photos do not exist, so they show "Photo unavailable".

## Environment variables

| Name | Where it is used | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | browser and server | Supabase project URL (Project Settings → API) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | browser and server | Public anon/publishable key. RLS protects the data. |
| `NEXT_PUBLIC_SITE_URL` | server | Base URL of the site, used in the email confirmation link |
| `NEXT_PUBLIC_BARANGAY_NAME` | browser and server | Barangay name used in formal reports and summaries |
| `SUPABASE_SERVICE_ROLE_KEY` | **server only** | Lets the admin create official accounts. Never prefix it with `NEXT_PUBLIC_`. |

No AI API key is needed.

## Deploy to Vercel

1. Push the repository to GitHub. `main` is production and `dev` is for team testing.
2. In Vercel, choose **Add New → Project**, import the GitHub repository, and keep the Next.js defaults.
3. Under **Settings → Environment Variables**, add all five variables above for Production and Preview. Set `NEXT_PUBLIC_SITE_URL` to your Vercel URL, e.g. `https://bantay-kanal.vercel.app`.
4. Deploy. Every push to `main` redeploys production, and every pull request gets a preview link.
5. In Supabase **Authentication → URL Configuration**, set the Site URL to the Vercel URL and add `https://<your-app>.vercel.app/auth/callback` to the Redirect URLs.
6. If a deployment breaks, use Vercel's **Instant Rollback** to go back to the last working version.

## Testing

```bash
npm test          # Vitest: triage rules, AI score logic, templates, weekly stats, map grouping
npm run test:db   # Runs the real migration in PGlite and checks 22 RLS / trigger rules
npm run lint
npm run build
```

There is a manual test checklist for each role in [docs/testing.md](docs/testing.md).

## Project structure

```
app/                      pages (App Router)
  report/new, my-reports, track          resident and public pages
  dashboard, dashboard/reports/[id], dashboard/map   official pages
  admin/users, admin/summaries           admin pages
components/               UI components (ui/, reports/, dashboard/, admin/, map/, ai/)
lib/
  supabase/               browser, server, admin and proxy Supabase clients
  auth/                   session helpers, route rules, login/sign-up actions
  reports/                server actions for residents, officials and AI results
  admin/                  server actions for accounts, deletion and summaries
  ai/                     CLIP labels, Web Worker, React hook, score logic
  triage/                 urgency rules
  templates/              formal report and weekly summary templates
  summary/, map/          weekly stats and hotspot grouping
proxy.ts                  refreshes the session and guards routes by role
supabase/                 migration and seed data
scripts/test-db.mjs       database and RLS tests (PGlite)
docs/                     phase prompts, testing checklist, AI prompt log
```

## AI-assisted development

This project was built with help from AI coding tools (Claude Code). The prompts, what each
was for, and the team's review of the output are recorded in
[docs/ai-prompt-log.md](docs/ai-prompt-log.md).

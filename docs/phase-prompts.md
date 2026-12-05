# Bantay Kanal — Phase Prompts (free in-browser AI version)

Send these to Claude Code one at a time, in order. After each phase: test it, read what
changed, commit on a feature branch, open a PR into `dev`, and log the prompt as an AI
prompt record (prompt, purpose, tool, evaluation, what you changed).

### Phase 1 — Scaffold
```
Read CLAUDE.md. Phase 1: scaffold the project.
Set up Next.js (App Router, TypeScript, Tailwind), @supabase/ssr with separate browser
and server clients in lib/supabase/, a middleware that refreshes the session, a basic
layout with a responsive navbar, and placeholder pages: / (landing), /login, /signup,
/report/new, /my-reports, /track, /dashboard, /dashboard/map, /admin/users,
/admin/summaries. Create .env.example with every variable the app will need and a
README skeleton (what it does, how to run locally, env vars). No database work yet.
```

### Phase 2 — Database, RLS, Storage
```
Phase 2: write the Supabase migration in supabase/migrations/ for every table in
CLAUDE.md, with foreign keys, check constraints, indexes on reports(status),
reports(created_at), reports(reporter_id), the updated_at trigger, the auth.users ->
profiles trigger, the role helper function, the public track_report(code) function,
all RLS policies for resident/official/admin, and the private report-photos storage
bucket with its storage policies. Also write a seed.sql with sample reports for
testing. Explain each RLS policy in one line in a comment above it so I can explain it
in my presentation.
```

### Phase 3 — Authentication
```
Phase 3: build sign up (residents only: full name, purok, contact number, email,
password), login, and logout. After login, redirect by role: resident -> /my-reports,
official/admin -> /dashboard. Protect routes in middleware by role and block
deactivated users. Show clear error messages for wrong password, existing email, etc.
```

### Phase 4 — Resident reporting and tracking
```
Phase 4: build the resident side.
1) /report/new: photo upload (compress client-side to under 1 MB), GPS pin using the
   browser geolocation API with a landmark text fallback, purok, note, category, and the
   checklist (blockage, water pooling, pile size, near waterway, privacy flag). Submit
   through a server action that validates with zod, enforces the 5-per-24h limit,
   uploads the photo, creates the report with a tracking code, and writes the first
   report_status_history row. Leave auto_urgency empty (triage comes in phase 5).
2) /my-reports: list own reports with status badges and a status timeline per report.
3) /track: public lookup by tracking code using track_report(); shows only the status
   timeline. Works without logging in.
4) Delete: a resident can delete their own report only while status is 'submitted',
   with a confirmation dialog; also delete the photo from storage.
5) Rating: once a report is 'cleared', the resident can rate it 1-5 with a comment.
```

### Phase 5 — AI image classification, auto-triage, and report templates
```
Phase 5: add the AI classifier, rules-based auto-triage, and templates.
1) lib/ai/: zero-shot image classification with Transformers.js and
   Xenova/clip-vit-base-patch32, running in a Web Worker, client-only. Put the candidate
   labels and their category mapping in lib/ai/labels.ts. Export a React hook or
   component that takes a signed photo URL and returns { ai_category, ai_is_waste,
   ai_confidence, ai_scores }, with loading ("Loading AI model…" on first use) and
   error states. Add a server action (official/admin only, zod-validated) that saves the
   result and sets ai_status, ai_model, ai_checked_at. On failure, save ai_status =
   'failed'. Do not wire it into the dashboard yet beyond a small test component.
2) lib/triage/: a pure function that takes reported_category and the checklist answers
   and returns { urgency 1-5, flood_risk, reason } using the rules in CLAUDE.md. Call it
   in the submit action and save the result. Add unit tests (vitest) covering each rule.
3) lib/templates/: formal report templates in English and Filipino with placeholders,
   and a fill function. Show me the labels and templates so I can include them in my
   documentation.
```

### Phase 6 — Official case management dashboard
```
Phase 6: build /dashboard for officials and admin. Table/cards of reports sorted by
urgency then date, with filters for status, purok, and category, and an
"AI-suggested — verify" badge on unverified values. Report detail page: before photo,
map pin, checklist answers, triage reason, and the AI panel: if ai_status is 'pending',
run the classifier from phase 5 automatically and save the result; show the AI category,
confidence, top label scores, and a warning if the photo may not show waste; allow
"Re-run AI". Actions: verify (confirm or correct category and urgency, prefilled from
the AI category and the rules' urgency; log each change in triage_corrections with its
source; fill the formal report template), edit and print the formal report, schedule cleanup (date + crew -> creates
cleanups row), mark cleared (upload after photo, sets cleared_at), or reject with a
reason. Every status change writes a report_status_history row with changed_by. Use
toasts for success and errors.
```

### Phase 7 — Admin: users, delete, weekly summary
```
Phase 7: build the admin pages.
1) /admin/users: list officials, create an official account (server route with service
   role key), edit name/purok/contact, and deactivate/reactivate. Admin cannot
   deactivate themselves.
2) Admin can delete any report from the report detail page (confirm dialog, cascades,
   removes photos from storage).
3) /admin/summaries: a "Generate weekly summary" button that gathers the past 7 days
   (counts by status and category, top 3 purok/landmark hotspots, overdue items =
   verified or scheduled for more than 3 days, AI category match rate and rules urgency
   match rate from triage_corrections) and fills the weekly summary template. Save it in
   weekly_summaries with the raw stats; list past summaries; allow view, print, delete.
```

### Phase 8 — Hotspot map
```
Phase 8: build /dashboard/map with react-leaflet and OpenStreetMap tiles (client-only
dynamic import). Show report pins colored by status, clustered by location, with a
popup showing category, urgency, date, and a link to the report. Add filters for date
range and category, and highlight spots with 3 or more reports in the last 30 days.
```

### Phase 9 — Polish, testing, deployment
```
Phase 9: final pass. Check every page on a 360px-wide screen and fix layout issues.
Make sure every form has loading, success, and error states. Add empty states. Run
the production build and fix all TypeScript and lint errors. Write a short manual test
checklist (one per role) in docs/testing.md. Finish the README: problem, users, core
features, data model with a short table description, local setup, env vars, and
deployment notes for Vercel. List every env var I must set in the Vercel dashboard.
```

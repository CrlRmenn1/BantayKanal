# Bantay Kanal — Project Context

## What this is
Bantay Kanal is a web app for a Philippine barangay to report and track clogged drains
and illegal dumping. Residents submit a photo, GPS pin or landmark, a short note, and
answer a few quick checklist questions. A free AI image model (CLIP, run in the browser
with Transformers.js) classifies each photo by waste type and flags photos that do not
show waste. A rules-based auto-triage assigns an urgency and flood risk, and the system
fills ready-made templates for the formal report and the weekly summary. Barangay officials verify, schedule cleanup, and close the case with an
after photo. A hotspot map and a weekly summary show repeat dumping spots.

This is a school final project (IT 415). It must clearly demonstrate: authentication,
3+ related tables with foreign keys, Row Level Security, full CRUD from the app's own UI,
a responsive UI with success/error feedback, and a working Vercel deployment.

## Stack (do not substitute)
- Next.js (App Router, TypeScript), Tailwind CSS
- Supabase: Postgres, Auth (email + password), Storage, Row Level Security
- @supabase/ssr for server/client Supabase clients
- zod for validating form input
- react-leaflet + OpenStreetMap tiles for the map (client-only, dynamic import with ssr: false)
- Deployed on Vercel from GitHub
- @huggingface/transformers (Transformers.js) with the free model
  `Xenova/clip-vit-base-patch32` for zero-shot image classification, run client-side
  in a Web Worker on the officials' dashboard only
- NO paid APIs and no API keys for AI. Triage rules and templates are deterministic code.

## Roles
- resident: signs up themselves. Submits reports, tracks own reports, deletes own report
  while still "submitted", rates a cleared report.
- official: account created by admin. Views all reports, verifies/corrects category and
  urgency, edits the formal report, schedules cleanup, marks cleared with after photo.
- admin: everything officials can do, plus manage official accounts (create, edit,
  deactivate), delete any report, generate weekly summaries.
- public (no login): can look up a report by tracking code and see ONLY its status
  timeline (status, dates, category, purok). No photo, note, or reporter details.

## Data model (Postgres, in supabase/migrations/)
- profiles: id (uuid, PK, FK -> auth.users on delete cascade), full_name, role
  ('resident' | 'official' | 'admin', default 'resident'), purok, contact_number,
  is_active (bool, default true), created_at
- reports: id, tracking_code (unique, short human-readable e.g. BK-7F3K2Q),
  reporter_id (FK profiles), photo_path, latitude, longitude, landmark, purok, note,
  -- resident's checklist answers:
  reported_category ('clogged_drain'|'illegal_dumping'|'overflowing_bin'|'waterway_trash'|'other'),
  blockage ('none'|'partial'|'full'), water_pooling (bool), pile_size ('small'|'medium'|'large'),
  near_waterway (bool), privacy_flag (bool: photo shows faces or plate numbers),
  -- AI image classification (written when an official opens the report):
  ai_category (same values as reported_category), ai_is_waste (bool), ai_confidence
  (0-1), ai_scores (jsonb: label -> score), ai_model (text), ai_status
  ('pending'|'done'|'failed'), ai_checked_at,
  -- auto-triage (computed by lib/triage):
  auto_urgency (1-5), flood_risk ('low'|'medium'|'high'), triage_reason (text),
  -- official's verified values:
  category, urgency, draft_report (text, filled from template, editable by officials),
  report_language ('en'|'fil'),
  status ('submitted'|'verified'|'scheduled'|'cleared'|'rejected'), created_at, updated_at
- report_status_history: id, report_id (FK reports, cascade), status, changed_by
  (FK profiles), note, created_at
- triage_corrections: id, report_id (FK reports, cascade), field ('category'|'urgency'),
  source ('ai'|'rules'), auto_value, official_value, corrected_by (FK profiles), created_at
  (measures how often the AI category and the rules' urgency match the official —
  proposal Goal 2)
- cleanups: id, report_id (FK reports, unique, cascade), scheduled_date, crew,
  after_photo_path, cleared_at, assigned_by (FK profiles)
- ratings: id, report_id (FK reports, unique, cascade), resident_id (FK profiles),
  score (1-5), comment, created_at
- weekly_summaries: id, week_start, week_end, content, stats (jsonb), generated_by
  (FK profiles), created_at

## AI image classification (lib/ai/)
- Zero-shot image classification with CLIP via Transformers.js. Free, no API key, no
  server cost. The model (~90 MB) downloads once and is cached by the browser.
- Runs only on the officials' report detail page (not on residents' phones), inside a
  Web Worker so the UI does not freeze. Load with a dynamic import, client-only.
- Candidate labels live in lib/ai/labels.ts so they can be shown in documentation, e.g.
  "a photo of a clogged street drain" -> clogged_drain,
  "a photo of garbage illegally dumped on the roadside" -> illegal_dumping,
  "a photo of an overflowing trash bin" -> overflowing_bin,
  "a photo of trash floating in a river or canal" -> waterway_trash,
  plus non-waste labels (e.g. "a selfie of a person", "a clean street",
  "a photo of food", "a screenshot") -> ai_is_waste = false.
- The result is saved through a server action (official/admin only, validated with zod).
- AI output is always shown as "AI-suggested — verify". The AI never changes status;
  only an official can verify or reject. If ai_is_waste is false, show a warning that
  suggests rejecting, but the official decides.
- If the model fails to load or run, set ai_status = 'failed' and the official
  classifies manually. AI failure must never block anything.
- Be honest in UI and docs: this is an image classifier, not a text-writing AI. The formal
  report and weekly summary come from templates.

## Auto-triage rules (lib/triage/)
- Pure TypeScript functions, no network calls, fully unit-testable.
- Input: reported_category + checklist answers. Output: { urgency 1-5, flood_risk, reason }.
- Example rules (keep them in one readable table/function so they can be explained):
  - full blockage + water pooling -> urgency 5, flood_risk high
  - full blockage, or partial blockage + near waterway -> 4, high
  - partial blockage, or large pile near waterway -> 3, medium
  - medium/large pile, no drain nearby -> 2, low
  - small litter, no drain nearby -> 1, low
- triage_reason is a one-sentence plain explanation of which rule fired.
- Shown as "Auto-triage — verify" until an official confirms. Officials can change the
  category and urgency; each change from the AI category or the rules' urgency writes a
  triage_corrections row.

## Templates (lib/templates/)
- Formal report: English and Filipino templates with placeholders
  {barangay} {code} {date} {location} {category} {urgency} {flood_risk} {note}.
  Filled automatically when an official verifies the report; officials can edit and print.
- Weekly summary: built from SQL aggregates (counts by status and category, top 3
  purok/landmark hotspots, overdue items) and rendered into a fixed template.
  Only numbers from the database are used.
- Keep every template in its own file so it can be shown in documentation.

## Security rules (non-negotiable)
- RLS enabled on every table. Use a SECURITY DEFINER helper (e.g. public.current_role())
  to check roles inside policies without recursion.
- Residents can only read/insert their own reports; officials/admin can read all.
- Public tracking goes through a SECURITY DEFINER function (e.g. public.track_report(code))
  that returns only safe columns — never open the reports table to anon.
- Residents can NEVER change their own role or is_active.
- New sign-ups get a profiles row via a trigger on auth.users, always role 'resident'.
- Official accounts are created by admin through a server route using the service role
  key (supabase.auth.admin.createUser).
- SUPABASE_SERVICE_ROLE_KEY is server-only. Never import it into client components,
  never prefix with NEXT_PUBLIC_.
- Storage bucket `report-photos` is PRIVATE. Path: {user_id}/{report_id}/before.jpg and
  after.jpg. Display with signed URLs.
- Rate limit: max 5 reports per resident per 24 hours, enforced server-side.
- Deactivated users (is_active = false) are blocked by the proxy (proxy.ts; Next.js 16 renamed middleware to proxy).

## Implementation notes (build status: phases 1–9 done)
- Next.js 16: route guard lives in `proxy.ts`; read the bundled docs in node_modules/next/dist/docs before using new APIs.
- Server Components must not call functions exported from "use client" files (use `components/ui/button-styles.ts` for `buttonClass`).
- Tests: `npm test` (Vitest), `npm run test:db` (PGlite runs the migration and checks RLS).

## Working rules for Claude Code
- Work only on the phase I give you. Do not build ahead.
- At the end of each phase: list files changed, explain how to test it manually,
  and suggest a specific commit message. Do not commit or push yourself.
- Prefer small reusable components. Show loading, success, and error states for every form.
- Keep the UI mobile-first: residents use basic Android phones.
- If something in these rules conflicts with my request, ask me instead of guessing.

# Bantay Kanal

Bantay Kanal ("drain watch") is a web app for reporting and tracking clogged drains and
illegal dumping in a Philippine barangay. Residents send a photo and location, officials
verify and schedule cleanups, and everyone can follow the case with a tracking code.

> Full documentation is written at the end of the build (Phase 9).

## Run locally

```bash
npm install
cp .env.example .env.local   # then fill in the values
npm run dev
```

Open http://localhost:3000.

## Environment variables

| Name | Where | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | browser + server | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | browser + server | Public anon key (RLS applies) |
| `NEXT_PUBLIC_SITE_URL` | browser + server | Base URL of the site |
| `NEXT_PUBLIC_BARANGAY_NAME` | browser + server | Barangay name used in reports |
| `SUPABASE_SERVICE_ROLE_KEY` | server only | Admin tasks (create official accounts) |

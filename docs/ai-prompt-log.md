# Bantay Kanal — AI-Assisted Development Log (draft)

The IT 415 guidelines ask for at least 6 prompt records across the project, with at least one
each for **scaffolding**, **frontend**, **backend/database**, and **debugging/refactoring**. Each
record needs the prompt, its purpose, the AI tool, **your evaluation** (correct / partially correct /
incorrect, and why), and **what you changed** before using the output.

This draft records the prompts that were actually used. The tool, prompt and purpose are filled in.
**The evaluation and "what we changed" columns must be written by the team** after you test each
part yourselves. They are your judgement, so they are left blank on purpose.

The guidelines also require **ChatGPT** plus Claude Code or Codex. Add your ChatGPT prompts as more records.

---

## Record 1 — Planning the build prompts
- **Phase:** Planning / scaffolding
- **Tool:** Claude (claude.ai web chat)
- **Prompt:** *(paste the message you sent to Claude on the web asking it to write the Claude Code prompts, using the guidelines and the proposal as input)*
- **Purpose:** Turn the approved proposal and the final-project guidelines into a `CLAUDE.md` project context and nine phase prompts.
- **Output:** `Bantay-Kanal-Claude-Code-Prompts.md` (now [docs/phase-prompts.md](phase-prompts.md) and [CLAUDE.md](../CLAUDE.md)).
- **Evaluation:** _(team)_
- **What we changed:** _(team)_ For example: Claude Code found mismatches with the proposal (AI model, resident accounts vs. public tracking, rate limit, missing `waterway_trash`) and we decided how to handle each.

## Record 2 — Checking the prompts against the proposal
- **Phase:** Planning
- **Tool:** Claude Code
- **Prompt:** "hi. im working on a subject. now, i asked claude web to make me prompt for you. those attached files are a reference for you. And the md is the prompt" (with the guidelines PDF, the proposal PDF and the prompt file attached)
- **Purpose:** Have Claude Code read all three documents and point out where the prompt plan differs from the approved proposal before building.
- **Evaluation:** _(team)_
- **What we changed:** _(team)_

## Record 3 — Removing the paid AI API
- **Phase:** Design / backend
- **Tool:** Claude Code
- **Prompt:** "but i cant put claude API since it will cost me. so, we just make a ready to fill template that the system will fill based on the needed informations."
- **Purpose:** Replace the paid Claude API with rules-based triage and fill-in templates for the formal report and the weekly summary.
- **Evaluation:** _(team)_
- **What we changed:** _(team)_

## Record 4 — Adding a free AI image classifier
- **Phase:** Design / frontend
- **Tool:** Claude Code
- **Prompt:** "ok go with option 1, add it" (option 1 = free AI running in the browser with Transformers.js and CLIP)
- **Purpose:** Keep genuine AI in the app at no cost: classify report photos in the official's browser.
- **Evaluation:** _(team)_
- **What we changed:** _(team)_

## Record 5 — Building the system (Phases 1–9)
- **Phase:** Scaffolding, frontend, backend/database
- **Tool:** Claude Code
- **Prompt:** "cant you just do the whole system by what context you have?" Claude Code then followed the phase prompts in [docs/phase-prompts.md](phase-prompts.md) one phase at a time, with one Git branch and commit per phase.
- **Purpose:** Build the app phase by phase:
  1. Scaffold (`feature/scaffold`)
  2. Database, RLS and storage (`feature/database`)
  3. Authentication (`feature/auth`)
  4. Resident reporting and tracking (`feature/resident-reports`)
  5. AI classifier, triage and templates (`feature/ai-triage`)
  6. Official dashboard (`feature/dashboard`)
  7. Admin pages (`feature/admin`)
  8. Hotspot map (`feature/hotspot-map`)
  9. Polish and documentation (`fix/polish`)
- **Evaluation:** _(team)_ Test each phase with [testing.md](testing.md) and note what worked and what did not.
- **What we changed:** _(team)_

> Tip: split Record 5 into one record per phase (scaffolding = Phase 1, backend/database = Phase 2,
> frontend = Phase 4 or 6). The prompt for each phase is in [docs/phase-prompts.md](phase-prompts.md).

## Record 6 — Debugging found during the build
- **Phase:** Debugging / refactoring
- **Tool:** Claude Code
- **Prompt:** Part of the same session as Record 5. These problems were found by running the tests and the build, then fixed:
  1. **RLS gap:** the database test found that a *deactivated* resident could still read their own reports. The `reports: read own` policy now also requires an active account.
  2. **Server/client bug:** `buttonClass()` was imported from a `"use client"` file into Server Components. That passes the build but fails when the page renders. It moved to a plain module (`components/ui/button-styles.ts`).
  3. **React purity lint error:** `Date.now()` was called during render in the schedule form. Today's date is now passed in from the server.
  4. **Next.js private folders:** temporary test routes named `__ai-check` returned 404, because folders starting with `_` are private in the App Router.
  5. **Flaky test runner:** Vitest 5 sometimes failed on its first run. The fix was disabling its experimental file cache, then switching to Vitest 4.
- **Purpose:** Find and fix defects before deployment.
- **Evaluation:** _(team)_
- **What we changed:** _(team)_

---

## More records to add as you go
- The first time you run the app against your real Supabase project, record any errors and the prompt you used to fix them.
- Deployment to Vercel (environment variables, the Supabase redirect URL).
- Any ChatGPT prompts (required by the guidelines).

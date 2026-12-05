# Bantay Kanal — Testing

## Automated tests

| Command | What it checks |
|---|---|
| `npm test` | Vitest unit tests: triage rules (R1–R9), AI score interpretation, formal report and weekly summary templates, weekly statistics, dashboard sorting and overdue logic, and hotspot grouping |
| `npm run test:db` | Runs the real migration and seed in PGlite (Postgres in WebAssembly) and checks 22 database rules. Examples: residents see only their own reports, no one can make themselves admin, the 6th report in 24 hours is blocked, the public tracking function works without login, and storage folders are protected. |
| `npm run lint` | ESLint (Next.js rules) |
| `npm run build` | Production build and TypeScript check |

Known issue: once in a while the first `npm test` run after creating new files reports "no tests" with
`Cannot read properties of undefined (reading 'config')`. Running it again passes. It seems to come from
the test runner's startup on Windows, not from the app code.

## Manual test checklist

Use two browsers (or one normal and one private window) so you can be logged in as two roles at once.
Test the resident steps on an Android phone, or in Chrome DevTools with a 360 px wide device.

### Visitor (not logged in)
- [ ] The home page loads and the menu button opens and closes on a phone.
- [ ] Opening `/dashboard`, `/admin/users`, `/report/new` or `/my-reports` redirects to the login page.
- [ ] `/track` with a valid code shows the status, purok, category and timeline, but no photo, note or name.
- [ ] `/track` with `BK-AAAAAA` shows "No report found", and with `hello` shows the code format hint.

### Resident
- [ ] Sign up with a wrong mobile format, mismatched passwords, or an existing email. Each shows a clear error.
- [ ] Sign up correctly. You land on My reports (or see "check your email" if email confirmation is on).
- [ ] Log in with a wrong password. It shows "Wrong email or password."
- [ ] New report: send without a photo. It shows "A photo is required."
- [ ] New report: add a large phone photo. It shows the compressed size (under 1 MB).
- [ ] Tap "Use my current location" and allow it. The coordinates appear. Deny it and you are told to type a landmark.
- [ ] Send a report with neither GPS nor a landmark. It shows an error on the landmark field.
- [ ] Send a valid report. A tracking code appears, and the report is on My reports with the status "Submitted".
- [ ] Send 5 reports, then a 6th. The 6th is refused with the 24-hour limit message.
- [ ] Delete a submitted report. A confirmation appears, then the report and its photo are removed.
- [ ] A verified report has no Delete button.
- [ ] After an official clears a report, rate it 1–5 with a comment, then edit the rating and remove it.
- [ ] Opening `/dashboard` as a resident sends you back to My reports.

### Official
- [ ] Log in. You land on the Dashboard. The counters and the "Overdue" highlight are visible.
- [ ] Filter by status, purok, category and tracking code, then use "Clear filters".
- [ ] Open a new report. The AI check runs (the first time it shows "Loading the AI model…") and shows a waste type with score bars.
- [ ] Open a report whose photo is not waste (for example a selfie). The AI shows the "may not show waste" warning.
- [ ] Verify the report after changing the category or urgency. The status becomes Verified, the formal report draft appears, and the change is saved in `triage_corrections`.
- [ ] Edit the formal report and save it, use "Rebuild in Filipino", and use Print / PDF.
- [ ] Schedule a cleanup with a past date. It is refused. Then schedule with a valid date and crew.
- [ ] Reschedule using "Change schedule".
- [ ] Mark as cleared without a photo. The button stays disabled. Mark it with an after photo. The status becomes Cleared, and the resident sees the after photo.
- [ ] Reject a report with a reason. The resident sees the reason on My reports and on /track.
- [ ] Hotspot map: pins are coloured by status, nearby reports are grouped, and 3+ reports at one spot appear in red under Hotspots. Popups link to the reports.
- [ ] Opening `/admin/users` as an official redirects to the dashboard.

### Admin
- [ ] Create an official account. Log in with it in another browser, and it lands on the Dashboard.
- [ ] Creating an account with an existing email shows an error.
- [ ] Edit an official's name, purok and mobile number.
- [ ] Deactivate the official. Their next page load signs them out with the "deactivated" message, and they cannot log in. Reactivate them.
- [ ] Your own account has no Deactivate button.
- [ ] Delete a report from its detail page. It disappears from the dashboard and its photos are removed from Storage.
- [ ] Generate a weekly summary. It lists counts, hotspots, overdue cases and match rates. Print it, then delete it.

### Responsive check (360 px)
- [ ] Home, Login, Sign up, Track, New report, My reports, Dashboard (cards), Report detail, Map, Accounts and Summaries all have no sideways scrolling.

Home, Login, Sign up, Track and the New report form were checked at 360 px in Edge (with Playwright) during development. The AI photo check was run in Edge on four sample photos: river trash, a garbage dump, an overgrown ditch with no garbage, and a monkey selfie. Results: river → waterway trash (83%); dump → illegal dumping (77%); ditch → may not be waste; selfie → not waste (98%).

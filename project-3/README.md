# Coffee Chat CRM

Full Stack DeCal (CS 198-099), Fall 2026, Project 3 (Final Project). Built by Hendrik Ortega.

A recruiting CRM for students networking into PE, consulting, IB and data science internships. Log every contact and coffee chat, get told who needs a follow-up and when, and see how your network connects to your applications.

**Live:** `https://<your-vercel-url>` (add after deploying)

## What it does

- **Dashboard:** overdue and due-this-week follow-ups, coffee chats this month, active applications, the pipeline by stage, and the next 14 days of follow-ups and deadlines.
- **Contacts:** search by name or firm, filter by track, warmth or follow-up status, and sort by any column. Add contacts one at a time or import a CSV.
- **Contact page:** prep context (how you met, warmth, recent takeaways), a log-a-chat composer, a timeline you can edit, the next follow-up with snooze and an `.ics` calendar download, and the applications linked to this person.
- **Follow-up logic:** `next follow-up = latest interaction + cadence` (the contact's own cadence, or your default). The dates are always recomputed from the interaction history, so editing or deleting a chat rolls them back. Snooze moves only the follow-up date. "Today" is the date in Pacific time, so the dashboard doesn't roll over at 4 PM on Vercel's UTC servers.
- **Applications:** a kanban board (Wishlist, Applied, Interview, Offer, Rejected) with a season filter. Move cards by drag and drop or with the stage dropdown, and link a referral contact.
- **Firms:** every firm with its people, applications, recent activity, and notes that autosave.
- **Reminders:** daily or weekly Resend email digests of overdue and due follow-ups in your chosen time zone.
- **Account:** password reset/change, email change, account deletion, and a CSV export of all CRM records.
- **Onboarding:** choose recruiting tracks and follow-up cadence, then import contacts from CSV.
- **Trust:** public landing, privacy and terms pages; a per-user API rate limit and optional Sentry error reporting.

## Stack

| Layer | Choice |
|---|---|
| Frontend | Next.js 16 (App Router), React 19, Tailwind CSS 4, Geist and Geist Mono |
| Backend | Next.js Route Handlers under `app/api/*`, zod validation on every write |
| Database | Supabase Postgres with Row Level Security and composite ownership foreign keys |
| Auth | Supabase Auth (email/password and Google) using `@supabase/ssr` cookie sessions, with a `proxy.js` route guard |
| Hosting | Vercel |

**Security model:** Every table has RLS (`user_id = auth.uid()`). Foreign keys bypass RLS, so every link between records is a composite key on `(id, user_id)`. That way the database itself refuses to attach your interaction to someone else's contact. The API also checks ownership first and answers 404, so it never confirms that another user's record exists.

## API

| Feature | Endpoints |
|---|---|
| Auth and profile | `POST /api/auth/logout`, `GET/PATCH /api/profile` |
| Contacts | `GET/POST /api/contacts`, `GET/PATCH/DELETE /api/contacts/[id]`, `POST /api/contacts/import` |
| Chat log | `GET/POST /api/contacts/[id]/interactions`, `PATCH/DELETE /api/interactions/[id]` |
| Follow-ups | `GET /api/followups?range=overdue\|week\|later\|none`, `POST /api/contacts/[id]/snooze`, `GET /api/contacts/[id]/followup.ics` |
| Applications | `GET/POST /api/applications`, `PATCH/DELETE /api/applications/[id]` |
| Firms | `GET /api/firms`, `GET/PATCH/DELETE /api/firms/[id]` |
| Stats | `GET /api/stats` |
| Account | `GET /api/account/export`, `DELETE /api/account` |

## Run it locally

1. **Create a Supabase project** at supabase.com. In the SQL Editor, paste all of `supabase/schema.sql` and run it. For an existing project, run `supabase/migrations/20261203_phase1.sql` instead.
2. **For the demo, turn off email confirmation:** Authentication > Sign In / Providers > Email > turn off "Confirm email". With it on, sign-up asks you to click a link in your email first.
3. **Environment variables:** copy `.env.example` to `.env.local` and fill it in from Supabase > Project Settings > API Keys:
   ```
   NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=<publishable / anon key>
   SUPABASE_SERVICE_ROLE_KEY=<secret / service_role key>   # seed and account deletion; server only
   RESEND_API_KEY=<Resend API key>
   REMINDER_FROM_EMAIL=Coffee Chat CRM <reminders@your-verified-domain.com>
   CRON_SECRET=<random secret used to protect the scheduled endpoint>
   SENTRY_DSN=<optional Sentry project DSN>
   ```
4. Install and run:
   ```
   npm install
   npm run dev
   ```
   Then open http://localhost:3000 and sign up.
5. **Seed demo data** into your account (safe to re-run; it replaces that account's data):
   ```
   npm run seed -- you@berkeley.edu
   ```
   The seed prints the dashboard numbers and fails unless there are 2 overdue and 4 due this week.
6. Run the tests: `npm test`. They cover the date math, follow-up rules and stats, plus the seed plan on each of the next 7 days.

## Deploy to Vercel

1. Push the repo to GitHub. In Vercel, choose **Add New > Project**, import the repo, and set **Root Directory** to `project-3`.
2. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` under Environment Variables. The service role key isn't needed on Vercel. Then deploy.
3. In Supabase > Authentication > URL Configuration, set the **Site URL** to your Vercel URL and add `https://<your-vercel-url>/auth/callback` to Redirect URLs.
4. Optional, for Google sign-in: enable Google under Auth Providers and add the Supabase callback URL it shows you to your Google Cloud OAuth client.
5. Configure Resend with a verified sending domain and set `RESEND_API_KEY`, `REMINDER_FROM_EMAIL`, and `CRON_SECRET` in Vercel. Add the same `CRON_SECRET` to Vercel project environment variables so the scheduled daily digest can run. Vercel invokes it at 16:00 UTC; each user's due date and weekly schedule use their configured time zone.
6. Configure `SENTRY_DSN` in Vercel to send API errors to Sentry. Without it, errors are logged by the hosting runtime.
7. Replace `support@coffeechatcrm.com` on the Privacy, Terms, and Support pages with a monitored address before publishing. Add the production homepage and `/privacy` URL to your Google OAuth consent screen before requesting verification.

## Database notes

The Phase 1 schema adds email digest preferences, onboarding fields, a transactional interaction trigger, and a per-user API rate limit RPC. Apply the migration before deploying this app version. Account deletion requires the Supabase service-role key as a server-only Vercel variable; never add it with a `NEXT_PUBLIC_` prefix.

## Demo script (2 to 3 minutes)

Reseed the demo account the morning you present: `npm run seed -- <demo email>`.

1. Log in. On the dashboard: "Two people are overdue and four are due this week."
2. Open **Marcus Lee** from the Overdue tab and point at the prep card.
3. Log a coffee chat for today with two takeaways. The overdue badge clears, the next follow-up moves 14 days out, and the chat is at the top of the timeline.
4. Back on the dashboard, overdue is now 1 and Marcus is under Later. Refresh to show it saved.
5. **Contacts:** filter to PE, then add a contact at a firm that doesn't exist yet. The firm is created automatically.
6. **Applications:** move Bain Capital from Applied to Interview. The dashboard pipeline and the "interviewing" count update.
7. One line on trust: RLS plus ownership-checked foreign keys mean one account can't read or link to another's records.
8. Close with the stack: Next.js, Supabase (Postgres with RLS), and Vercel.

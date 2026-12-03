# Coffee Chat CRM: Build Script for Claude Code

Full Stack DeCal (CS 198-099), Fall 2026, Project 3: Final Project [Implementation]. Owner: Hendrik Ortega.

You are Claude Code, building this app end to end. Put this file at `project-3/CLAUDE.md` inside the course repo (`~/full-stack-decal/Full-Stack-Decal/`) and run Claude Code from `project-3/`. Work through the phases in order. After each phase, run the checks for that phase, fix anything that fails, and commit before moving on.

**Time budget:** The presentation is Thursday, Dec 3 (Lecture 26). The app has to be live on Vercel before then. Phases 0 to 6 make up the minimum demo. Phases 7 and 8 are stretch. If time runs short, skip them, and don't put them on the nav.

## The product in one sentence

This is a relationship workflow, not a set of screens. The user should always **know who needs attention, log what happened, and trust that the next step is right.** Every decision below serves the loop contact → interaction → follow-up → dashboard. That loop must be complete and trustworthy before anything else gets built.

## Definition of done (applies to every phase)

- Every core action persists, shows a clear success or error state, and gives the same result after a refresh and after navigating away and back.
- Dates are derived, never hand-maintained. `last_contact_on` and `next_follow_up_on` are always recomputed from the interaction history by one function. No code path may set them any other way, except snooze, which only moves `next_follow_up_on`.
- Ownership of related records is enforced in the database and checked on the server (section 5 and section 6). A user can never attach their record to another user's contact, firm or application.
- The seeded dashboard counts match the demo script's spoken claims on presentation day. A test proves it (section 9).
- The core loop works fully before any stretch feature is started. Unfinished features are not on the nav.

---

## 0. What the course requires (Final Project spec, Checkpoint 3)

- A substantial full stack app: a multi-page frontend, a large backend that stores, fetches and manipulates data, and a database
- Deployed to **Vercel** and live online
- Submissions: the GitHub repo code to "Project 3: Final Project [Implementation]" and the deployed URL to "Project 3: Final Project [Link]"
- Never commit `node_modules/` or secrets. Keys go in `.env.local`, and `.env.local` is listed in `.gitignore`
- The grade is pass/fail on presenting, so the demo flow (section 11) has to work reliably

## 1. Sources of truth

1. **Figma (design):** https://www.figma.com/design/ktZbtk5mLQYNXemveqz7yo
   - The six hi-fi screens are on page "01 Screens": Login, Dashboard, Contacts, Contact detail, Applications board, Firm page
   - Page "02 System Design" has the write-up. Page "03 Components" has buttons, pills, badges, avatars, warmth dots and the sidebar nav
   - The prototype starts at node `12-990`
   - If the Figma MCP is connected, call `create_session` with fileKey `ktZbtk5mLQYNXemveqz7yo`, then `get_design_context` and `get_screenshot` for each screen before building it. Treat the output as a reference to adapt, not code to paste
   - If Figma isn't reachable, build from section 3 of this file
2. **This file:** the stack, schema, API, and the order to build in
3. **Prior work to reuse:** `../vitamin-8/` (Next.js App Router with Supabase email/password and Google auth). Copy its Supabase client setup and auth patterns. Don't rewrite them from scratch

## 2. Tech stack (don't substitute)

| Layer | Choice |
|---|---|
| Frontend | Next.js (App Router, JavaScript), React, Tailwind CSS, Geist + Geist Mono via `next/font` (`geist` package) |
| Backend | Next.js Route Handlers under `app/api/*`, with zod validation on every POST and PATCH |
| Database | Supabase Postgres with Row Level Security |
| Auth | Supabase Auth (email/password, plus Google OAuth if time allows) through `@supabase/ssr` cookie sessions |
| Route guard | `proxy.js` in the project root for current Next.js, or `middleware.js` on older versions. Check the installed Next version's docs in `node_modules/next/dist/docs` |
| Libraries | `@supabase/supabase-js`, `@supabase/ssr`, `zod`, `date-fns`, `papaparse` (Phase 7), `@dnd-kit/core` (Phase 6, optional; the stage dropdown is the fallback) |
| Hosting | Vercel (Hobby) |

Env vars go in `.env.local` locally and in Vercel project settings:
```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=   # Supabase publishable key
SUPABASE_SERVICE_ROLE_KEY=       # seed script only; never imported by app code, never sent to the browser
```
Commit a `.env.example` with these names and no values.

Scaffold command:
```
npx create-next-app@latest . --js --tailwind --eslint --app --no-src-dir --import-alias "@/*"
```
If the build complains about prerendering the dynamic routes, set `cacheComponents: false` in `next.config.mjs` (this happened in vitamin-8).

## 3. Design system (mirror Figma in Tailwind)

The look is Maison Margiela-inspired: monochrome, square corners, no shadows.

- **Colors** (define them as CSS variables in `globals.css` and map them in Tailwind):
  - paper/surface `#FFFFFF`, sunk `#F3F3F1`, ink `#000000`, muted `#6E6E6E`, faint `#A6A6A6`, hairline `#E2E2E2`, strong line `#000000`
  - The only accent color is overdue red: text `#B3261E` on `#F7E6E4`
- **Corners** are `rounded-none` everywhere. **No shadows** anywhere
- **Type:**
  - Display headings use Geist Light/Regular at 46px (page titles) and 32px (section titles)
  - Card titles use Geist Medium 18
  - Body text is Geist
  - Overlines, labels, dates and counts use Geist Mono, uppercase, with wide tracking (`tracking-[0.12em]`)
  - Buttons are uppercase, 12px, with 1.2px tracking. The primary button is black fill with white text; the secondary is white with a 1px black border
- **Track pills:** black text on white, 1px black border, uppercase mono. The labels are PE, CONSULTING, IB, DATA SCIENCE, OTHER
- **Warmth:** three dots. Filled count = warmth, where 1 is cold, 2 is warm and 3 is strong
- **Layout:**
  - A fixed 240px sidebar holds the nav items, numbered `01 Dashboard`, `02 Contacts`, `03 Applications`, `04 Firms`, `05 Settings`. The active item's number is circled
  - The main area has 40px vertical and 48px horizontal padding
  - Cards use 1px hairline borders
- **Signature details:**
  - Logo mark: a small white label with four corner stitch marks, next to a `COFFEE CHAT` wordmark in uppercase with wide tracking
  - Login panel: a label tag reading `0 1 2 ... 23` with the 3 circled ("Line 3")

Build these shared components first, in `components/ui/`: `Button`, `Pill`, `Badge` (overdue in red, due-soon in muted), `Warmth`, `StatTile`, `Card`, `Modal`, `Sidebar`, `PageHeader`, `EmptyState`.

## 4. Routes

| Route | Page |
|---|---|
| `/login` | Log in / Sign up tabs, Google button |
| `/dashboard` | Stat tiles, follow-up list (tabs: This week / Overdue / Later), pipeline bars, Coming up list |
| `/contacts` | Searchable, filterable table; Add contact modal; Import CSV modal (Phase 7) |
| `/contacts/[id]` | Header, log-a-chat composer, newest-first timeline, Next follow-up card, applications at this firm |
| `/applications` | Kanban: Wishlist, Applied, Interview, Offer, Rejected. Season filter, Add application modal |
| `/firms`, `/firms/[id]` | Firm list with counts; firm page with people, applications, activity and editable notes (Phase 8) |
| `/settings` | Name, recruiting tracks, default follow-up cadence |

`/` redirects to `/dashboard`. Every route except `/login` and `/auth/callback` requires a session.

## 5. Database: `supabase/schema.sql`

Write this file and tell Hendrik to paste it into the Supabase SQL Editor. Claude Code cannot create his Supabase project for him.

```sql
create type track as enum ('pe','consulting','ib','data_science','other');
create type interaction_type as enum ('coffee_chat','call','email','linkedin','event');
create type app_stage as enum ('wishlist','applied','interview','offer','rejected');

create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  tracks text[] default '{}',
  default_cadence_days int not null default 14,
  created_at timestamptz default now()
);

-- Cross-user safety: foreign keys bypass RLS, so a plain FK would let user A
-- point at user B's contact if they knew its id. Every child row instead uses a
-- composite FK on (id, user_id), so the database itself rejects cross-user links.
-- ON DELETE SET NULL (col) needs Postgres 15+, which Supabase runs.

create table firms (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  industry text,
  website text,
  notes text,
  created_at timestamptz default now(),
  unique (user_id, name),
  unique (id, user_id)
);

create table contacts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  firm_id uuid,
  foreign key (firm_id, user_id) references firms(id, user_id) on delete set null (firm_id),
  unique (id, user_id),
  full_name text not null,
  title text,
  email text,
  linkedin_url text,
  track track not null default 'other',
  warmth smallint not null default 1 check (warmth between 1 and 3),
  how_met text,
  cadence_days int,
  last_contact_on date,
  next_follow_up_on date,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table interactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  contact_id uuid not null,
  foreign key (contact_id, user_id) references contacts(id, user_id) on delete cascade,
  type interaction_type not null,
  occurred_on date not null,
  notes text,
  takeaways text[] default '{}',
  created_at timestamptz default now()
);

create table applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  firm_id uuid,
  foreign key (firm_id, user_id) references firms(id, user_id) on delete set null (firm_id),
  role_title text not null,
  season text not null,
  stage app_stage not null default 'wishlist',
  deadline date,
  applied_on date,
  referral_contact_id uuid,
  foreign key (referral_contact_id, user_id) references contacts(id, user_id) on delete set null (referral_contact_id),
  link text,
  notes text,
  stage_changed_at timestamptz default now(),
  created_at timestamptz default now()
);

-- RLS: each user sees only their own rows
alter table profiles enable row level security;
alter table firms enable row level security;
alter table contacts enable row level security;
alter table interactions enable row level security;
alter table applications enable row level security;

create policy "own profile" on profiles for all using (id = auth.uid()) with check (id = auth.uid());
create policy "own firms" on firms for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own contacts" on contacts for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own interactions" on interactions for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own applications" on applications for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Create a profile row on signup
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name) values (new.id, new.raw_user_meta_data->>'full_name');
  return new;
end; $$;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

create index on contacts (user_id, next_follow_up_on);
create index on interactions (contact_id, occurred_on desc);
create index on applications (user_id, season, stage);
```

## 6. API (Route Handlers)

Rules for every handler:
- Create the server Supabase client from cookies (`lib/supabase/server.js`) and call `supabase.auth.getUser()`. Return 401 if there's no user
- Validate POST and PATCH bodies with zod (`lib/validation.js`) and return 400 with the error messages on failure
- Rely on RLS for ownership. Never accept `user_id` from the client
- Return JSON as `{ data }` or `{ error }` with the right status codes

| Feature | Endpoints |
|---|---|
| Auth/profile | `POST /api/auth/logout`; `GET/PATCH /api/profile` |
| Contacts | `GET /api/contacts?q=&track=&firm=&warmth=&due=`; `POST /api/contacts` (takes `firm_name` and upserts the firm by `(user_id, name)`); `GET/PATCH/DELETE /api/contacts/[id]` |
| Chat log | `GET/POST /api/contacts/[id]/interactions`; `PATCH/DELETE /api/interactions/[id]` |
| Follow-ups | `GET /api/followups?range=week\|overdue\|later`; `POST /api/contacts/[id]/snooze` `{ days }` |
| Applications | `GET /api/applications?season=`; `POST /api/applications`; `PATCH /api/applications/[id]` (sets `stage_changed_at` when the stage changes); `DELETE /api/applications/[id]` |
| Stats | `GET /api/stats` returns `{ dueThisWeek, overdue, chatsThisMonth, chatsLastMonth, activeApplications, interviewing, outreachToChat, pipeline, upcomingDeadlines }` |
| Firms (Phase 8) | `GET /api/firms` (with contact and application counts); `GET /api/firms/[id]`; `PATCH /api/firms/[id]` |
| CSV (Phase 7) | `POST /api/contacts/import` (validated bulk insert, returns inserted and skipped counts) |
| Calendar (Phase 7) | `GET /api/contacts/[id]/followup.ics` returns `text/calendar` with `Content-Disposition: attachment` |

**Ownership checks on the server:** before inserting or updating, confirm that every referenced id (`contact_id`, `firm_id`, `referral_contact_id`) belongs to the signed-in user. If one doesn't, return 404, not 403, so ids of other users' records aren't confirmed to exist. The composite FKs are the backstop; this check is what produces a clean error message.

**Follow-up logic** (`lib/followups.js`). Keep it as pure functions, with a single `recomputeContactDates(contactId)` used by every write path:
- `last_contact_on = max(occurred_on)` over the contact's interactions, or null if there are none
- `next_follow_up_on = last_contact_on + (contact.cadence_days ?? profile.default_cadence_days)`
- POST, PATCH and DELETE on an interaction all call `recomputeContactDates`. Editing an interaction's date or deleting the latest one rolls both fields back correctly
- Changing a contact's `cadence_days` also calls it
- Snooze: `next_follow_up_on += days` (allowed values: 3, 7, 14). It never touches the interaction history. The next logged interaction replaces the snoozed date
- Overdue means `next_follow_up_on < today`. This week means today through the coming Sunday, inclusive. Later means after Sunday
- "Today" is the date in America/Los_Angeles, computed in one helper (`lib/dates.js`, `todayLA()`) on both server and client. Never use `new Date()` date math directly, because Vercel runs in UTC and the dashboard would shift after 4 PM Pacific. Store dates as `date`, not timestamps

**Edge-case decisions** (build to these, and seed and test them):

| Case | Behavior |
|---|---|
| Contact with no interactions yet | `last_contact_on` and `next_follow_up_on` are null. The contact shows "No chats yet" with a **Log first chat** button. It isn't counted as overdue and appears in the dashboard follow-up list only under a "Not started" note |
| Latest interaction edited or deleted | Recompute from the remaining history (see above). If none remain, both dates become null |
| Contact deleted | A confirm dialog names the contact and states that N interactions will be deleted too. Interactions cascade. Applications that used them as a referral keep the application but lose the referral |
| Firm deleted (Phase 8) | Contacts and applications stay and show "No firm". The confirm dialog says how many of each are affected |
| Referral contact at a different firm | Allowed, since referrals often come from elsewhere. The card shows "Referred by Name (Firm)" |
| Duplicate firm name with different case or spacing | Trim the name and match case-insensitively on upsert, so "bain & company " reuses "Bain & Company" |

**Stats:**
- `chatsThisMonth` and `chatsLastMonth` count only `coffee_chat` interactions, by `occurred_on` within the calendar month in America/Los_Angeles. Calls, emails, LinkedIn messages and events don't count
- `outreachToChat` = (contacts with at least one coffee_chat) / (contacts with at least one email or linkedin interaction). Return 0 when the denominator is 0
- `activeApplications` counts the applied and interview stages
- `pipeline` is the count per stage for the selected season (default `Summer 2028`)

## 7. Phases

### Phase 1: Scaffold and design system
- Scaffold into `project-3/`, add the fonts, color tokens and `components/ui/*`, plus a `(app)` route group whose layout renders the Sidebar
- **Check:** `npm run build` passes, and a static `/dashboard` shows the sidebar and type styles matching the Figma

### Phase 2: Supabase and auth
- Add `lib/supabase/{client,server}.js` (copied from vitamin-8), the route guard, `/login` with tabs, `/auth/callback` for Google OAuth, and logout
- Write `supabase/schema.sql` (section 5), then stop and tell Hendrik what he needs to do:
  1. Create the Supabase project
  2. Run the SQL
  3. Paste the URL and publishable key into `.env.local`
  4. Optionally enable Google under Auth Providers
- **Check:** sign up, land on `/dashboard`, refresh and stay signed in, log out and get redirected to `/login`. A `profiles` row exists for the new user

### Phase 3: Contacts
- Build the API and the `/contacts` table:
  - Search by name or firm
  - Filters for track, warmth, and follow-up due
  - Columns: Name and title, Firm, Track pill, Warmth, Last contact, Next follow-up with an overdue badge
- Add contact modal; `/contacts/[id]` header with Edit and Delete
- **Check:** create, edit and delete a contact; a new firm name creates a firm row; the filters work

### Phase 4: Chat log and follow-ups
- On `/contacts/[id]`: a composer (type, date, notes, takeaways as a list) above the timeline, with edit and delete on each entry
- Next follow-up card with Snooze
- **Check:**
  - Logging a chat updates last contact and next follow-up as the rule says
  - Editing the newest entry's date and deleting it both roll the dates back
  - Deleting the only entry returns the contact to "No chats yet"
  - Snooze moves only the follow-up date
  - Posting an interaction with another user's `contact_id` (from a second test account) returns 404 and inserts nothing

### Phase 5: Dashboard
- Stat tiles: Due this week, Overdue, Coffee chats this month (versus last month, coffee_chat type only), Active applications
- Follow-up list with This week / Overdue / Later tabs. Each row has Log chat (links to the contact's composer) and Snooze
- Pipeline bars per stage and a Coming up list (follow-ups plus application deadlines in the next 14 days)
- **Check:** the numbers match the seeded data (section 9) when checked by hand

### Phase 6: Applications board
- Kanban with the five stages, a season filter, and an Add application modal (firm, role, season, deadline, referral contact, link)
- Change the stage through a dropdown on each card. Add drag and drop with `@dnd-kit/core` only after the dropdown works
- **Check:** moving a card persists after refresh, and the dashboard pipeline updates

**Minimum demo is done here.** Deploy now (section 10) before starting stretch work.

### Phase 7 (stretch): CSV import and .ics export
- CSV import modal using papaparse:
  - Columns: full_name, title, firm, email, linkedin_url, track, warmth, how_met
  - Show a preview of the first 5 rows, then POST
- Add to calendar: link to `followup.ics`, generated by hand (VCALENDAR/VEVENT, all-day event on the follow-up date). No library is needed

### Phase 8 (stretch): Firms and settings polish
- `/firms` list with counts; `/firms/[id]` with people, applications, recent activity, and notes that autosave on blur
- `/settings` for name, tracks and default cadence. Changing the cadence does not rewrite existing dates

## 8. Quality bar

These details are what make it feel like a product rather than a class demo:

- **States:** every page has loading, empty and error states. Empty states say what's missing and offer the next action ("No contacts yet. Add your first contact" or "Import a CSV")
- **Forms:**
  - Inline validation on required fields, with the message under the field
  - Entered data is kept after a server error
  - The submit button shows a pending state and can't be double-submitted
  - A brief success toast after saving
- **Destructive actions:** confirm dialogs that state the consequences (see the edge-case table). No deletes on a single click
- **Search and sort:** contact search matches name or firm and is debounced at 250ms. The default sort is by next follow-up, overdue first, with nulls last; the name is the tiebreaker, so the order is stable. Column headers can be clicked to sort
- **Contact page context:** before a chat, the user should see how they met, warmth, firm, the last three takeaways, and the next action, all without scrolling on a laptop
- **Accessibility:**
  - Visible keyboard focus (a 2px black outline, which fits the design)
  - Every input has a label
  - Icon buttons have `aria-label`
  - Modals trap focus and close on Esc
  - The overdue state is shown with text, not only red
- **Layout:** usable at a 1280px laptop width. On narrow screens the sidebar collapses to a top bar. Don't spend time beyond that
- **Hygiene:** no console errors. `npm run lint` and `npm run build` both pass
- **Tests** for `lib/followups.js` and `lib/dates.js` (node `--test` or vitest):
  - Cadence fallback
  - Snooze
  - Recompute after an edit or delete, including deleting the last interaction
  - The overdue and this-week boundaries on a Sunday, a Monday, and at 11 PM Pacific (when UTC is already the next day)
- Before any deploy, run the whole demo flow (section 11) in a real browser with Playwright, against the real Supabase project if `.env.local` is set

## 9. Seed data: `scripts/seed.mjs`

`node scripts/seed.mjs <user-email>` looks the user up with the service role key and inserts data for that user. Running it again first deletes that user's existing data, so it can be re-run safely.

Make all dates **relative to `todayLA()`** so the dashboard looks right on presentation day.

The seed must never write `last_contact_on` or `next_follow_up_on` directly. It inserts interactions and a per-contact `cadence_days`, then calls `recomputeContactDates`, so the demo data passes through the same logic the app uses. Choose each contact's cadence so its derived date lands in the intended bucket. "This week" depends on the weekday, because the week ends on Sunday. So compute `daysToSunday = days from today to the coming Sunday` and place "this week" dates at `min(k, daysToSunday)`.

| Contact | Title, firm, track, warmth | Latest interaction | Target bucket |
|---|---|---|---|
| Sofia Martinez | VP, KKR, PE, cold | today-48, email | Overdue (next = today-20) |
| Marcus Lee | Analyst, Evercore, IB, warm | today-20, coffee chat | Overdue (next = today-6). The demo logs a chat on him |
| Elena Ruiz | Consultant, Bain & Company, Consulting, strong | today-13 | This week, today |
| Priya Shah | Associate, Blackstone, PE, warm | today-11 | This week, min(1, daysToSunday) |
| James Chen | Associate, McKinsey, Consulting, warm | today-12 | This week, min(2, daysToSunday) |
| Ryan Brooks | Senior Associate, Vista Equity Partners, PE, warm | today-10 | This week, daysToSunday |
| Aisha Patel | Analyst, Goldman Sachs, IB, cold | today-4, linkedin | Later (next Sunday + 5) |
| Daniel Okafor | Data Scientist, Stripe, Data Science, warm | today-2, coffee chat | Later (next Sunday + 10) |
| Maya Thompson, Jordan Kim | Blackstone | none | Not started (shows the empty-history state) |

Give each contact with a latest-interaction date 1 to 3 interactions, and leave Maya and Jordan with none. Mix coffee_chat, email and linkedin, with realistic notes, takeaways, and `how_met`. Include at least 3 contacts with both outreach (email or linkedin) and a coffee chat, so outreach-to-chat shows a real ratio.

**Seed assertion:** after seeding, the script calls the same query code used by `/api/stats` and fails loudly unless `overdue === 2` and `dueThisWeek === 4`. It prints the counts so the demo line can be checked against them.

Applications for Summer 2028 (17 total): 5 wishlist, 4 applied, 4 interview, 1 offer (Deloitte), 3 rejected. Spread them across the firms above plus a few others (Lazard, BCG, Bain Capital), with deadlines over the next 6 weeks.

## 10. Git and deploy

- Work on branch `project-3` in the course monorepo, inside the `project-3/` folder. Commit after each phase with clear messages
- Add `node_modules`, `.next`, `.env*` (except `.env.example`) and `.vercel` to `.gitignore`. Before every push, check with `git status` that no secrets are staged
- Write a `README.md` with:
  - What the app does
  - The stack
  - Local setup (env vars, schema, seed, `npm run dev`)
  - The live URL
  - A screenshot
- **Vercel:** Hendrik does this under his own account:
  1. Import the GitHub repo and set the Root Directory to `project-3`
  2. Add the env vars
  3. Deploy
- In Supabase Auth > URL Configuration, he adds the Vercel URL as the Site URL and adds `https://<vercel-url>/auth/callback` as a redirect URL. Google OAuth needs the same callback added in Google Cloud
- Gradescope:
  - Zip `project-3/` without `node_modules` and `.env.local`, or link the repo, and submit it to [Implementation]
  - Submit the Vercel URL to [Link]

## 11. Demo flow for the presentation (2 to 3 minutes; must work every time)

The story: a recruiting student opens the app, sees who's slipping, has the chat, and watches everything update. Reseed the demo account the morning of the presentation.

1. Log in to the demo account.
2. **Dashboard:** "Two people are overdue and four are due this week." Point at the pipeline and the Coming up list.
3. Open **Marcus Lee** from the Overdue tab. Show the prep context: how you met, last takeaways, and warmth.
4. **Log a coffee chat** for today with two takeaways. Show three things:
   - The overdue badge clears
   - "Next follow-up" shows the new date
   - The chat is at the top of the timeline
5. Go back to the **Dashboard**: overdue is now 1 and Marcus has moved to Later. Refresh once to show the change was persisted.
6. **Contacts:** filter to PE, then add a new contact at a firm that doesn't exist yet. Open Firms (if built) or the filter to show the firm was created.
7. **Applications:** move a Bain Capital card from Applied to Interview. On the dashboard, the pipeline and the "Interviewing" count both update.
8. One line on trust: "Each user's data is isolated in the database itself. Row Level Security plus ownership-checked foreign keys mean one account can't read or link to another's records."
9. (If built) **Add to calendar** downloads a `.ics` file.
10. Close with the stack: Next.js + Supabase (Postgres with RLS) + Vercel, and the API routes.

Rehearse it once on the deployed site, not localhost.

## 12. When you're done, report

- The live URL, the commit hash, and what was skipped
- Anything Hendrik must do by hand (Supabase project, env vars, OAuth URLs, Vercel import, Gradescope uploads)
- How each course requirement is met: multi-page frontend (routes), substantial backend (API table), database (schema), deployed (URL)
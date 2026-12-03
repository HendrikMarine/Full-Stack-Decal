-- Coffee Chat CRM schema. Paste this whole file into the Supabase SQL Editor and run it once.

create type track as enum ('pe','consulting','ib','data_science','other');
create type interaction_type as enum ('coffee_chat','call','email','linkedin','event');
create type app_stage as enum ('wishlist','applied','interview','offer','rejected');

create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  tracks text[] not null default '{}',
  default_cadence_days int not null default 14 check (default_cadence_days between 1 and 365),
  reminder_email_enabled boolean not null default true,
  reminder_frequency text not null default 'daily' check (reminder_frequency in ('daily', 'weekly')),
  timezone text not null default 'America/Los_Angeles',
  onboarding_completed boolean not null default false,
  created_at timestamptz not null default now()
);

-- Cross-user safety: foreign keys bypass RLS, so a plain FK would let user A
-- point at user B's contact if they knew its id. Every child row instead uses a
-- composite FK on (id, user_id), so the database itself rejects cross-user links.
-- ON DELETE SET NULL (col) needs Postgres 15+, which Supabase runs.

create table firms (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (length(btrim(name)) > 0),
  industry text,
  website text,
  notes text,
  created_at timestamptz not null default now(),
  unique (id, user_id)
);
-- "bain & company " and "Bain & Company" are the same firm
create unique index firms_user_name_ci on firms (user_id, lower(btrim(name)));

create table contacts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  firm_id uuid,
  full_name text not null check (length(btrim(full_name)) > 0),
  title text,
  email text,
  linkedin_url text,
  track track not null default 'other',
  warmth smallint not null default 1 check (warmth between 1 and 3),
  how_met text,
  cadence_days int check (cadence_days between 1 and 365),
  last_contact_on date,
  next_follow_up_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (firm_id, user_id) references firms(id, user_id) on delete set null (firm_id)
);

create table interactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  contact_id uuid not null,
  type interaction_type not null,
  occurred_on date not null,
  notes text,
  takeaways text[] not null default '{}',
  created_at timestamptz not null default now(),
  foreign key (contact_id, user_id) references contacts(id, user_id) on delete cascade
);

create table applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  firm_id uuid,
  role_title text not null check (length(btrim(role_title)) > 0),
  season text not null,
  stage app_stage not null default 'wishlist',
  deadline date,
  applied_on date,
  referral_contact_id uuid,
  link text,
  notes text,
  stage_changed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  foreign key (firm_id, user_id) references firms(id, user_id) on delete set null (firm_id),
  foreign key (referral_contact_id, user_id) references contacts(id, user_id) on delete set null (referral_contact_id)
);

-- RLS: each user sees and writes only their own rows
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
  insert into public.profiles (id, email, full_name) values (new.id, new.email, new.raw_user_meta_data->>'full_name');
  return new;
end; $$;

create function public.sync_profile_email() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.profiles set email = new.email where id = new.id;
  return new;
end; $$;
create trigger on_auth_user_email_changed after update of email on auth.users
for each row when (old.email is distinct from new.email)
execute function public.sync_profile_email();

create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- Keep contacts.updated_at current
create function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end; $$;

create trigger contacts_touch before update on contacts
for each row execute function public.touch_updated_at();

-- Keep derived contact dates transactionally aligned with interaction history.
-- The API no longer needs a second, failure-prone write after adding/editing a chat.
create function public.refresh_contact_followup() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  target_contact uuid;
  cadence int;
  default_cadence int;
  latest date;
begin
  if tg_op = 'DELETE' then target_contact := old.contact_id; else target_contact := new.contact_id; end if;
  select c.cadence_days, coalesce(p.default_cadence_days, 14)
    into cadence, default_cadence
    from public.contacts c left join public.profiles p on p.id = c.user_id
    where c.id = target_contact;
  if not found then
    if tg_op = 'DELETE' then return old; else return new; end if;
  end if;
  select max(occurred_on) into latest from public.interactions where contact_id = target_contact;
  update public.contacts set last_contact_on = latest,
    next_follow_up_on = case when latest is null then null else latest + coalesce(cadence, default_cadence) end
    where id = target_contact;
  if tg_op = 'DELETE' then return old; else return new; end if;
end; $$;
create trigger interactions_refresh_contact
after insert or update or delete on interactions
for each row execute function public.refresh_contact_followup();

create index on contacts (user_id, next_follow_up_on);
create index on interactions (contact_id, occurred_on desc);
create index on applications (user_id, season, stage);

-- Per-user API write/read throttle: at most 120 requests per minute.
create table api_rate_limits (
  user_id uuid not null references auth.users(id) on delete cascade,
  minute_bucket timestamptz not null,
  request_count int not null default 0,
  primary key (user_id, minute_bucket)
);
alter table api_rate_limits enable row level security;
create function public.consume_api_rate_limit(p_user_id uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare
  current_count int;
  bucket timestamptz := date_trunc('minute', now());
begin
  if p_user_id is distinct from auth.uid() then return false; end if;
  insert into public.api_rate_limits(user_id, minute_bucket, request_count) values (p_user_id, bucket, 1)
  on conflict (user_id, minute_bucket) do update set request_count = api_rate_limits.request_count + 1
  returning request_count into current_count;
  if current_count = 1 then
    delete from public.api_rate_limits where user_id = p_user_id and minute_bucket < bucket - interval '7 days';
  end if;
  return current_count <= 120;
end; $$;
revoke all on function public.consume_api_rate_limit(uuid) from public;
grant execute on function public.consume_api_rate_limit(uuid) to authenticated;

-- API access for the app's roles. Supabase usually grants this automatically, but only
-- when "Grant API access to new tables" is on, so grant it explicitly. RLS above still
-- limits every row to its owner.
grant usage on schema public to authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;

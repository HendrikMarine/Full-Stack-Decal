-- Coffee Chat CRM schema. Paste this whole file into the Supabase SQL Editor and run it once.

create type track as enum ('pe','consulting','ib','data_science','other');
create type interaction_type as enum ('coffee_chat','call','email','linkedin','event');
create type app_stage as enum ('wishlist','applied','interview','offer','rejected');

create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  tracks text[] not null default '{}',
  default_cadence_days int not null default 14 check (default_cadence_days between 1 and 365),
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
  insert into public.profiles (id, full_name) values (new.id, new.raw_user_meta_data->>'full_name');
  return new;
end; $$;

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

create index on contacts (user_id, next_follow_up_on);
create index on interactions (contact_id, occurred_on desc);
create index on applications (user_id, season, stage);

-- API access for the app's roles. Supabase usually grants this automatically, but only
-- when "Grant API access to new tables" is on, so grant it explicitly. RLS above still
-- limits every row to its owner.
grant usage on schema public to authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;

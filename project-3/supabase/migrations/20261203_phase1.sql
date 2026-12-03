-- Phase 1 additions for an existing Coffee Chat CRM database.
alter table public.profiles add column if not exists email text;
alter table public.profiles add column if not exists reminder_email_enabled boolean not null default true;
alter table public.profiles add column if not exists reminder_frequency text not null default 'daily';
alter table public.profiles add column if not exists timezone text not null default 'America/Los_Angeles';
alter table public.profiles add column if not exists onboarding_completed boolean not null default false;
alter table public.profiles drop constraint if exists profiles_reminder_frequency_check;
alter table public.profiles add constraint profiles_reminder_frequency_check check (reminder_frequency in ('daily', 'weekly'));
update public.profiles p set email = u.email from auth.users u where p.id = u.id and p.email is null;
-- Existing accounts have already completed setup; send only new signups through onboarding.
update public.profiles set onboarding_completed = true;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name) values (new.id, new.email, new.raw_user_meta_data->>'full_name');
  return new;
end; $$;
create or replace function public.sync_profile_email() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.profiles set email = new.email where id = new.id;
  return new;
end; $$;
drop trigger if exists on_auth_user_email_changed on auth.users;
create trigger on_auth_user_email_changed after update of email on auth.users
for each row when (old.email is distinct from new.email)
execute function public.sync_profile_email();

create or replace function public.refresh_contact_followup() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  target_contact uuid;
  cadence int;
  default_cadence int;
  latest date;
begin
  if tg_op = 'DELETE' then target_contact := old.contact_id; else target_contact := new.contact_id; end if;
  select c.cadence_days, coalesce(p.default_cadence_days, 14)
    into cadence, default_cadence from public.contacts c left join public.profiles p on p.id = c.user_id where c.id = target_contact;
  if not found then if tg_op = 'DELETE' then return old; else return new; end if; end if;
  select max(occurred_on) into latest from public.interactions where contact_id = target_contact;
  update public.contacts set last_contact_on = latest,
    next_follow_up_on = case when latest is null then null else latest + coalesce(cadence, default_cadence) end where id = target_contact;
  if tg_op = 'DELETE' then return old; else return new; end if;
end; $$;
drop trigger if exists interactions_refresh_contact on public.interactions;
create trigger interactions_refresh_contact after insert or update or delete on public.interactions
for each row execute function public.refresh_contact_followup();

create table if not exists public.api_rate_limits (
  user_id uuid not null references auth.users(id) on delete cascade,
  minute_bucket timestamptz not null,
  request_count int not null default 0,
  primary key (user_id, minute_bucket)
);
alter table public.api_rate_limits enable row level security;
create or replace function public.consume_api_rate_limit(p_user_id uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare
  current_count int;
  bucket timestamptz := date_trunc('minute', now());
begin
  if p_user_id is distinct from auth.uid() then return false; end if;
  insert into public.api_rate_limits(user_id, minute_bucket, request_count) values (p_user_id, bucket, 1)
  on conflict (user_id, minute_bucket) do update set request_count = api_rate_limits.request_count + 1
  returning request_count into current_count;
  if current_count = 1 then delete from public.api_rate_limits where user_id = p_user_id and minute_bucket < bucket - interval '7 days'; end if;
  return current_count <= 120;
end; $$;
revoke all on function public.consume_api_rate_limit(uuid) from public;
grant execute on function public.consume_api_rate_limit(uuid) to authenticated;

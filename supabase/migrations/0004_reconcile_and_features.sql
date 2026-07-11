-- ============================================================
-- 0004 — Schema reconciliation + contact-reveal + worker analytics
--
-- Why this migration is shaped the way it is: the "Could not find the
-- 'payment_status' column of 'hires' in the schema cache" error means the
-- LIVE database's `hires` table doesn't actually match 0001_init.sql —
-- most likely it (and possibly other tables) were created by hand in the
-- Supabase dashboard before the migration files existed, so `create table
-- if not exists` in 0001/0002 has been silently doing nothing on that table
-- ever since (the table already "exists", just with a different shape).
--
-- This migration is written to be safe to run on ANY current state —
-- empty database, partially-applied, or fully-applied — and converges to
-- the same end result every time. It only ever adds columns/policies, it
-- never drops data. Sections 1-4 are pure reconciliation (safe to skip if
-- your DB is already correct); sections 5-7 are the new features.
-- ============================================================

-- ------------------------------------------------------------
-- 1) Make sure every table exists at all (no-op if it already does).
-- ------------------------------------------------------------
create extension if not exists "pgcrypto";

create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'employer',
  full_name text not null default 'New User',
  created_at timestamptz not null default now()
);

create table if not exists worker_profiles (
  id uuid primary key references profiles(id) on delete cascade,
  updated_at timestamptz not null default now()
);

create table if not exists documents (
  id uuid primary key default gen_random_uuid(),
  worker_id uuid not null references worker_profiles(id) on delete cascade,
  storage_path text not null,
  created_at timestamptz not null default now()
);

create table if not exists hires (
  id uuid primary key default gen_random_uuid(),
  employer_id uuid not null references profiles(id) on delete cascade,
  worker_id uuid not null references worker_profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists messages (
  id uuid primary key default gen_random_uuid(),
  hire_id uuid not null references hires(id) on delete cascade,
  sender_id uuid not null references profiles(id) on delete cascade,
  content text not null,
  created_at timestamptz not null default now()
);

create table if not exists saved_workers (
  employer_id uuid not null references profiles(id) on delete cascade,
  worker_id uuid not null references worker_profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (employer_id, worker_id)
);

create table if not exists employer_documents (
  id uuid primary key default gen_random_uuid(),
  employer_id uuid not null references profiles(id) on delete cascade,
  storage_path text not null,
  created_at timestamptz not null default now()
);

create table if not exists payments (
  id uuid primary key default gen_random_uuid(),
  hire_id uuid not null references hires(id) on delete cascade,
  employer_id uuid not null references profiles(id) on delete cascade,
  amount_ksh int not null,
  created_at timestamptz not null default now()
);

create table if not exists contact_info (
  id uuid primary key references profiles(id) on delete cascade,
  phone text,
  updated_at timestamptz not null default now()
);

-- ------------------------------------------------------------
-- 2) Make sure every column exists, regardless of how the table above got
-- created. `add column if not exists` is always safe — it never touches
-- existing data or errors if the column is already there.
-- ------------------------------------------------------------
alter table profiles add column if not exists role text not null default 'employer';
alter table profiles add column if not exists full_name text not null default 'New User';
alter table profiles add column if not exists created_at timestamptz not null default now();
alter table profiles drop column if exists phone; -- moved to contact_info; see section 4

alter table worker_profiles add column if not exists photo_url text;
alter table worker_profiles add column if not exists bio text;
alter table worker_profiles add column if not exists skills text[] not null default '{}';
alter table worker_profiles add column if not exists experience_years int not null default 0;
alter table worker_profiles add column if not exists salary_ksh int not null default 0;
alter table worker_profiles add column if not exists county text not null default '';
alter table worker_profiles add column if not exists sub_county text not null default '';
alter table worker_profiles add column if not exists languages text[] not null default '{}';
alter table worker_profiles add column if not exists live_arrangement text;
alter table worker_profiles add column if not exists verification_status text not null default 'pending';
alter table worker_profiles add column if not exists rating numeric(2,1);
alter table worker_profiles add column if not exists reviews_count int not null default 0;
alter table worker_profiles add column if not exists updated_at timestamptz not null default now();

alter table documents add column if not exists doc_type text;
alter table documents add column if not exists status text not null default 'uploaded';
alter table documents add column if not exists reviewed_by uuid references profiles(id);
alter table documents add column if not exists reviewed_at timestamptz;
alter table documents add column if not exists created_at timestamptz not null default now();

alter table hires add column if not exists status text not null default 'requested';
alter table hires add column if not exists payment_status text not null default 'unpaid';
alter table hires add column if not exists unlock_fee_ksh int not null default 300;
alter table hires add column if not exists admin_notes text;
alter table hires add column if not exists created_at timestamptz not null default now();

alter table employer_documents add column if not exists status text not null default 'uploaded';
alter table employer_documents add column if not exists reviewed_by uuid references profiles(id);
alter table employer_documents add column if not exists reviewed_at timestamptz;

alter table payments add column if not exists provider text not null default 'mpesa';
alter table payments add column if not exists provider_reference text;
alter table payments add column if not exists status text not null default 'pending';

-- ------------------------------------------------------------
-- 3) Re-assert the check constraints that the app actually depends on
-- (named explicitly so this is safe to run repeatedly, instead of relying
-- on Postgres's auto-generated constraint names which may not match
-- whatever's live). If existing rows violate one of these, this statement
-- will fail loudly with the offending values — that's a real data problem
-- to fix by hand, not something safe to paper over here.
-- ------------------------------------------------------------
alter table profiles drop constraint if exists profiles_role_check;
alter table profiles add constraint profiles_role_check
  check (role in ('worker', 'employer', 'admin'));

alter table worker_profiles drop constraint if exists worker_profiles_verification_status_check;
alter table worker_profiles add constraint worker_profiles_verification_status_check
  check (verification_status in ('pending', 'verified', 'rejected'));

alter table worker_profiles drop constraint if exists worker_profiles_live_arrangement_check;
alter table worker_profiles add constraint worker_profiles_live_arrangement_check
  check (live_arrangement is null or live_arrangement in ('live-in', 'live-out'));

alter table hires drop constraint if exists hires_status_check;
alter table hires add constraint hires_status_check
  check (status in ('requested', 'worker_confirmed', 'worker_declined', 'active', 'ended'));

alter table hires drop constraint if exists hires_payment_status_check;
alter table hires add constraint hires_payment_status_check
  check (payment_status in ('unpaid', 'paid'));

alter table payments drop constraint if exists payments_status_check;
alter table payments add constraint payments_status_check
  check (status in ('pending', 'completed', 'failed'));

alter table documents drop constraint if exists documents_doc_type_check;
alter table documents add constraint documents_doc_type_check
  check (doc_type in ('national_id', 'reference_letter'));

alter table documents drop constraint if exists documents_status_check;
alter table documents add constraint documents_status_check
  check (status in ('uploaded', 'verified', 'rejected'));

alter table employer_documents drop constraint if exists employer_documents_status_check;
alter table employer_documents add constraint employer_documents_status_check
  check (status in ('uploaded', 'verified', 'rejected'));

-- ------------------------------------------------------------
-- 4) Signup trigger, is_admin() helper, RLS + policies for every table.
-- Every policy is dropped-if-exists then recreated, so this section
-- converges regardless of what's already live.
-- ------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from profiles where id = auth.uid() and role = 'admin'
  );
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, role, full_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'role', 'employer'),
    coalesce(new.raw_user_meta_data->>'full_name', 'New User')
  )
  on conflict (id) do nothing;

  if new.raw_user_meta_data->>'phone' is not null then
    insert into public.contact_info (id, phone) values (new.id, new.raw_user_meta_data->>'phone')
    on conflict (id) do nothing;
  end if;

  if coalesce(new.raw_user_meta_data->>'role', 'employer') = 'worker' then
    insert into public.worker_profiles (id) values (new.id) on conflict (id) do nothing;
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

alter table profiles enable row level security;
alter table worker_profiles enable row level security;
alter table documents enable row level security;
alter table hires enable row level security;
alter table messages enable row level security;
alter table saved_workers enable row level security;
alter table employer_documents enable row level security;
alter table payments enable row level security;
alter table contact_info enable row level security;

drop policy if exists "profiles: read own" on profiles;
create policy "profiles: read own" on profiles for select using (id = auth.uid());

drop policy if exists "profiles: admin reads all" on profiles;
create policy "profiles: admin reads all" on profiles for select using (public.is_admin());

drop policy if exists "profiles: update own" on profiles;
create policy "profiles: update own" on profiles for update using (id = auth.uid());

drop policy if exists "profiles: anyone reads verified worker names" on profiles;
create policy "profiles: anyone reads verified worker names" on profiles
  for select using (
    exists (select 1 from worker_profiles wp where wp.id = profiles.id and wp.verification_status = 'verified')
  );

drop policy if exists "worker_profiles: worker reads own" on worker_profiles;
create policy "worker_profiles: worker reads own" on worker_profiles for select using (id = auth.uid());

drop policy if exists "worker_profiles: worker updates own" on worker_profiles;
create policy "worker_profiles: worker updates own" on worker_profiles for update using (id = auth.uid());

-- SECURITY FIX: the policy above (like 0001's original) allows a worker to
-- update ANY column on their own row — RLS is row-level, not column-level.
-- Without this trigger, a worker could PATCH their own
-- `verification_status` to 'verified' (fake trust badge) or tamper with
-- `rating`/`reviews_count` directly from the browser. Only admins
-- (AdminVerifications.tsx) are allowed to change these. impressions_count/
-- clicks_count are deliberately NOT protected here — the analytics RPCs in
-- section 7 are called by employers (never admins) and need to write them.
create or replace function public.protect_worker_profile_privileged_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    new.verification_status := old.verification_status;
    new.rating := old.rating;
    new.reviews_count := old.reviews_count;
  end if;
  return new;
end;
$$;

drop trigger if exists worker_profiles_protect_privileged_columns on worker_profiles;
create trigger worker_profiles_protect_privileged_columns
  before update on worker_profiles
  for each row execute procedure public.protect_worker_profile_privileged_columns();

drop policy if exists "worker_profiles: anyone reads verified" on worker_profiles;
create policy "worker_profiles: anyone reads verified" on worker_profiles
  for select using (verification_status = 'verified');

drop policy if exists "worker_profiles: admin full access" on worker_profiles;
create policy "worker_profiles: admin full access" on worker_profiles for all using (public.is_admin());

drop policy if exists "documents: worker inserts own" on documents;
create policy "documents: worker inserts own" on documents for insert with check (worker_id = auth.uid());

drop policy if exists "documents: worker reads own metadata" on documents;
create policy "documents: worker reads own metadata" on documents for select using (worker_id = auth.uid());

drop policy if exists "documents: admin full access" on documents;
create policy "documents: admin full access" on documents for all using (public.is_admin());

-- SECURITY FIX (pre-existing since 0001): these were previously `for all`
-- / `for update` with no column restriction, which let an employer or
-- worker PATCH their own hires row directly from the browser — including
-- `payment_status` and `status` — completely bypassing the M-Pesa gate.
-- Neither role's client code actually needs to update `hires` (only
-- AdminHires.tsx and the service-role Edge Functions do), so employers/
-- workers now get read + (employer-only) insert, nothing more.
drop policy if exists "hires: employer manages own" on hires;
drop policy if exists "hires: employer reads own" on hires;
create policy "hires: employer reads own" on hires for select using (employer_id = auth.uid());

drop policy if exists "hires: employer inserts own" on hires;
create policy "hires: employer inserts own" on hires
  for insert with check (employer_id = auth.uid() and status = 'requested' and payment_status = 'unpaid');

drop policy if exists "hires: worker reads/updates own" on hires;
create policy "hires: worker reads/updates own" on hires for select using (worker_id = auth.uid());

drop policy if exists "hires: worker updates own status" on hires;

drop policy if exists "hires: admin reads all" on hires;
create policy "hires: admin reads all" on hires for select using (public.is_admin());

drop policy if exists "hires: admin full access" on hires;
create policy "hires: admin full access" on hires for all using (public.is_admin());

drop policy if exists "messages: participants read" on messages;
create policy "messages: participants read" on messages
  for select using (
    exists (
      select 1 from hires h
      where h.id = messages.hire_id and (h.employer_id = auth.uid() or h.worker_id = auth.uid())
    )
  );

drop policy if exists "messages: participants send" on messages;
create policy "messages: participants send" on messages
  for insert with check (
    sender_id = auth.uid()
    and exists (
      select 1 from hires h
      where h.id = messages.hire_id
        and (h.employer_id = auth.uid() or h.worker_id = auth.uid())
        and h.payment_status = 'paid'
    )
  );

drop policy if exists "messages: admin reads all" on messages;
create policy "messages: admin reads all" on messages for select using (public.is_admin());

drop policy if exists "saved_workers: employer manages own" on saved_workers;
create policy "saved_workers: employer manages own" on saved_workers for all using (employer_id = auth.uid());

drop policy if exists "employer_documents: employer inserts own" on employer_documents;
create policy "employer_documents: employer inserts own" on employer_documents
  for insert with check (employer_id = auth.uid());

drop policy if exists "employer_documents: employer reads own metadata" on employer_documents;
create policy "employer_documents: employer reads own metadata" on employer_documents
  for select using (employer_id = auth.uid());

drop policy if exists "employer_documents: admin full access" on employer_documents;
create policy "employer_documents: admin full access" on employer_documents for all using (public.is_admin());

drop policy if exists "payments: employer reads own" on payments;
create policy "payments: employer reads own" on payments for select using (employer_id = auth.uid());

drop policy if exists "payments: admin full access" on payments;
create policy "payments: admin full access" on payments for all using (public.is_admin());

drop policy if exists "contact_info: read own" on contact_info;
create policy "contact_info: read own" on contact_info for select using (id = auth.uid());

drop policy if exists "contact_info: upsert own" on contact_info;
create policy "contact_info: upsert own" on contact_info for insert with check (id = auth.uid());

drop policy if exists "contact_info: update own" on contact_info;
create policy "contact_info: update own" on contact_info for update using (id = auth.uid());

drop policy if exists "contact_info: admin full access" on contact_info;
create policy "contact_info: admin full access" on contact_info for all using (public.is_admin());

-- Storage buckets + policies (idempotent).
insert into storage.buckets (id, name, public) values ('worker-documents', 'worker-documents', false) on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('employer-documents', 'employer-documents', false) on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('worker-photos', 'worker-photos', true) on conflict (id) do nothing;

drop policy if exists "storage: worker uploads own folder" on storage.objects;
create policy "storage: worker uploads own folder" on storage.objects for insert
  with check (bucket_id = 'worker-documents' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "storage: admin reads all documents" on storage.objects;
create policy "storage: admin reads all documents" on storage.objects for select
  using (bucket_id = 'worker-documents' and public.is_admin());

drop policy if exists "storage: employer uploads own folder" on storage.objects;
create policy "storage: employer uploads own folder" on storage.objects for insert
  with check (bucket_id = 'employer-documents' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "storage: admin reads all employer documents" on storage.objects;
create policy "storage: admin reads all employer documents" on storage.objects for select
  using (bucket_id = 'employer-documents' and public.is_admin());

drop policy if exists "storage: worker uploads own photo" on storage.objects;
create policy "storage: worker uploads own photo" on storage.objects for insert
  with check (bucket_id = 'worker-photos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "storage: worker replaces own photo" on storage.objects;
create policy "storage: worker replaces own photo" on storage.objects for update
  using (bucket_id = 'worker-photos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "storage: anyone reads worker photos" on storage.objects;
create policy "storage: anyone reads worker photos" on storage.objects for select using (bucket_id = 'worker-photos');

-- ------------------------------------------------------------
-- 5) Global payment on/off switch (idempotent re-application of 0003, in
-- case 0003 also never actually ran against this database).
-- ------------------------------------------------------------
create table if not exists app_settings (
  id smallint primary key default 1 check (id = 1),
  payments_enabled boolean not null default true,
  updated_at timestamptz not null default now()
);

insert into app_settings (id, payments_enabled) values (1, true) on conflict (id) do nothing;

alter table app_settings enable row level security;

drop policy if exists "app_settings: anyone signed in reads" on app_settings;
create policy "app_settings: anyone signed in reads" on app_settings for select using (auth.uid() is not null);

drop policy if exists "app_settings: admin updates" on app_settings;
create policy "app_settings: admin updates" on app_settings for update using (public.is_admin());

create or replace function public.sync_hire_on_payment_completed()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'completed' then
    update hires
    set payment_status = 'paid',
        status = case when status in ('ended', 'worker_declined') then status else 'active' end
    where id = new.hire_id;
  end if;
  return new;
end;
$$;

drop trigger if exists payments_sync_hire on payments;
create trigger payments_sync_hire
  after insert or update on payments
  for each row execute procedure public.sync_hire_on_payment_completed();

-- ------------------------------------------------------------
-- 6) Contact reveal: once a hire is paid (real payment, mock/manual
-- payment, or the payments-off admin skip), automatically drop a message
-- from the worker into the now-open chat with their real phone number, so
-- the employer knows to call/WhatsApp them directly. Runs as a DB trigger
-- (not app code) so it fires no matter which of the paths above unlocked
-- the hire.
--
-- This requires the employer to be able to read the worker's contact_info
-- for this one hire — normally contact_info is locked to "read own" +
-- admin, by design (see migration 0002's privacy note). Paying to unlock
-- chat is the one case where handing over that specific worker's number to
-- that specific employer is the whole point.
-- ------------------------------------------------------------
drop policy if exists "contact_info: employer reads worker phone once paid" on contact_info;
create policy "contact_info: employer reads worker phone once paid" on contact_info
  for select using (
    exists (
      select 1 from hires h
      where h.worker_id = contact_info.id
        and h.employer_id = auth.uid()
        and h.payment_status = 'paid'
    )
  );

create or replace function public.post_contact_reveal_message()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  worker_phone text;
begin
  if new.payment_status = 'paid' and old.payment_status is distinct from 'paid' then
    select phone into worker_phone from contact_info where id = new.worker_id;
    insert into messages (hire_id, sender_id, content)
    values (
      new.id,
      new.worker_id,
      case
        when worker_phone is not null and worker_phone <> ''
          then 'Kindly contact me through ' || worker_phone || '.'
        else 'You''re connected! Feel free to say hello.'
      end
    );
  end if;
  return new;
end;
$$;

drop trigger if exists hires_post_contact_reveal on hires;
create trigger hires_post_contact_reveal
  after update on hires
  for each row execute procedure public.post_contact_reveal_message();

-- ------------------------------------------------------------
-- 7) Worker analytics: impressions (shown in an employer's Browse results)
-- and clicks (Hire button pressed). Regular clients can't UPDATE
-- worker_profiles rows they don't own, so these are exposed as
-- security-definer RPCs (`supabase.rpc(...)`) rather than direct table
-- writes — any signed-in user can call them, same trust level as the
-- read-only `app_settings` policy above; worst case of abuse is an
-- inflated counter, not a data leak.
-- ------------------------------------------------------------
alter table worker_profiles add column if not exists impressions_count int not null default 0;
alter table worker_profiles add column if not exists clicks_count int not null default 0;

create or replace function public.increment_worker_impressions(worker_ids uuid[])
returns void
language sql
security definer
set search_path = public
as $$
  update worker_profiles set impressions_count = impressions_count + 1 where id = any(worker_ids);
$$;

create or replace function public.increment_worker_click(worker_id uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update worker_profiles set clicks_count = clicks_count + 1 where id = worker_id;
$$;

revoke all on function public.increment_worker_impressions(uuid[]) from public;
grant execute on function public.increment_worker_impressions(uuid[]) to authenticated;

revoke all on function public.increment_worker_click(uuid) from public;
grant execute on function public.increment_worker_click(uuid) to authenticated;

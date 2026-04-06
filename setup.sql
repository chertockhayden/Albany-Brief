create extension if not exists pgcrypto;

create table if not exists public.district_lookups (
  id uuid primary key default gen_random_uuid(),
  address_hash text not null unique,
  raw_address text not null,
  normalized_address text not null,
  senate_district integer not null,
  assembly_district integer not null,
  senate_division text,
  assembly_division text,
  civic_payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.legislators (
  id uuid primary key default gen_random_uuid(),
  session_year integer not null,
  chamber text not null check (chamber in ('SENATE', 'ASSEMBLY')),
  member_id integer not null,
  district_code integer not null,
  full_name text not null,
  short_name text,
  party text,
  email text,
  image_url text,
  office_phone text,
  website text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (session_year, member_id),
  unique (session_year, chamber, district_code)
);

create table if not exists public.bill_cache (
  id uuid primary key default gen_random_uuid(),
  session_year integer not null,
  print_no text not null,
  base_print_no text not null,
  chamber text not null,
  member_id integer,
  title text not null,
  status_label text,
  status_date timestamptz,
  sponsor_memo text,
  summary text,
  impact_text text,
  subject_tags text[] not null default '{}',
  source_payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (session_year, print_no)
);

create index if not exists district_lookups_address_hash_idx
  on public.district_lookups (address_hash);

create index if not exists legislators_lookup_idx
  on public.legislators (session_year, chamber, district_code);

create index if not exists bill_cache_member_idx
  on public.bill_cache (session_year, member_id, updated_at desc);

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists district_lookups_touch_updated_at on public.district_lookups;
create trigger district_lookups_touch_updated_at
before update on public.district_lookups
for each row
execute function public.touch_updated_at();

drop trigger if exists legislators_touch_updated_at on public.legislators;
create trigger legislators_touch_updated_at
before update on public.legislators
for each row
execute function public.touch_updated_at();

drop trigger if exists bill_cache_touch_updated_at on public.bill_cache;
create trigger bill_cache_touch_updated_at
before update on public.bill_cache
for each row
execute function public.touch_updated_at();

alter table public.district_lookups enable row level security;
alter table public.legislators enable row level security;
alter table public.bill_cache enable row level security;

drop policy if exists "district_lookups_read" on public.district_lookups;
create policy "district_lookups_read"
on public.district_lookups
for select
to anon, authenticated
using (true);

drop policy if exists "legislators_read" on public.legislators;
create policy "legislators_read"
on public.legislators
for select
to anon, authenticated
using (true);

drop policy if exists "bill_cache_read" on public.bill_cache;
create policy "bill_cache_read"
on public.bill_cache
for select
to anon, authenticated
using (true);

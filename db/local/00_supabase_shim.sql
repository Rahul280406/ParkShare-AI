-- LOCAL / DEMO MODE ONLY. Never run this on a Supabase project.
--
-- Supabase gives every project an `auth` schema, an `auth.uid()` function and
-- three database roles. This file recreates the small part of that which
-- ParkShare relies on, so the very same migrations and Row Level Security
-- policies run on a plain PostgreSQL (or the embedded PGlite) database.

do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
end $$;

create schema if not exists auth;
create schema if not exists extensions;

create table auth.users (
  id                 uuid primary key default gen_random_uuid(),
  email              text not null unique,
  encrypted_password text not null,            -- scrypt hash, never plaintext
  raw_user_meta_data jsonb not null default '{}',
  created_at         timestamptz not null default now()
);

-- Only a SHA-256 hash of each session token is stored, so a leaked database
-- does not hand out usable sessions.
create table auth.local_sessions (
  token_hash text primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index on auth.local_sessions (user_id);

-- Same behaviour as Supabase: the user id comes from the verified JWT claims
-- that the server sets for the current transaction.
create function auth.uid() returns uuid language sql stable as $$
  select nullif(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub', '')::uuid
$$;

grant usage on schema public, auth, extensions to anon, authenticated, service_role;
grant execute on function auth.uid() to anon, authenticated, service_role;

-- Supabase grants broad table rights by default and relies on RLS. Reproduce
-- that, so a missing REVOKE in a migration also shows up in local tests.
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;

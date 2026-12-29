-- OPTIONAL. Run after the migrations on a database that has PostGIS (Supabase
-- does). It swaps the radius lookup for an indexed PostGIS query. Nothing else
-- changes: search_spaces() keeps calling private.spaces_within().
create extension if not exists postgis with schema extensions;

alter table public.parking_spaces
  add column if not exists geog extensions.geography(point, 4326)
  generated always as (
    extensions.st_setsrid(extensions.st_makepoint(approx_lng, approx_lat), 4326)::extensions.geography
  ) stored;
create index if not exists parking_spaces_geog_idx on public.parking_spaces using gist (geog);

create or replace function private.spaces_within(p_lat double precision, p_lng double precision, p_km double precision)
returns table (space_id uuid, distance_km double precision)
language sql stable security definer set search_path = '' as $$
  select s.id, extensions.st_distance(s.geog, o.g) / 1000
    from public.parking_spaces s,
         (select extensions.st_setsrid(extensions.st_makepoint(p_lng, p_lat), 4326)::extensions.geography as g) o
   where s.status = 'active' and extensions.st_dwithin(s.geog, o.g, p_km * 1000)
$$;

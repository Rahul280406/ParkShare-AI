-- ParkShare AI: who may read or change what.
--
-- Two layers work together:
--   1. GRANTs say which columns and functions a role may touch at all.
--   2. Row Level Security policies say which rows.
-- They also protect the database when someone calls the Supabase API directly
-- with the public anon key, without going through the ParkShare server.

revoke all on all tables in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
revoke execute on all functions in schema private from public;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

grant usage on schema private to anon, authenticated;
grant execute on function private.is_admin(), private.is_active(text), private.owns_space(uuid),
  private.has_booking(uuid, text[]) to anon, authenticated;

do $$ declare t text; begin
  foreach t in array array['profiles', 'parking_spaces', 'parking_space_private', 'parking_photos',
    'parking_availability', 'bookings', 'reviews', 'saved_parking', 'reports', 'notifications'] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- profiles: your own row, or everything for an administrator. Role, status and
-- verification are not in the update grant, so members cannot promote themselves.
grant select on public.profiles to authenticated;
grant update (full_name, phone, owner_type, pref_profile, pref_vehicle, pref_max_price) on public.profiles to authenticated;
create policy "read own profile" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select private.is_admin()));
create policy "update own profile" on public.profiles for update to authenticated
  using (id = (select auth.uid()) and (select private.is_active())) with check (id = (select auth.uid()));
grant select on public.public_profiles to anon, authenticated;

-- parking_spaces
grant select on public.parking_spaces to anon, authenticated;
grant insert (owner_id, title, description, area, city, parking_type, vehicle_types, is_covered, security_features,
  amenities, price_hourly, price_daily, manual_approval, restrictions) on public.parking_spaces to authenticated;
grant update (title, description, area, city, parking_type, vehicle_types, is_covered, security_features,
  amenities, price_hourly, price_daily, manual_approval, restrictions, status) on public.parking_spaces to authenticated;
create policy "read visible spaces" on public.parking_spaces for select to anon, authenticated
  using (status = 'active' or owner_id = (select auth.uid()) or (select private.is_admin()) or private.has_booking(id));
create policy "owners create spaces" on public.parking_spaces for insert to authenticated
  with check (owner_id = (select auth.uid()) and (select private.is_active('owner')));
create policy "owners update own spaces" on public.parking_spaces for update to authenticated
  using (owner_id = (select auth.uid()) and (select private.is_active('owner')) and status <> 'archived')
  with check (owner_id = (select auth.uid()));
-- no delete grant: deleting goes through delete_space(), which checks bookings

-- exact address: the owner, administrators, and drivers with a confirmed booking
grant select, insert, update on public.parking_space_private to authenticated;
create policy "read exact location" on public.parking_space_private for select to authenticated
  using (private.owns_space(space_id) or (select private.is_admin())
         or private.has_booking(space_id, array['confirmed', 'completed']));
create policy "owners add location" on public.parking_space_private for insert to authenticated
  with check (private.owns_space(space_id) and (select private.is_active('owner')));
create policy "owners edit location" on public.parking_space_private for update to authenticated
  using (private.owns_space(space_id) and (select private.is_active('owner')));

-- photos and weekly availability: public to read, owner to change
grant select on public.parking_photos, public.parking_availability to anon, authenticated;
grant insert, delete on public.parking_photos to authenticated;
grant insert, update, delete on public.parking_availability to authenticated;
create policy "read photos" on public.parking_photos for select to anon, authenticated
  using (exists (select 1 from public.parking_spaces s where s.id = space_id));
create policy "owners add photos" on public.parking_photos for insert to authenticated
  with check (private.owns_space(space_id) and (select private.is_active('owner')));
create policy "owners remove photos" on public.parking_photos for delete to authenticated
  using (private.owns_space(space_id) and (select private.is_active('owner')));
create policy "read availability" on public.parking_availability for select to anon, authenticated
  using (exists (select 1 from public.parking_spaces s where s.id = space_id));
create policy "owners add availability" on public.parking_availability for insert to authenticated
  with check (private.owns_space(space_id) and (select private.is_active('owner')));
create policy "owners edit availability" on public.parking_availability for update to authenticated
  using (private.owns_space(space_id) and (select private.is_active('owner')));
create policy "owners remove availability" on public.parking_availability for delete to authenticated
  using (private.owns_space(space_id) and (select private.is_active('owner')));

-- bookings: read only. Every change goes through a function that checks it.
grant select on public.bookings to authenticated;
create policy "read related bookings" on public.bookings for select to authenticated
  using (driver_id = (select auth.uid()) or private.owns_space(space_id) or (select private.is_admin()));

-- reviews: public to read; one per completed booking, by its driver
grant select on public.reviews to anon, authenticated;
grant insert (booking_id, space_id, driver_id, rating, comment) on public.reviews to authenticated;
create policy "read reviews" on public.reviews for select to anon, authenticated using (true);
create policy "drivers review completed bookings" on public.reviews for insert to authenticated
  with check (driver_id = (select auth.uid()) and (select private.is_active('driver'))
    and exists (select 1 from public.bookings b
                 where b.id = booking_id and b.driver_id = (select auth.uid()) and b.status = 'completed'));

grant select, insert, delete on public.saved_parking to authenticated;
create policy "own saved parking" on public.saved_parking for all to authenticated
  using (driver_id = (select auth.uid()))
  with check (driver_id = (select auth.uid()) and (select private.is_active('driver')));

-- reports: anyone can write one, as themselves or anonymously; admins read all
grant select on public.reports to authenticated;
grant insert (reporter_id, contact_name, contact_email, category, space_id, booking_id, subject, details)
  on public.reports to anon, authenticated;
create policy "read own reports" on public.reports for select to authenticated
  using (reporter_id = (select auth.uid()) or (select private.is_admin()));
create policy "send reports" on public.reports for insert to anon, authenticated
  with check (reporter_id is not distinct from (select auth.uid()));

grant select, update (read_at) on public.notifications to authenticated;
create policy "read own notifications" on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));
create policy "mark own notifications" on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant execute on function
  public.search_spaces(double precision, double precision, double precision, timestamptz, timestamptz, text),
  public.space_busy_slots(uuid, timestamptz, timestamptz),
  public.booking_price(numeric, numeric, timestamptz, timestamptz),
  public.cancellation_refund(numeric, text, timestamptz, boolean) to anon, authenticated;
grant execute on function
  public.create_booking(uuid, timestamptz, timestamptz, text, text, numeric),
  public.decide_booking(uuid, boolean, text),
  public.cancel_booking(uuid, text),
  public.refresh_booking_statuses(),
  public.delete_space(uuid),
  public.request_verification(text),
  public.admin_set_user_status(uuid, text, text),
  public.admin_set_verification(uuid, boolean, text),
  public.admin_set_space_status(uuid, text, text),
  public.admin_update_report(uuid, text, text) to authenticated;
grant all on all tables in schema public to service_role;
grant execute on all functions in schema public to service_role;

-- Photo bucket. Supabase only: plain PostgreSQL has no storage schema, and the
-- local mode keeps photos on disk instead.
do $$ begin
  if exists (select 1 from information_schema.tables where table_schema = 'storage' and table_name = 'buckets') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('parking-photos', 'parking-photos', true, 5242880, array['image/webp'])
    on conflict (id) do nothing;
    execute $p$ create policy "owners upload photos" on storage.objects for insert to authenticated
      with check (bucket_id = 'parking-photos' and (storage.foldername(name))[1] = auth.uid()::text
                  and private.is_active('owner')) $p$;
    execute $p$ create policy "owners delete photos" on storage.objects for delete to authenticated
      using (bucket_id = 'parking-photos' and (storage.foldername(name))[1] = auth.uid()::text) $p$;
    execute $p$ create policy "owners list own photos" on storage.objects for select to authenticated
      using (bucket_id = 'parking-photos' and (storage.foldername(name))[1] = auth.uid()::text) $p$;
  end if;
end $$;

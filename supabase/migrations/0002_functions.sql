-- ParkShare AI: business rules that must hold no matter which client connects.
--
-- SECURITY DEFINER functions run with the owner's rights, so each one checks
-- the caller itself. `set search_path = ''` stops search-path hijacking.
-- Errors use the form 'CODE: message', which the API turns into HTTP errors.

-- ------------------------------------------------------------ small helpers
create function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin' and status = 'active')
$$;

create function private.is_active(p_role text default null) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles
                 where id = auth.uid() and status = 'active' and (p_role is null or role = p_role))
$$;

create function private.owns_space(p_space uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.parking_spaces where id = p_space and owner_id = auth.uid())
$$;

create function private.has_booking(p_space uuid, p_statuses text[] default null) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.bookings
                 where space_id = p_space and driver_id = auth.uid()
                   and (p_statuses is null or status = any (p_statuses)))
$$;

create function private.notify(p_user uuid, p_title text, p_body text, p_link text) returns void
language sql security definer set search_path = '' as $$
  insert into public.notifications (user_id, title, body, link) values (p_user, p_title, p_body, p_link)
$$;

create function private.require_admin() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'FORBIDDEN: Administrator access is required.'; end if;
end $$;

create function private.when_text(p_start timestamptz, p_end timestamptz) returns text
language sql stable set search_path = '' as $$
  select to_char(p_start at time zone 'Asia/Kolkata', 'DD Mon, HH12:MI AM') || ' to '
      || to_char(p_end at time zone 'Asia/Kolkata', 'HH12:MI AM')
$$;

-- ----------------------------------------------------------------- triggers
create function private.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;

do $$ declare t text; begin
  foreach t in array array['profiles', 'parking_spaces', 'parking_space_private', 'parking_availability',
                           'bookings', 'reviews', 'reports'] loop
    execute format('create trigger touch_updated_at before update on public.%I
                    for each row execute function private.touch_updated_at()', t);
  end loop;
end $$;

-- A profile row is created with every account. The role comes from the sign-up
-- form, so it can only ever be driver or owner. Nobody can register as admin.
create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (new.id, new.email,
          left(coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), 'ParkShare member'), 80),
          case when new.raw_user_meta_data ->> 'role' = 'owner' then 'owner' else 'driver' end);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- Public coordinates are the exact ones rounded to 3 decimals (within about
-- 80 m in Bengaluru), so a listing never reveals which home it belongs to.
create function private.sync_approx_location() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.parking_spaces
     set approx_lat = round(new.lat::numeric, 3), approx_lng = round(new.lng::numeric, 3)
   where id = new.space_id;
  return new;
end $$;
create trigger sync_approx_location after insert or update of lat, lng on public.parking_space_private
  for each row execute function private.sync_approx_location();

-- Owners switch their listing between active and inactive. Only an admin
-- function can suspend or un-suspend, and only delete_space can archive.
create function private.guard_space_status() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status is distinct from old.status and current_user = 'authenticated'
     and (old.status not in ('active', 'inactive') or new.status not in ('active', 'inactive')) then
    raise exception 'FORBIDDEN: This listing''s status can only be changed by an administrator.';
  end if;
  return new;
end $$;
create trigger guard_space_status before update of status on public.parking_spaces
  for each row execute function private.guard_space_status();

-- ------------------------------------------------------------------- search
-- Great-circle (straight-line) distance in km. This is NOT road distance.
create function private.haversine_km(lat1 double precision, lng1 double precision,
                                     lat2 double precision, lng2 double precision)
returns double precision language sql immutable set search_path = '' as $$
  select 6371.0088 * 2 * asin(least(1, sqrt(
    power(sin(radians(lat2 - lat1) / 2), 2)
    + cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2))))
$$;

-- Active spaces inside a radius. The latitude/longitude box uses the index and
-- the exact distance then trims the corners. supabase/optional/postgis.sql
-- replaces only this function with a PostGIS version.
create function private.spaces_within(p_lat double precision, p_lng double precision, p_km double precision)
returns table (space_id uuid, distance_km double precision)
language sql stable security definer set search_path = '' as $$
  select id, d from (
    select s.id, private.haversine_km(p_lat, p_lng, s.approx_lat, s.approx_lng) as d
      from public.parking_spaces s
     where s.status = 'active'
       and s.approx_lat between p_lat - p_km / 111.0 and p_lat + p_km / 111.0
       and s.approx_lng between p_lng - p_km / (111.0 * greatest(cos(radians(p_lat)), 0.01))
                            and p_lng + p_km / (111.0 * greatest(cos(radians(p_lat)), 0.01))
  ) t where d <= p_km
$$;

-- Everything a card or the recommender needs, for spaces near a point. When a
-- time is given it also reports the free gap around it:
--   free_from / free_until = the listing's window for that day, trimmed by the
--   nearest confirmed bookings on either side.
create function public.search_spaces(
  p_lat double precision, p_lng double precision, p_radius_km double precision,
  p_start timestamptz default null, p_end timestamptz default null, p_vehicle text default null)
returns table (
  id uuid, title text, area text, city text, lat double precision, lng double precision,
  distance_km double precision, parking_type text, vehicle_types text[], is_covered boolean,
  security_features text[], amenities text[], price_hourly numeric, price_daily numeric,
  manual_approval boolean, is_demo boolean, owner_verified boolean, photo text,
  rating_avg numeric, rating_count bigint,
  window_start timestamptz, window_end timestamptz, free_from timestamptz, free_until timestamptz,
  has_conflict boolean, is_available boolean)
language sql stable security definer set search_path = '' as $$
  with near as (
    select s.*, n.distance_km, (o.verification_status = 'verified') as owner_verified,
           w.window_start, w.window_end
      from private.spaces_within(p_lat, p_lng, least(p_radius_km, 60)) n
      join public.parking_spaces s on s.id = n.space_id
      join public.profiles o on o.id = s.owner_id and o.status = 'active'
      left join lateral (
        select ((p_start at time zone 'Asia/Kolkata')::date + a.start_time) at time zone 'Asia/Kolkata' as window_start,
               ((p_start at time zone 'Asia/Kolkata')::date + a.end_time)   at time zone 'Asia/Kolkata' as window_end
          from public.parking_availability a
         where a.space_id = s.id and a.weekday = extract(dow from p_start at time zone 'Asia/Kolkata')
      ) w on true
     where p_vehicle is null or p_vehicle = any (s.vehicle_types)
  )
  select n.id, n.title, n.area, n.city, n.approx_lat, n.approx_lng, n.distance_km, n.parking_type,
         n.vehicle_types, n.is_covered, n.security_features, n.amenities, n.price_hourly, n.price_daily,
         n.manual_approval, n.is_demo, n.owner_verified,
         (select p.path from public.parking_photos p where p.space_id = n.id order by p.position, p.created_at limit 1),
         r.rating_avg, coalesce(r.rating_count, 0),
         n.window_start, n.window_end,
         greatest(n.window_start, b.prev_end), least(n.window_end, b.next_start),
         coalesce(b.conflict, false),
         case when p_start is null then null
              else coalesce(p_start >= n.window_start and p_end <= n.window_end, false) and not coalesce(b.conflict, false)
         end
    from near n
    left join lateral (
      select round(avg(rating), 2) as rating_avg, count(*) as rating_count
        from public.reviews where space_id = n.id) r on true
    left join lateral (
      select bool_or(p_start < x.end_at and p_end > x.start_at) as conflict,
             max(x.end_at)   filter (where x.end_at <= p_start)  as prev_end,
             min(x.start_at) filter (where x.start_at >= p_end)  as next_start
        from public.bookings x
       where x.space_id = n.id and x.status = 'confirmed'
         and x.end_at > n.window_start and x.start_at < n.window_end) b on p_start is not null
   order by n.distance_km, n.id
$$;

-- Busy times without saying who booked.
create function public.space_busy_slots(p_space uuid, p_from timestamptz, p_to timestamptz)
returns table (start_at timestamptz, end_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select b.start_at, b.end_at from public.bookings b
   where b.space_id = p_space and b.status = 'confirmed' and b.start_at < p_to and b.end_at > p_from
     and p_to - p_from <= interval '32 days'
   order by b.start_at
$$;

-- What other people may know about a member: first name and last initial (or the
-- full name of an organisation), never contact data.
create view public.public_profiles as
  select id,
         case when role = 'owner' and owner_type <> 'individual' then full_name
              when position(' ' in full_name) > 0 then
                split_part(full_name, ' ', 1) || ' ' || left(split_part(full_name, ' ', -1), 1) || '.'
              else full_name end as display_name,
         role, owner_type, verification_status = 'verified' as is_verified, is_demo,
         date_trunc('month', created_at) as member_since
    from public.profiles;

-- ----------------------------------------------------------------- bookings
-- Hourly rate for the time used, capped at the daily price.
create function public.booking_price(p_hourly numeric, p_daily numeric, p_start timestamptz, p_end timestamptz)
returns numeric language sql immutable set search_path = '' as $$
  select least(round(p_hourly * extract(epoch from p_end - p_start) / 3600, 2), p_daily)
$$;

create function public.create_booking(
  p_space uuid, p_start timestamptz, p_end timestamptz, p_vehicle text,
  p_vehicle_number text, p_expected_total numeric)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_space   public.parking_spaces;
  v_day     date := (p_start at time zone 'Asia/Kolkata')::date;
  v_total   numeric;
  v_status  text;
  v_id      uuid;
begin
  if not private.is_active('driver') then
    raise exception 'FORBIDDEN: Only an active driver account can book parking.';
  end if;

  -- Lock the space row. Two people booking the same space now take turns, so
  -- the second one sees the first one's booking and gets a clear message.
  select * into v_space from public.parking_spaces where id = p_space for update;
  if not found or v_space.status <> 'active'
     or not exists (select 1 from public.profiles where id = v_space.owner_id and status = 'active') then
    raise exception 'NOT_FOUND: This parking space is not open for booking.';
  end if;

  if p_start is null or p_end is null or p_end <= p_start then
    raise exception 'INVALID: The end time must be after the start time.';
  end if;
  if p_start <= now() then raise exception 'INVALID: Choose a start time in the future.'; end if;
  if p_start > now() + interval '90 days' then
    raise exception 'INVALID: Bookings open 90 days in advance.';
  end if;
  if extract(epoch from p_start)::bigint % 1800 <> 0 or extract(epoch from p_end)::bigint % 1800 <> 0 then
    raise exception 'INVALID: Times must be on the hour or half hour.';
  end if;
  if not (p_vehicle = any (v_space.vehicle_types)) then
    raise exception 'INVALID: This space does not accept that type of vehicle.';
  end if;

  -- The weekly window must cover the complete interval.
  if not exists (
    select 1 from public.parking_availability a
     where a.space_id = p_space and a.weekday = extract(dow from v_day)
       and p_start >= (v_day + a.start_time) at time zone 'Asia/Kolkata'
       and p_end   <= (v_day + a.end_time)   at time zone 'Asia/Kolkata') then
    raise exception 'UNAVAILABLE: The space is not open for the whole time you picked.';
  end if;

  if exists (select 1 from public.bookings b
              where b.space_id = p_space and b.status = 'confirmed'
                and p_start < b.end_at and p_end > b.start_at) then
    raise exception 'SLOT_TAKEN: Someone has already booked this space for part of that time.';
  end if;
  if exists (select 1 from public.bookings b
              where b.space_id = p_space and b.driver_id = auth.uid() and b.status = 'pending'
                and p_start < b.end_at and p_end > b.start_at) then
    raise exception 'DUPLICATE: You already have a request waiting for this time.';
  end if;

  -- The price is always computed here. The client only says what it displayed.
  v_total := public.booking_price(v_space.price_hourly, v_space.price_daily, p_start, p_end);
  if p_expected_total is not null and p_expected_total <> v_total then
    raise exception 'PRICE_CHANGED: The price is now % rupees. Please review the summary again.', v_total;
  end if;

  v_status := case when v_space.manual_approval then 'pending' else 'confirmed' end;
  begin
    insert into public.bookings (space_id, driver_id, start_at, end_at, vehicle_type, vehicle_number, status,
                                 price_hourly, price_daily, total_amount)
    values (p_space, auth.uid(), p_start, p_end, p_vehicle, nullif(upper(trim(p_vehicle_number)), ''), v_status,
            v_space.price_hourly, v_space.price_daily, v_total)
    returning id into v_id;
  exception when exclusion_violation then
    raise exception 'SLOT_TAKEN: Someone has already booked this space for part of that time.';
  end;

  perform private.notify(v_space.owner_id,
    case v_status when 'pending' then 'New booking request' else 'New confirmed booking' end,
    v_space.title || ', ' || private.when_text(p_start, p_end),
    case v_status when 'pending' then '/owner/requests' else '/owner/bookings' end);
  perform private.notify(auth.uid(),
    case v_status when 'pending' then 'Request sent to the owner' else 'Parking confirmed' end,
    v_space.title || ', ' || private.when_text(p_start, p_end), '/driver/bookings/' || v_id);
  return v_id;
end $$;

create function public.decide_booking(p_booking uuid, p_approve boolean, p_reason text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_b public.bookings; v_space public.parking_spaces; v_other record;
begin
  select * into v_b from public.bookings where id = p_booking;
  if not found or not private.owns_space(v_b.space_id) or not private.is_active('owner') then
    raise exception 'NOT_FOUND: Booking request not found.';
  end if;
  -- Same lock order as create_booking (space first), so they cannot deadlock.
  select * into v_space from public.parking_spaces where id = v_b.space_id for update;
  select * into v_b from public.bookings where id = p_booking for update;
  if v_b.status <> 'pending' then raise exception 'INVALID: This request has already been handled.'; end if;

  if not p_approve then
    update public.bookings
       set status = 'rejected', status_reason = coalesce(nullif(trim(p_reason), ''), 'Declined by the owner'),
           refund_amount = total_amount, payment_status = 'simulated_refund'
     where id = p_booking;
    perform private.notify(v_b.driver_id, 'Request declined',
      v_space.title || ', ' || private.when_text(v_b.start_at, v_b.end_at), '/driver/bookings/' || p_booking);
    return;
  end if;

  if v_b.start_at <= now() then raise exception 'INVALID: The requested start time has already passed.'; end if;
  begin
    update public.bookings set status = 'confirmed' where id = p_booking;
  exception when exclusion_violation then
    raise exception 'SLOT_TAKEN: Another confirmed booking overlaps this request.';
  end;
  perform private.notify(v_b.driver_id, 'Parking confirmed',
    v_space.title || ', ' || private.when_text(v_b.start_at, v_b.end_at), '/driver/bookings/' || p_booking);

  -- Other requests for the same time can no longer be met.
  for v_other in
    update public.bookings
       set status = 'rejected', status_reason = 'The space was booked by someone else for this time',
           refund_amount = total_amount, payment_status = 'simulated_refund'
     where space_id = v_b.space_id and status = 'pending' and start_at < v_b.end_at and end_at > v_b.start_at
     returning id, driver_id, start_at, end_at
  loop
    perform private.notify(v_other.driver_id, 'Request declined',
      v_space.title || ', ' || private.when_text(v_other.start_at, v_other.end_at) || ' was booked by someone else',
      '/driver/bookings/' || v_other.id);
  end loop;
end $$;

-- Cancellation policy: free until 2 hours before the start, then 50 percent.
-- Requests that were never approved, and cancellations by the owner or an
-- administrator, are always refunded in full. Payments are simulated.
create function public.cancellation_refund(p_total numeric, p_status text, p_start timestamptz, p_by_driver boolean)
returns numeric language sql stable set search_path = '' as $$
  select case when p_status = 'pending' or not p_by_driver or p_start - now() >= interval '2 hours'
              then p_total else round(p_total * 0.5, 2) end
$$;

create function private.do_cancel(p_booking uuid, p_by_driver boolean, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_b public.bookings; v_space public.parking_spaces; v_refund numeric;
begin
  select * into v_b from public.bookings where id = p_booking for update;
  select * into v_space from public.parking_spaces where id = v_b.space_id;
  v_refund := public.cancellation_refund(v_b.total_amount, v_b.status, v_b.start_at, p_by_driver);
  update public.bookings
     set status = 'cancelled', cancelled_by = auth.uid(), cancelled_at = now(), refund_amount = v_refund,
         status_reason = nullif(trim(p_reason), ''),
         payment_status = case when v_refund = total_amount then 'simulated_refund' else 'simulated_partial_refund' end
   where id = p_booking;
  if not p_by_driver then
    perform private.notify(v_b.driver_id, 'Booking cancelled',
      v_space.title || ', ' || private.when_text(v_b.start_at, v_b.end_at) || '. Full simulated refund.',
      '/driver/bookings/' || p_booking);
  end if;
  if v_space.owner_id is distinct from auth.uid() then
    perform private.notify(v_space.owner_id, 'Booking cancelled',
      v_space.title || ', ' || private.when_text(v_b.start_at, v_b.end_at), '/owner/bookings');
  end if;
end $$;

create function public.cancel_booking(p_booking uuid, p_reason text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_b public.bookings; v_is_driver boolean;
begin
  select * into v_b from public.bookings where id = p_booking for update;
  v_is_driver := v_b.driver_id = auth.uid();
  if not found or not private.is_active()
     or not (v_is_driver or private.owns_space(v_b.space_id) or private.is_admin()) then
    raise exception 'NOT_FOUND: Booking not found.';
  end if;
  if v_b.status not in ('pending', 'confirmed') then
    raise exception 'INVALID: This booking can no longer be cancelled.';
  end if;
  if v_b.start_at <= now() then
    raise exception 'INVALID: A booking cannot be cancelled after it has started.';
  end if;
  perform private.do_cancel(p_booking, v_is_driver, p_reason);
end $$;

-- Moves finished bookings to completed and expires unanswered requests. Safe to
-- call at any time. The app calls it before listing bookings; on Supabase it
-- can also be scheduled with pg_cron.
create function public.refresh_booking_statuses() returns void
language sql security definer set search_path = '' as $$
  update public.bookings set status = 'completed' where status = 'confirmed' and end_at <= now();
  update public.bookings
     set status = 'rejected', status_reason = 'The owner did not respond before the start time',
         refund_amount = total_amount, payment_status = 'simulated_refund'
   where status = 'pending' and start_at <= now();
$$;

-- ----------------------------------------------------------------- listings
-- Listings with upcoming bookings cannot be deleted. Listings with past
-- bookings are archived, so receipts and reviews keep working.
create function public.delete_space(p_space uuid) returns text
language plpgsql security definer set search_path = '' as $$
begin
  if not (private.owns_space(p_space) and private.is_active('owner')) and not private.is_admin() then
    raise exception 'NOT_FOUND: Parking space not found.';
  end if;
  perform 1 from public.parking_spaces where id = p_space for update;
  if exists (select 1 from public.bookings
              where space_id = p_space and status in ('pending', 'confirmed') and end_at > now()) then
    raise exception 'HAS_BOOKINGS: This space has upcoming bookings. Cancel or finish them first, or deactivate the listing.';
  end if;
  if exists (select 1 from public.bookings where space_id = p_space) then
    update public.parking_spaces set status = 'archived' where id = p_space;
    delete from public.saved_parking where space_id = p_space;
    return 'archived';
  end if;
  delete from public.parking_spaces where id = p_space;
  return 'deleted';
end $$;

create function public.request_verification(p_note text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_active('owner') then raise exception 'FORBIDDEN: Only owners can request verification.'; end if;
  if char_length(trim(coalesce(p_note, ''))) < 10 then
    raise exception 'INVALID: Describe how you are connected to the property (at least 10 characters).';
  end if;
  update public.profiles set verification_status = 'pending', verification_note = trim(p_note)
   where id = auth.uid() and verification_status in ('unverified', 'rejected');
  if not found then raise exception 'INVALID: Your verification is already pending or complete.'; end if;
end $$;

-- ----------------------------------------------------------- administration
create function private.cancel_upcoming(p_owner uuid, p_driver uuid, p_space uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  for v_id in
    select b.id from public.bookings b join public.parking_spaces s on s.id = b.space_id
     where b.status in ('pending', 'confirmed') and b.start_at > now()
       and (s.owner_id = p_owner or b.driver_id = p_driver or b.space_id = p_space)
  loop perform private.do_cancel(v_id, false, p_reason); end loop;
end $$;

create function public.admin_set_user_status(p_user uuid, p_status text, p_reason text default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  if p_user = auth.uid() then raise exception 'INVALID: You cannot change your own account status.'; end if;
  update public.profiles set status = p_status, status_reason = nullif(trim(p_reason), '')
   where id = p_user and role <> 'admin';
  if not found then raise exception 'NOT_FOUND: Member not found, or the member is an administrator.'; end if;
  if p_status = 'suspended' then
    perform private.cancel_upcoming(p_user, p_user, null, 'Cancelled because an account was suspended');
  end if;
end $$;

create function public.admin_set_verification(p_user uuid, p_verified boolean, p_reason text default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  update public.profiles
     set verification_status = case when p_verified then 'verified' else 'rejected' end
   where id = p_user and role = 'owner';
  if not found then raise exception 'NOT_FOUND: Owner not found.'; end if;
  perform private.notify(p_user,
    case when p_verified then 'You are a verified owner' else 'Verification was not approved' end,
    coalesce(nullif(trim(p_reason), ''), case when p_verified
      then 'Your listings now show the verified owner badge.'
      else 'Add more detail to your request and send it again.' end), '/owner/profile');
end $$;

create function public.admin_set_space_status(p_space uuid, p_status text, p_reason text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_owner uuid; v_title text;
begin
  perform private.require_admin();
  if p_status not in ('active', 'inactive', 'suspended') then raise exception 'INVALID: Unknown status.'; end if;
  update public.parking_spaces set status = p_status, status_reason = nullif(trim(p_reason), '')
   where id = p_space and status <> 'archived' returning owner_id, title into v_owner, v_title;
  if not found then raise exception 'NOT_FOUND: Parking space not found.'; end if;
  if p_status = 'suspended' then
    perform private.cancel_upcoming(null, null, p_space, 'Cancelled because the listing was suspended');
  end if;
  perform private.notify(v_owner, 'Listing ' || case p_status when 'active' then 'reactivated' when 'inactive' then 'deactivated' else p_status end || ' by an administrator',
    v_title || coalesce('. ' || nullif(trim(p_reason), ''), ''), '/owner/spaces');
end $$;

create function public.admin_update_report(p_report uuid, p_status text, p_note text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_r public.reports;
begin
  perform private.require_admin();
  update public.reports
     set status = p_status, admin_note = nullif(trim(p_note), ''),
         resolved_by = case when p_status in ('resolved', 'dismissed') then auth.uid() end
   where id = p_report returning * into v_r;
  if not found then raise exception 'NOT_FOUND: Report not found.'; end if;
  if v_r.reporter_id is not null and p_status in ('resolved', 'dismissed') then
    perform private.notify(v_r.reporter_id, 'Your report was ' || p_status,
      v_r.subject || coalesce('. ' || v_r.admin_note, ''), null);
  end if;
end $$;

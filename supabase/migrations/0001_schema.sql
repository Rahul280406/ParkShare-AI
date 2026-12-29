-- ParkShare AI: tables, constraints and indexes.

create schema if not exists extensions;
create schema if not exists private;  -- helpers that are never exposed through the Supabase API

-- btree_gist lets one exclusion constraint combine "same space" (=) with
-- "overlapping time" (&&). See bookings_no_overlap below.
create extension if not exists btree_gist with schema extensions;

-- ---------------------------------------------------------------- profiles
create table public.profiles (
  id                  uuid primary key references auth.users (id) on delete cascade,
  role                text not null default 'driver' check (role in ('driver', 'owner', 'admin')),
  full_name           text not null check (char_length(full_name) between 2 and 80),
  email               text not null,
  phone               text check (phone ~ '^[0-9+ -]{8,16}$'),
  status              text not null default 'active' check (status in ('active', 'suspended')),
  status_reason       text,
  -- owners
  owner_type          text not null default 'individual'
                      check (owner_type in ('individual', 'apartment_community', 'office', 'commercial')),
  verification_status text not null default 'unverified'
                      check (verification_status in ('unverified', 'pending', 'verified', 'rejected')),
  verification_note   text check (char_length(verification_note) <= 500),
  -- drivers
  pref_profile        text not null default 'best' check (pref_profile in ('best', 'price', 'nearest', 'security')),
  pref_vehicle        text not null default 'car' check (pref_vehicle in ('two_wheeler', 'car', 'suv', 'van')),
  pref_max_price      numeric(8, 2) check (pref_max_price between 1 and 5000),
  is_demo             boolean not null default false,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index profiles_role_idx on public.profiles (role, status);
create index profiles_verification_idx on public.profiles (verification_status) where role = 'owner';

-- ---------------------------------------------------------- parking_spaces
-- Everything in this table may be shown publicly. The exact address and
-- coordinates live in parking_space_private.
create table public.parking_spaces (
  id                uuid primary key default gen_random_uuid(),
  owner_id          uuid not null references public.profiles (id) on delete restrict,
  title             text not null check (char_length(title) between 5 and 90),
  description       text not null check (char_length(description) between 20 and 1500),
  area              text not null check (char_length(area) between 2 and 80),
  city              text not null default 'Bengaluru' check (char_length(city) between 2 and 60),
  approx_lat        double precision check (approx_lat between -90 and 90),
  approx_lng        double precision check (approx_lng between -180 and 180),
  parking_type      text not null
                    check (parking_type in ('driveway', 'apartment', 'garage', 'office', 'commercial', 'open_lot')),
  vehicle_types     text[] not null check (
                      cardinality(vehicle_types) > 0
                      and vehicle_types <@ array['two_wheeler', 'car', 'suv', 'van']),
  is_covered        boolean not null default false,
  security_features text[] not null default '{}' check (
                      security_features <@ array['cctv', 'guard', 'gated', 'lighting', 'access_control']),
  amenities         text[] not null default '{}' check (
                      amenities <@ array['ev_charging', 'step_free', 'restroom', 'car_wash']),
  price_hourly      numeric(8, 2) not null check (price_hourly between 1 and 5000),
  price_daily       numeric(8, 2) not null check (price_daily between 1 and 50000),
  manual_approval   boolean not null default false,
  restrictions      text check (char_length(restrictions) <= 500),
  status            text not null default 'active' check (status in ('active', 'inactive', 'suspended', 'archived')),
  status_reason     text,
  is_demo           boolean not null default false,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint daily_not_below_hourly check (price_daily >= price_hourly)
);
create index parking_spaces_owner_idx on public.parking_spaces (owner_id);
create index parking_spaces_location_idx on public.parking_spaces (approx_lat, approx_lng) where status = 'active';

create table public.parking_space_private (
  space_id            uuid primary key references public.parking_spaces (id) on delete cascade,
  address             text not null check (char_length(address) between 10 and 300),
  lat                 double precision not null check (lat between -90 and 90),
  lng                 double precision not null check (lng between -180 and 180),
  access_instructions text check (char_length(access_instructions) <= 500),
  updated_at          timestamptz not null default now()
);

create table public.parking_photos (
  id         uuid primary key default gen_random_uuid(),
  space_id   uuid not null references public.parking_spaces (id) on delete cascade,
  path       text not null unique,
  position   smallint not null default 0,
  created_at timestamptz not null default now()
);
create index parking_photos_space_idx on public.parking_photos (space_id, position);

-- ----------------------------------------------------- parking_availability
-- One window per weekday, in Indian Standard Time. 0 = Sunday ... 6 = Saturday.
create table public.parking_availability (
  space_id   uuid not null references public.parking_spaces (id) on delete cascade,
  weekday    smallint not null check (weekday between 0 and 6),
  start_time time not null,
  end_time   time not null,              -- '24:00' means midnight at the end of the day
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (space_id, weekday),
  check (end_time > start_time)
);

-- ---------------------------------------------------------------- bookings
create table public.bookings (
  id             uuid primary key default gen_random_uuid(),
  reference      text not null unique default 'PS-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
  space_id       uuid not null references public.parking_spaces (id) on delete restrict,
  driver_id      uuid not null references public.profiles (id) on delete restrict,
  start_at       timestamptz not null,
  end_at         timestamptz not null,
  vehicle_type   text not null check (vehicle_type in ('two_wheeler', 'car', 'suv', 'van')),
  vehicle_number text check (char_length(vehicle_number) between 4 and 15),
  status         text not null check (status in ('pending', 'confirmed', 'rejected', 'cancelled', 'completed')),
  status_reason  text,
  -- prices are copied at booking time, so later price edits never change a booking
  price_hourly   numeric(8, 2) not null,
  price_daily    numeric(8, 2) not null,
  total_amount   numeric(10, 2) not null check (total_amount > 0),
  refund_amount  numeric(10, 2) not null default 0,
  payment_status text not null default 'simulated_paid'
                 check (payment_status in ('simulated_paid', 'simulated_refund', 'simulated_partial_refund')),
  cancelled_by   uuid references public.profiles (id),
  cancelled_at   timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  check (end_at > start_at),
  check (refund_amount between 0 and total_amount),
  unique (id, space_id, driver_id),

  -- THE double-booking guarantee. PostgreSQL itself refuses a second confirmed
  -- booking where NewStart < ExistingEnd AND NewEnd > ExistingStart, no matter
  -- how many requests arrive at the same moment. '[)' makes back-to-back
  -- bookings (one ends 11:00, the next starts 11:00) legal.
  constraint bookings_no_overlap exclude using gist (
    space_id with =,
    tstzrange(start_at, end_at, '[)') with &&
  ) where (status in ('confirmed', 'completed'))
);
create index bookings_driver_idx on public.bookings (driver_id, start_at desc);
create index bookings_space_idx on public.bookings (space_id, start_at desc);
create index bookings_open_idx on public.bookings (end_at) where status in ('pending', 'confirmed');

-- ----------------------------------------------------------------- reviews
create table public.reviews (
  id         uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique,
  space_id   uuid not null,
  driver_id  uuid not null,
  rating     smallint not null check (rating between 1 and 5),
  comment    text check (char_length(comment) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- the review must point at the same space and driver as its booking
  foreign key (booking_id, space_id, driver_id) references public.bookings (id, space_id, driver_id) on delete cascade
);
create index reviews_space_idx on public.reviews (space_id, created_at desc);

create table public.saved_parking (
  driver_id  uuid not null references public.profiles (id) on delete cascade,
  space_id   uuid not null references public.parking_spaces (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (driver_id, space_id)
);
create index saved_parking_space_idx on public.saved_parking (space_id);

-- ------------------------------------------- reports (complaints + support)
create table public.reports (
  id            uuid primary key default gen_random_uuid(),
  reporter_id   uuid references public.profiles (id) on delete set null,
  contact_name  text check (char_length(contact_name) <= 80),
  contact_email text check (char_length(contact_email) <= 200),
  category      text not null check (category in ('listing', 'booking', 'user', 'support')),
  space_id      uuid references public.parking_spaces (id) on delete set null,
  booking_id    uuid references public.bookings (id) on delete set null,
  subject       text not null check (char_length(subject) between 3 and 120),
  details       text not null check (char_length(details) between 10 and 2000),
  status        text not null default 'open' check (status in ('open', 'in_review', 'resolved', 'dismissed')),
  admin_note    text check (char_length(admin_note) <= 1000),
  resolved_by   uuid references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  check (reporter_id is not null or contact_email is not null or category <> 'support')
);
create index reports_status_idx on public.reports (status, created_at desc);
create index reports_reporter_idx on public.reports (reporter_id);
create index reports_space_idx on public.reports (space_id);

create table public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  title      text not null,
  body       text not null,
  link       text,
  read_at    timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);

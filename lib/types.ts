import type { Amenity, BookingStatus, ParkingType, Preference, Security, Vehicle } from "./constants";

export type Role = "driver" | "owner" | "admin";

export interface Profile {
  id: string; role: Role; full_name: string; email: string; phone: string | null;
  status: "active" | "suspended"; status_reason: string | null;
  owner_type: "individual" | "apartment_community" | "office" | "commercial";
  verification_status: "unverified" | "pending" | "verified" | "rejected"; verification_note: string | null;
  pref_profile: Preference; pref_vehicle: Vehicle; pref_max_price: number | null;
  is_demo: boolean; created_at: string;
}

/** One row of search_spaces(): public information only. */
export interface SpaceResult {
  id: string; title: string; area: string; city: string; lat: number; lng: number; distance_km: number;
  parking_type: ParkingType; vehicle_types: Vehicle[]; is_covered: boolean;
  security_features: Security[]; amenities: Amenity[];
  price_hourly: number; price_daily: number; manual_approval: boolean; is_demo: boolean; owner_verified: boolean;
  photo: string | null; rating_avg: number | null; rating_count: number;
  window_start: string | null; window_end: string | null; free_from: string | null; free_until: string | null;
  has_conflict: boolean; is_available: boolean | null;
}

export interface Weights { distance: number; price: number; availability: number; quality: number }
export interface Scored {
  id: string; score: number; components: Weights; contributions: Weights;
  distance_km: number; total_price: number; effective_hourly: number;
  reasons: string[]; cautions: string[];
}
export interface RecommendationResult {
  engine: "fastapi" | "built-in"; version: string; weights: Weights; compute_ms: number;
  ranked: Scored[]; excluded: { id: string; code: string; reason: string }[];
}

export interface Space {
  id: string; owner_id: string; title: string; description: string; area: string; city: string;
  approx_lat: number; approx_lng: number; parking_type: ParkingType; vehicle_types: Vehicle[];
  is_covered: boolean; security_features: Security[]; amenities: Amenity[];
  price_hourly: number; price_daily: number; manual_approval: boolean; restrictions: string | null;
  status: "active" | "inactive" | "suspended" | "archived"; status_reason: string | null; is_demo: boolean; created_at: string;
}
export interface Availability { weekday: number; start_time: string; end_time: string }
export interface Photo { id: string; path: string }
export interface Review { id: string; rating: number; comment: string | null; created_at: string; author: string; is_demo: boolean; title?: string }

export interface Booking {
  id: string; reference: string; space_id: string; driver_id: string; start_at: string; end_at: string;
  vehicle_type: Vehicle; vehicle_number: string | null; status: BookingStatus; status_reason: string | null;
  price_hourly: number; price_daily: number; total_amount: number; refund_amount: number; payment_status: string;
  created_at: string;
  title: string; area: string; parking_type: ParkingType; is_covered: boolean; photo: string | null; is_demo: boolean;
  driver_name: string; owner_name: string; reviewed: boolean;
}
export interface Notification { id: string; title: string; body: string; link: string | null; read_at: string | null; created_at: string }

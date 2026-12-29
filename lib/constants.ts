// Labels for the values stored in the database. Forms, filters and cards all
// use these lists, so a new option only has to be added here and in the schema.
export const VEHICLES = {
  two_wheeler: "Bike or scooter", car: "Car", suv: "SUV", van: "Van",
} as const;
export const PARKING_TYPES = {
  driveway: "Home driveway", apartment: "Apartment bay", garage: "Private garage",
  office: "Office parking", commercial: "Commercial building", open_lot: "Open lot",
} as const;
export const SECURITY = {
  cctv: "CCTV", guard: "Security guard", gated: "Gated entry", lighting: "Well lit", access_control: "Access control",
} as const;
export const AMENITIES = {
  ev_charging: "EV charging", step_free: "Step-free access", restroom: "Restroom", car_wash: "Car wash",
} as const;
export const OWNER_TYPES = {
  individual: "Individual home owner", apartment_community: "Apartment community",
  office: "Office", commercial: "Commercial property",
} as const;
export const PREFERENCES = {
  best: { label: "Best overall", hint: "Balanced across everything" },
  nearest: { label: "Nearest", hint: "Shortest distance first" },
  price: { label: "Lowest price", hint: "Cheapest suitable space" },
  security: { label: "Better security", hint: "Guards, CCTV and gates" },
} as const;
export const REPORT_CATEGORIES = {
  listing: "Problem with a listing", booking: "Problem with a booking", user: "Another member's behaviour", support: "General question",
} as const;
export const BOOKING_STATUS = {
  pending: "Pending", confirmed: "Confirmed", rejected: "Rejected", cancelled: "Cancelled", completed: "Completed",
} as const;
export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;

export const CITY = { name: "Bengaluru", lat: 12.9716, lng: 77.5946 };
export const MAX_PHOTOS = 6;

export type Vehicle = keyof typeof VEHICLES;
export type ParkingType = keyof typeof PARKING_TYPES;
export type Security = keyof typeof SECURITY;
export type Amenity = keyof typeof AMENITIES;
export type Preference = keyof typeof PREFERENCES;
export type BookingStatus = keyof typeof BOOKING_STATUS;
export const keys = <T extends object>(o: T) => Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];

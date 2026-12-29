import "server-only";

// All configuration is read here, so it is easy to see what the app depends on.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

export const env = {
  /** Supabase handles sign-in and photos when both values are present. */
  supabase: url && anonKey ? { url, anonKey } : null,
  /** PostgreSQL connection string. Empty = embedded demo database in ./.data */
  databaseUrl: process.env.DATABASE_URL || "",
  dataDir: process.env.PARKSHARE_DATA_DIR || ".data",
  recommenderUrl: (process.env.RECOMMENDER_URL || "").replace(/\/$/, ""),
  recommenderToken: process.env.RECOMMENDER_TOKEN || "",
  geocoderUrl: process.env.GEOCODER_URL ?? "https://nominatim.openstreetmap.org",
  geocoderUserAgent: process.env.GEOCODER_USER_AGENT || "ParkShareAI/1.0 (academic project)",
};

if (env.supabase && !env.databaseUrl) {
  throw new Error("Supabase mode also needs DATABASE_URL. See docs/SETUP.md, section 'Connect Supabase'.");
}

/** True when the app uses its own sign-in and shows the demo accounts. */
export const isLocalMode = !env.supabase;

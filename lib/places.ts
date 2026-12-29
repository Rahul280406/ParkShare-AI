// Well-known destinations, so search works at once and without a geocoder.
// Any other address is looked up in OpenStreetMap through /api/geocode.
export interface Place { name: string; detail: string; lat: number; lng: number }
const p = (name: string, detail: string, lat: number, lng: number): Place => ({ name, detail, lat, lng });
export const PLACES: Place[] = [
  p("MG Road Metro Station", "Central Bengaluru", 12.9755, 77.6068),
  p("Koramangala 5th Block", "Koramangala", 12.9345, 77.6197),
  p("Nexus Mall Koramangala", "Koramangala", 12.9346, 77.6113),
  p("Indiranagar 100 Feet Road", "Indiranagar", 12.9705, 77.6409),
  p("Indiranagar Metro Station", "Indiranagar", 12.9783, 77.6386),
  p("HSR Layout Sector 1", "HSR Layout", 12.9141, 77.6411),
  p("Whitefield, ITPL", "Whitefield", 12.9857, 77.7365),
  p("Electronic City Phase 1", "Electronic City", 12.8456, 77.6603),
  p("Jayanagar 4th Block", "Jayanagar", 12.9299, 77.5826),
  p("Malleshwaram 8th Cross", "Malleshwaram", 13.0031, 77.5710),
  p("Marathahalli Bridge", "Marathahalli", 12.9563, 77.7010),
  p("Bellandur, Outer Ring Road", "Bellandur", 12.9279, 77.6804),
  p("Hebbal Flyover", "Hebbal", 13.0359, 77.5970),
  p("Manyata Tech Park", "Nagavara", 13.0451, 77.6201),
  p("BTM Layout 2nd Stage", "BTM Layout", 12.9166, 77.6101),
  p("JP Nagar 2nd Phase", "JP Nagar", 12.9116, 77.5858),
  p("Banashankari Temple", "Banashankari", 12.9254, 77.5737),
  p("Rajajinagar", "West Bengaluru", 12.9900, 77.5525),
  p("KSR Bengaluru City Railway Station", "Majestic", 12.9781, 77.5695),
  p("Cubbon Park", "Central Bengaluru", 12.9763, 77.5929),
  p("Commercial Street", "Shivajinagar", 12.9822, 77.6083),
  p("Lalbagh Botanical Garden", "Mavalli", 12.9507, 77.5848),
  p("Domlur", "Domlur", 12.9610, 77.6387),
  p("Yeshwanthpur Railway Station", "Yeshwanthpur", 13.0230, 77.5497),
];

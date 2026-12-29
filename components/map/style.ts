import type { StyleSpecification } from "maplibre-gl";

const STREETS = process.env.NEXT_PUBLIC_MAP_STYLE_URL || "https://tiles.openfreemap.org/styles/positron";

/**
 * Bundled map of Bengaluru: main roads, lakes and parks from OpenStreetMap,
 * stored in public/map. It needs no internet, which also makes it the fallback.
 */
export const bundledStyle: StyleSpecification = {
  version: 8,
  sources: {
    blr: {
      type: "geojson", data: "/map/bengaluru.geojson",
      attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors, Overture Maps',
    },
  },
  layers: [
    { id: "land", type: "background", paint: { "background-color": "#eef2ed" } },
    { id: "park", type: "fill", source: "blr", filter: ["==", ["get", "k"], "park"], paint: { "fill-color": "#d6e8cd" } },
    { id: "water", type: "fill", source: "blr", filter: ["==", ["get", "k"], "water"], paint: { "fill-color": "#bfdde2" } },
    { id: "rail", type: "line", source: "blr", filter: ["==", ["get", "k"], "rail"], paint: { "line-color": "#c3ccc6", "line-width": 1.2, "line-dasharray": [4, 3] } },
    ...(["tertiary", "secondary", "primary", "trunk", "motorway"] as const).flatMap((k, i) => {
      const w = [1, 1.7, 2.3, 3, 3.2][i];
      const width = (extra: number) => ["interpolate", ["exponential", 1.5], ["zoom"], 10, w * 0.6 + extra * 0.5, 13, w * 1.6 + extra, 17, w * 7 + extra * 2] as never;
      const filter = ["==", ["get", "k"], k] as never;
      const layout = { "line-cap": "round", "line-join": "round" } as const;
      return [
        { id: `${k}-edge`, type: "line" as const, source: "blr", filter, layout, paint: { "line-color": i > 2 ? "#c9d6b8" : "#d5ddd7", "line-width": width(1.4) } },
        { id: k, type: "line" as const, source: "blr", filter, layout, paint: { "line-color": i > 2 ? "#f3f7e6" : "#ffffff", "line-width": width(0) } },
      ];
    }),
  ],
};

/** Detailed OpenStreetMap streets when online, the bundled map otherwise. */
export async function loadStyle(): Promise<{ style: StyleSpecification; bundled: boolean }> {
  try {
    const res = await fetch(STREETS, { signal: AbortSignal.timeout(4000) });
    if (!res.ok) throw new Error();
    return { style: await res.json(), bundled: false };
  } catch { return { style: bundledStyle, bundled: true }; }
}

export const AREA_LABELS: [string, number, number][] = [
  ["Koramangala", 12.9365, 77.627], ["Indiranagar", 12.9735, 77.648], ["HSR Layout", 12.907, 77.643], ["Whitefield", 12.972, 77.756],
  ["Electronic City", 12.8475, 77.671], ["Jayanagar", 12.9255, 77.58], ["Malleshwaram", 13.007, 77.564], ["Marathahalli", 12.952, 77.709],
  ["Bellandur", 12.922, 77.67], ["Hebbal", 13.042, 77.588], ["BTM Layout", 12.911, 77.608], ["JP Nagar", 12.902, 77.583], ["Banashankari", 12.919, 77.56],
  ["Rajajinagar", 12.987, 77.547], ["MG Road", 12.9785, 77.6], ["Yeshwanthpur", 13.027, 77.543], ["Domlur", 12.957, 77.645],
];

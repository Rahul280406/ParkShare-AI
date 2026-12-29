// MapLibre draws the map in a web worker. The browser loads that file by URL,
// so it is copied from node_modules to public/ before the app starts or builds.
import fs from "node:fs";
fs.mkdirSync("public/maplibre", { recursive: true });
for (const f of ["maplibre-gl-worker.mjs", "maplibre-gl-shared.mjs"]) fs.copyFileSync(`node_modules/maplibre-gl/dist/${f}`, `public/maplibre/${f}`);

"use client";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AttributionControl, LngLatBounds, Map as MapLibre, Marker, NavigationControl, Popup, setWorkerUrl, type GeoJSONSource } from "maplibre-gl";
import { CITY } from "@/lib/constants";
import { haversineKm, type LatLng } from "@/lib/geo";
import { cn } from "@/lib/format";
import { AREA_LABELS, bundledStyle, loadStyle } from "./style";

export interface MapPoint extends LatLng { id: string; label: string; title: string; off?: boolean }

interface Props {
  points?: MapPoint[];
  destination?: LatLng | null;
  radiusKm?: number;
  selectedId?: string | null;
  onSelect?: (id: string | null) => void;
  /** Shown in a popup above the selected pin. */
  popup?: React.ReactNode;
  /** Called after the person moves the map, for "Search this area". */
  onMoved?: (center: LatLng, visibleRadiusKm: number) => void;
  /** Tap or drag to choose a position (listing form, destination). */
  onPick?: (p: LatLng) => void;
  center?: LatLng; zoom?: number; fit?: boolean; bundledOnly?: boolean; className?: string; label?: string; still?: boolean;
  attributionAt?: "bottom-right" | "top-left";
}

const CLUSTER_PX = 46;

export function ParkingMap({ points = [], destination, radiusKm, selectedId = null, onSelect, popup, onMoved, onPick, center, zoom = 12, fit, bundledOnly, className, label = "Map of parking spaces", still, attributionAt = "bottom-right" }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<MapLibre | null>(null);
  const [failed, setFailed] = useState(false);
  const [popupNode, setPopupNode] = useState<HTMLDivElement | null>(null);
  const emitMoved = useEffectEvent((m: MapLibre) => {
    const c = m.getCenter(), b = m.getBounds();
    onMoved?.({ lat: c.lat, lng: c.lng }, haversineKm(c, { lat: b.getNorth(), lng: c.lng }));
  });
  const emitPick = useEffectEvent((p: LatLng) => onPick?.({ lat: Number(p.lat.toFixed(6)), lng: Number(p.lng.toFixed(6)) }));
  const emitSelect = useEffectEvent((id: string | null) => onSelect?.(id));
  const start = useRef({ center: center ?? destination ?? CITY, zoom });

  // Create the map once.
  useEffect(() => {
    let instance: MapLibre | undefined, gone = false;
    (async () => {
      const { style, bundled } = bundledOnly ? { style: bundledStyle, bundled: true } : await loadStyle();
      if (gone || !box.current) return;
      try {
        setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
        instance = new MapLibre({
          container: box.current, style, center: [start.current.center.lng, start.current.center.lat], zoom: start.current.zoom,
          attributionControl: false, dragRotate: false, pitchWithRotate: false, touchPitch: false, maxZoom: 18, minZoom: 4,
          interactive: !still, cooperativeGestures: false,
        });
      } catch { setFailed(true); return; }
      instance.addControl(new AttributionControl({ compact: true }), attributionAt);
      if (!still) { instance.addControl(new NavigationControl({ showCompass: false }), "top-right"); instance.touchZoomRotate.disableRotation(); }
      if (bundled) {
        for (const [name, lat, lng] of AREA_LABELS) {
          const el = document.createElement("span");
          el.textContent = name; el.ariaHidden = "true";
          el.className = "pointer-events-none text-[11px] font-medium text-[#6b786f] [text-shadow:0_0_3px_#fff,0_0_3px_#fff]";
          new Marker({ element: el }).setLngLat([lng, lat]).addTo(instance);
        }
      }
      instance.on("moveend", (e) => { if (e.originalEvent) emitMoved(instance!); });
      instance.on("click", (e) => { emitPick(e.lngLat); emitSelect(null); });
      instance.once("load", () => { if (!gone) setMap(instance!); });
    })();
    return () => { gone = true; instance?.remove(); setMap(null); };
  }, [bundledOnly, still, attributionAt]);

  // Pins and clusters. Pins closer than 46 pixels are joined into one number;
  // zooming in separates them. Recalculated whenever the map stops moving.
  useEffect(() => {
    if (!map) return;
    let markers: Marker[] = [];
    const draw = () => {
      markers.forEach((m) => m.remove()); markers = [];
      const groups: { x: number; y: number; items: MapPoint[] }[] = [];
      for (const p of points) {
        const { x, y } = map.project([p.lng, p.lat]);
        const near = p.id === selectedId || map.getZoom() >= 16 ? undefined
          : groups.find((g) => g.items[0].id !== selectedId && Math.hypot(g.x - x, g.y - y) < CLUSTER_PX);
        if (near) near.items.push(p); else groups.push({ x, y, items: [p] });
      }
      for (const { items } of groups) {
        const el = document.createElement("button");
        el.type = "button";
        const one = items.length === 1 ? items[0] : null;
        if (one) {
          el.className = "pin"; el.textContent = one.label;
          el.ariaLabel = `${one.title}, ${one.label} an hour${one.off ? ", not available at this time" : ""}`;
          el.dataset.selected = String(one.id === selectedId); el.dataset.off = String(Boolean(one.off));
          el.onclick = (e) => { e.stopPropagation(); emitSelect(one.id); };
        } else {
          el.className = "cluster"; el.textContent = String(items.length); el.ariaLabel = `${items.length} parking spaces here. Zoom in.`;
          el.onclick = (e) => { e.stopPropagation(); map.fitBounds(boundsOf(items), { padding: 90, maxZoom: 16.5 }); };
        }
        const at = one ?? { lat: avg(items.map((i) => i.lat)), lng: avg(items.map((i) => i.lng)) };
        const marker = new Marker({ element: el, anchor: one ? "bottom" : "center", offset: one ? [0, -6] : [0, 0] }).setLngLat([at.lng, at.lat]).addTo(map);
        if (one?.id === selectedId) el.style.zIndex = "3"; else if (one?.off) el.style.zIndex = "0"; else el.style.zIndex = "1";
        markers.push(marker);
      }
    };
    draw();
    map.on("moveend", draw); map.on("resize", draw);
    return () => { map.off("moveend", draw); map.off("resize", draw); markers.forEach((m) => m.remove()); };
  }, [map, points, selectedId]);

  // Destination marker. In pick mode it can be dragged.
  const pickable = Boolean(onPick);
  useEffect(() => {
    if (!map || !destination) return;
    const el = document.createElement("div");
    el.className = "dest"; el.role = "img"; el.ariaLabel = pickable ? "Chosen location. Drag to adjust." : "Your destination";
    el.style.zIndex = "2"; if (!pickable) el.style.pointerEvents = "none";
    const marker = new Marker({ element: el, draggable: pickable }).setLngLat([destination.lng, destination.lat]).addTo(map);
    marker.on("dragend", () => emitPick(marker.getLngLat()));
    return () => { marker.remove(); };
  }, [map, destination, pickable]);

  // Search radius.
  useEffect(() => {
    if (!map) return;
    const data = { type: "FeatureCollection" as const, features: destination && radiusKm ? [circle(destination, radiusKm)] : [] };
    const source = map.getSource<GeoJSONSource>("radius");
    if (source) source.setData(data);
    else {
      map.addSource("radius", { type: "geojson", data });
      map.addLayer({ id: "radius-fill", type: "fill", source: "radius", paint: { "fill-color": "#239b70", "fill-opacity": 0.06 } });
      map.addLayer({ id: "radius-line", type: "line", source: "radius", paint: { "line-color": "#239b70", "line-width": 1.5, "line-dasharray": [3, 3] } });
    }
  }, [map, destination, radiusKm]);

  // Move to a new destination, or show all pins when `fit` is set.
  useEffect(() => {
    if (!map) return;
    if (fit && points.length) map.fitBounds(boundsOf(points), { padding: 60, maxZoom: 14, duration: 0 });
    else if (destination && radiusKm) map.fitBounds(boundsOf(corners(destination, radiusKm)), { padding: 24, duration: 600 });
    else if (destination) map.easeTo({ center: [destination.lng, destination.lat], duration: 500 });
  // Pins may change without moving the map under the person's hands.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, destination?.lat, destination?.lng, radiusKm, fit]);

  // Popup for the selected pin; its content is ordinary React.
  const selected = points.find((p) => p.id === selectedId);
  const hasPopup = Boolean(popup);
  useEffect(() => {
    if (!map || !selected || !hasPopup) return;
    const node = document.createElement("div");
    const pop = new Popup({ offset: 46, maxWidth: "280px", closeOnClick: false, focusAfterOpen: false }).setLngLat([selected.lng, selected.lat]).setDOMContent(node).addTo(map);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPopupNode(node);
    if (!map.getBounds().contains([selected.lng, selected.lat])) map.easeTo({ center: [selected.lng, selected.lat] });
    return () => { pop.remove(); setPopupNode(null); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, selected?.id, selected?.lat, selected?.lng, hasPopup]);

  return (
    <div className={cn("relative isolate overflow-hidden bg-[#eef2ed]", className)}>
      <div ref={box} className="size-full" role="region" aria-label={label} />
      {!map && !failed && <div className="absolute inset-0 animate-pulse bg-[#e6ebe7]" aria-hidden />}
      {failed && <p className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-soft">This browser cannot draw the map (WebGL is off). You can still use the list.</p>}
      {popupNode && popup && createPortal(popup, popupNode)}
    </div>
  );
}

const avg = (n: number[]) => n.reduce((a, b) => a + b, 0) / n.length;
const boundsOf = (list: LatLng[]) => list.reduce((b, p) => b.extend([p.lng, p.lat]), new LngLatBounds());
const offset = (c: LatLng, km: number, angle: number): LatLng => ({
  lat: c.lat + (km / 111.2) * Math.sin(angle), lng: c.lng + (km / (111.2 * Math.cos((c.lat * Math.PI) / 180))) * Math.cos(angle),
});
const corners = (c: LatLng, km: number) => [0, 1, 2, 3].map((i) => offset(c, km, (i * Math.PI) / 2));
const circle = (c: LatLng, km: number) => ({
  type: "Feature" as const, properties: {},
  geometry: { type: "Polygon" as const, coordinates: [Array.from({ length: 65 }, (_, i) => { const p = offset(c, km, (i / 64) * 2 * Math.PI); return [p.lng, p.lat]; })] },
});

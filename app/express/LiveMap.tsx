"use client";

import { useEffect, useRef, useState } from "react";

export type MapProvider = {
  id: string;
  display_name: string;
  category: string;
  available_now: boolean;
  plan: "basic" | "pro";
  latitude?: number | null;
  longitude?: number | null;
  location_updated_at?: string | null;
};

type Props = {
  providers: MapProvider[];
  customerLocation: { latitude: number; longitude: number } | null;
  onLocate: () => void;
  locating: boolean;
};

declare global {
  interface Window { L?: any; }
}

export default function LiveMap({ providers, customerLocation, onLocate, locating }: Props) {
  const element = useRef<HTMLDivElement | null>(null);
  const map = useRef<any>(null);
  const markers = useRef<any[]>([]);
  const [mapReady, setMapReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      if (!document.querySelector('link[data-laburo-leaflet]')) {
        const link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
        link.dataset.laburoLeaflet = "true";
        document.head.appendChild(link);
      }
      if (!window.L) {
        await new Promise<void>((resolve, reject) => {
          const existing = document.querySelector<HTMLScriptElement>('script[data-laburo-leaflet]');
          if (existing) { existing.addEventListener("load", () => resolve(), { once: true }); existing.addEventListener("error", () => reject(), { once: true }); return; }
          const script = document.createElement("script");
          script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
          script.async = true;
          script.dataset.laburoLeaflet = "true";
          script.onload = () => resolve();
          script.onerror = () => reject();
          document.body.appendChild(script);
        });
      }
      if (cancelled || !element.current || !window.L || map.current) return;
      const L = window.L;
      map.current = L.map(element.current, { zoomControl: false, scrollWheelZoom: true, doubleClickZoom: true, touchZoom: true, dragging: true, zoomSnap: 0.5 }).setView([-38.4161, -63.6167], 4);
      L.control.zoom({ position: "bottomright" }).addTo(map.current);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19, subdomains: "abc", attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
      }).addTo(map.current);
      setMapReady(true);
    };
    load().catch(() => { if (element.current) element.current.dataset.mapError = "true"; });
    return () => { cancelled = true; if (map.current) { map.current.remove(); map.current = null; } };
  }, []);

  useEffect(() => {
    if (!map.current || !window.L) return;
    const L = window.L;
    markers.current.forEach(marker => marker.remove());
    markers.current = [];
    const points: [number, number][] = [];
    if (customerLocation) {
      const pos: [number, number] = [customerLocation.latitude, customerLocation.longitude];
      const icon = L.divIcon({ className: "laburo-map-marker-wrap", html: '<div class="laburo-map-customer">⌂</div>', iconSize: [34, 34], iconAnchor: [17, 17] });
      markers.current.push(L.marker(pos, { icon }).addTo(map.current).bindPopup("Tu ubicación"));
      points.push(pos);
    }
    providers.forEach(provider => {
      if (typeof provider.latitude !== "number" || typeof provider.longitude !== "number" || !provider.location_updated_at || Date.now() - new Date(provider.location_updated_at).getTime() > 5 * 60 * 1000) return;
      const pos: [number, number] = [provider.latitude, provider.longitude];
      const html = provider.available_now
        ? '<div class="laburo-map-worker">●</div>'
        : '<div class="laburo-map-worker laburo-map-worker-off">●</div>';
      const icon = L.divIcon({ className: "laburo-map-marker-wrap", html, iconSize: [30, 30], iconAnchor: [15, 15] });
      const marker = L.marker(pos, { icon }).addTo(map.current);
      marker.bindPopup(`<strong>${provider.display_name.replace(/[<>]/g, "")}</strong><br/>${provider.category}<br/>${provider.available_now ? "Disponible ahora" : "No disponible"}${provider.plan === "pro" ? "<br/>LABURO PRO" : ""}`);
      markers.current.push(marker);
      points.push(pos);
    });
    if (points.length === 1) map.current.setView(points[0], 14);
    else if (points.length > 1) map.current.fitBounds(L.latLngBounds(points).pad(0.18), { maxZoom: 14 });
    else if (customerLocation) map.current.setView([customerLocation.latitude, customerLocation.longitude], 14);
  }, [providers, customerLocation, mapReady]);

  return <section className="laburo-live-map-section" id="mapa-en-vivo">
    <div className="laburo-live-map-heading">
      <div><span className="express-kicker">LABURO EN VIVO · CONEXIÓN INSTANTÁNEA</span><h2>Encontrá especialistas cerca tuyo</h2><p>Explorá el mapa y descubrí quién está disponible ahora en tu zona.</p></div>
      <button type="button" onClick={onLocate} disabled={locating}>{locating ? "Buscando..." : "◎ Usar mi ubicación"}</button>
    </div>
    <div className="laburo-live-map-frame"><div ref={element} className="laburo-live-map" data-map-error="false" />
      <div className="laburo-map-legend"><span><i className="laburo-map-legend-client"/> Tu ubicación</span><span><i className="laburo-map-legend-online"/> Disponible</span><span><i className="laburo-map-legend-offline"/> Sin disponibilidad</span></div>
    </div>
    <p className="laburo-map-privacy">Los marcadores muestran profesionales con ubicación reciente que activaron su disponibilidad. La ubicación exacta se comparte solo con los permisos correspondientes.</p>
  </section>;
}

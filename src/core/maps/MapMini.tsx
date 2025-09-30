import React, { useMemo } from "react";
import { MapContainer, TileLayer, Circle, Rectangle } from "react-leaflet";
import type { ZoneGeo } from "./cityZonesGeo";

type MapVariant = "circle" | "ring" | "bbox";
type Base = "osm" | "light"; // light = clean, low-contrast basemap
type Props = {
  center: ZoneGeo;        // {lat,lng,radius}
  height?: number;        // px
  borderRadius?: number; 
 variant?: MapVariant;
 base?: Base;
 interactive?: boolean;  // px
};

const zoomFor = (r: number) => {
  // quick heuristic: 600m→15, 1km→14, 2km→13, 3–4km→12
  if (r <= 700) return 15;
  if (r <= 1200) return 14;
  if (r <= 2200) return 13;
  return 12;
};

export default function MapMini({ center, height = 180, borderRadius = 12 , variant = "circle",
 base = "osm",
 interactive = false,}: Props) {
  const zoom = useMemo(() => zoomFor(center.radius), [center.radius]);
 const tiles =
   base === "light"
     ? {
         url: "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png",
         attribution:
           '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> &copy; <a href="https://carto.com/attributions">CARTO</a>'
       }
     : {
         url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
        attribution:
           '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
       };
  return (
    <div style={{ width: "100%", height, overflow: "hidden", borderRadius, border: "1px solid #e5e7eb" }}>
      <MapContainer
        center={[center.lat, center.lng]}
        zoom={zoom}
        scrollWheelZoom={interactive}
        dragging={interactive}
        zoomControl={interactive}
        doubleClickZoom={interactive}
        attributionControl={true}
        style={{ width: "100%", height: "100%" }}
        >
     <TileLayer url={tiles.url} attribution={tiles.attribution} />
       {variant === "circle" && (
         <Circle
           center={[center.lat, center.lng]}
           radius={center.radius}
           pathOptions={{ color: "#0D3512", fillColor: "#0D3512", fillOpacity: 0.15, opacity: 0.6 }}
         />
       )}
      {variant === "ring" && (
         <Circle
           center={[center.lat, center.lng]}
           radius={center.radius}
           pathOptions={{ color: "#0D3512", weight: 8, fillOpacity: 0 }}
        />
       )}
       {variant === "bbox" && (
         <Rectangle bounds={radiusToBounds(center)} pathOptions={{ color: "#0D3512", weight: 2, fillOpacity: 0.08 }} />
       )}
      </MapContainer>
    </div>
  );
}
const radiusToBounds = (c: ZoneGeo) => {
  const dLat = (c.radius / 111320); // deg latitude per meter
  const dLng = (c.radius / (111320 * Math.cos((c.lat * Math.PI) / 180)));
  return [
    [c.lat - dLat, c.lng - dLng],
    [c.lat + dLat, c.lng + dLng],
 ] as [[number, number], [number, number]];
};

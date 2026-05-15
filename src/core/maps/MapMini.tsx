import React, { useMemo } from "react";
import { MapContainer, TileLayer, Circle, Rectangle } from "react-leaflet";
import type { ZoneGeo } from "./cityZonesGeo";

type MapVariant = "circle" | "ring" | "bbox";
type Base = "osm" | "light" | "voyager";
type Props = {
  center: ZoneGeo;
  height?: number;
  borderRadius?: number;
  variant?: MapVariant;
  base?: Base;
  interactive?: boolean;
};

const zoomFor = (r: number) => {
  if (r <= 700) return 15;
  if (r <= 1200) return 14;
  if (r <= 2200) return 13;
  return 12;
};

const DOT_RADIUS = 60;

export default function MapMini({
  center,
  height = 220,
  borderRadius = 12,
  variant = "circle",
  base = "voyager",
  interactive = false,
}: Props) {
  const zoom = useMemo(() => zoomFor(center.radius), [center.radius]);

  const tiles =
    base === "voyager"
      ? {
          url: "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png",
          attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> &copy; <a href="https://carto.com/attributions">CARTO</a>',
        }
      : base === "light"
      ? {
          url: "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png",
          attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> &copy; <a href="https://carto.com/attributions">CARTO</a>',
        }
      : {
          url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
          attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        };

  return (
    <div
      style={{
        width: "100%",
        height,
        overflow: "hidden",
        borderRadius,
        border: "1px solid #e5e7eb",
        boxShadow: "0 2px 8px rgba(0,0,0,0.06)",
      }}
    >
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

        {(variant === "circle" || variant === "ring") && (
          <>
            {/* soft halo */}
            <Circle
              center={[center.lat, center.lng]}
              radius={center.radius}
              pathOptions={{
                color: "#065A2B",
                weight: 1.5,
                fillColor: "#065A2B",
                fillOpacity: 0.12,
                opacity: 0.5,
              }}
            />
            {/* center pin dot */}
            <Circle
              center={[center.lat, center.lng]}
              radius={DOT_RADIUS}
              pathOptions={{
                color: "#fff",
                weight: 2,
                fillColor: "#065A2B",
                fillOpacity: 1,
                opacity: 1,
              }}
            />
          </>
        )}

        {variant === "bbox" && (
          <Rectangle
            bounds={radiusToBounds(center)}
            pathOptions={{ color: "#065A2B", weight: 2, fillOpacity: 0.08 }}
          />
        )}
      </MapContainer>
    </div>
  );
}

const radiusToBounds = (c: ZoneGeo) => {
  const dLat = c.radius / 111320;
  const dLng = c.radius / (111320 * Math.cos((c.lat * Math.PI) / 180));
  return [
    [c.lat - dLat, c.lng - dLng],
    [c.lat + dLat, c.lng + dLng],
  ] as [[number, number], [number, number]];
};

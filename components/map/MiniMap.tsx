"use client";

import "leaflet/dist/leaflet.css";
import { CircleMarker, MapContainer, TileLayer } from "react-leaflet";

/** Small map with one pin, for the report detail page. */
export default function MiniMap({ lat, lng, color = "#dc2626" }: { lat: number; lng: number; color?: string }) {
  return (
    <MapContainer center={[lat, lng]} zoom={17} scrollWheelZoom={false} className="h-56 w-full rounded-lg" attributionControl>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <CircleMarker center={[lat, lng]} radius={10} pathOptions={{ color: "white", weight: 3, fillColor: color, fillOpacity: 1 }} />
    </MapContainer>
  );
}

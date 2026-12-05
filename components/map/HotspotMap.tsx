"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import Link from "next/link";
import { useEffect, useMemo } from "react";
import { CircleMarker, MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import { clusterReports, type MapPoint, type Spot } from "@/lib/map/cluster";
import { CATEGORY_LABELS, STATUS_LABELS } from "@/lib/constants";
import type { Category, ReportStatus } from "@/lib/types";
import { STATUS_COLORS } from "@/components/reports/StatusBadge";

export type MapReport = MapPoint & {
  tracking_code: string;
  category: Category;
  urgency: number | null;
  status: ReportStatus;
};

/** Fallback centre: Panabo City, Davao del Norte. */
const DEFAULT_CENTER: [number, number] = [7.3081, 125.6842];

function FitBounds({ spots }: { spots: Spot<MapReport>[] }) {
  const map = useMap();
  useEffect(() => {
    if (!spots.length) return;
    const bounds = L.latLngBounds(spots.map((s) => [s.lat, s.lng] as [number, number]));
    map.fitBounds(bounds, { padding: [40, 40], maxZoom: 17 });
  }, [map, spots]);
  return null;
}

function countIcon(count: number, hotspot: boolean) {
  const size = Math.min(28 + count * 4, 56);
  return L.divIcon({
    className: "",
    iconSize: [size, size],
    html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;display:grid;place-items:center;font-weight:700;font-size:13px;color:white;background:${hotspot ? "#dc2626" : "#0b8565"};border:3px solid white;box-shadow:0 0 0 ${hotspot ? 6 : 2}px ${hotspot ? "rgba(220,38,38,.35)" : "rgba(0,0,0,.2)"}">${count}</div>`,
  });
}

function ReportLines({ points }: { points: MapReport[] }) {
  return (
    <ul className="max-h-48 space-y-1.5 overflow-y-auto">
      {[...points]
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .map((p) => (
          <li key={p.id} className="text-xs leading-snug">
            <Link href={`/dashboard/reports/${p.id}`} className="font-mono font-semibold text-brand-700">
              {p.tracking_code}
            </Link>{" "}
            · {CATEGORY_LABELS[p.category]} · U{p.urgency ?? "?"}
            <br />
            <span style={{ color: STATUS_COLORS[p.status] }}>{STATUS_LABELS[p.status]}</span> ·{" "}
            {new Date(p.created_at).toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" })}
          </li>
        ))}
    </ul>
  );
}

export default function HotspotMap({ reports }: { reports: MapReport[] }) {
  // eslint-disable-next-line react-hooks/purity -- "now" only needs to be fixed per render of this list
  const spots = useMemo(() => clusterReports(reports, { now: Date.now() }), [reports]);

  return (
    <MapContainer center={DEFAULT_CENTER} zoom={14} className="h-[60vh] min-h-[360px] w-full rounded-xl" scrollWheelZoom>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <FitBounds spots={spots} />
      {spots.map((s, i) =>
        s.points.length === 1 ? (
          <CircleMarker
            key={s.points[0].id}
            center={[s.lat, s.lng]}
            radius={9}
            pathOptions={{ color: "white", weight: 2, fillColor: STATUS_COLORS[s.points[0].status], fillOpacity: 1 }}
          >
            <Popup>
              <p className="mb-1 text-sm font-semibold">{s.place}</p>
              <ReportLines points={s.points} />
            </Popup>
          </CircleMarker>
        ) : (
          <Marker key={`spot-${i}-${s.points[0].id}`} position={[s.lat, s.lng]} icon={countIcon(s.points.length, s.isHotspot)}>
            <Popup>
              <p className="text-sm font-semibold">{s.place}</p>
              <p className="mb-2 text-xs text-gray-600">
                {s.points.length} reports here{s.isHotspot ? ` · 🔥 hotspot (${s.recentCount} in the last 30 days)` : ""}
              </p>
              <ReportLines points={s.points} />
            </Popup>
          </Marker>
        ),
      )}
    </MapContainer>
  );
}

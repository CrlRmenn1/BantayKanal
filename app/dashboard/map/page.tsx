import Link from "next/link";
import { Suspense } from "react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { LazyHotspotMap } from "@/components/map/LazyMaps";
import { MapFilters } from "@/components/map/MapFilters";
import type { MapReport } from "@/components/map/HotspotMap";
import { STATUS_COLORS } from "@/components/reports/StatusBadge";
import { requireRole } from "@/lib/auth/session";
import { CATEGORIES, STATUS_LABELS, STATUSES } from "@/lib/constants";
import { clusterReports } from "@/lib/map/cluster";
import { effectiveCategory, effectiveUrgency } from "@/lib/reports/queries";
import { placeKey } from "@/lib/summary/stats";
import { phToday } from "@/lib/format";
import type { Category, Report } from "@/lib/types";

export const metadata = { title: "Hotspot map" };

const isDate = (v: string | undefined): v is string => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v);

type Row = Pick<
  Report,
  | "id" | "tracking_code" | "latitude" | "longitude" | "landmark" | "purok" | "created_at" | "status"
  | "category" | "ai_category" | "ai_status" | "reported_category" | "urgency" | "auto_urgency"
>;

export default async function MapPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string; category?: string; closed?: string }>;
}) {
  const { supabase } = await requireRole(["official", "admin"]);
  const params = await searchParams;
  const to = isDate(params.to) ? params.to : phToday();
  const from = isDate(params.from)
    ? params.from
    : new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(new Date(new Date(to).getTime() - 30 * 86400000));

  let query = supabase
    .from("reports")
    .select("id, tracking_code, latitude, longitude, landmark, purok, created_at, status, category, ai_category, ai_status, reported_category, urgency, auto_urgency")
    .gte("created_at", `${from}T00:00:00+08:00`)
    .lte("created_at", `${to}T23:59:59+08:00`)
    .limit(2000);
  if (params.closed !== "1") query = query.in("status", ["submitted", "verified", "scheduled"]);
  const { data, error } = await query.returns<Row[]>();

  let rows = data ?? [];
  if (params.category && CATEGORIES.includes(params.category as Category)) {
    rows = rows.filter((r) => effectiveCategory(r) === params.category);
  }
  const withGps = rows.filter((r) => r.latitude != null && r.longitude != null);
  const noGps = rows.length - withGps.length;

  const points: MapReport[] = withGps.map((r) => ({
    id: r.id,
    tracking_code: r.tracking_code,
    lat: r.latitude!,
    lng: r.longitude!,
    created_at: r.created_at,
    status: r.status,
    place: placeKey(r),
    category: effectiveCategory(r),
    urgency: effectiveUrgency(r) || null,
  }));
  const hotspots = clusterReports(points).filter((s) => s.isHotspot);

  return (
    <div>
      <PageHeader
        title="Hotspot map"
        description="Reports within 50 m of each other are grouped. Red circles are hotspots: 3 or more reports in the last 30 days."
        actions={<Link href="/dashboard" className="text-sm font-semibold text-brand-700 hover:underline">← Reports list</Link>}
      />
      <Suspense>
        <MapFilters from={from} to={to} />
      </Suspense>
      {error && <p className="mb-3 text-sm text-red-600">Could not load reports for the map.</p>}

      <div className="grid gap-4 lg:grid-cols-4">
        <div className="lg:col-span-3">
          <LazyHotspotMap reports={points} />
          <div className="mt-2 flex flex-wrap gap-3 text-xs text-gray-600">
            {STATUSES.map((s) => (
              <span key={s} className="flex items-center gap-1">
                <span className="h-3 w-3 rounded-full" style={{ background: STATUS_COLORS[s] }} /> {STATUS_LABELS[s]}
              </span>
            ))}
            <span className="flex items-center gap-1">
              <span className="h-3 w-3 rounded-full bg-red-600 ring-4 ring-red-600/30" /> Hotspot group
            </span>
          </div>
        </div>
        <div className="space-y-4">
          <Card>
            <h2 className="mb-2 font-semibold text-brand-900">🔥 Hotspots</h2>
            {hotspots.length === 0 ? (
              <p className="text-sm text-gray-500">No spot has 3 or more reports in the last 30 days.</p>
            ) : (
              <ol className="space-y-2">
                {hotspots.map((h, i) => (
                  <li key={i} className="text-sm">
                    <span className="font-semibold">{h.place}</span>
                    <span className="block text-xs text-gray-500">
                      {h.recentCount} reports in 30 days · {h.points.length} shown
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </Card>
          <Card>
            <p className="text-sm text-gray-700">
              <strong>{points.length}</strong> report{points.length === 1 ? "" : "s"} on the map.
            </p>
            {noGps > 0 && (
              <p className="mt-1 text-xs text-gray-500">
                {noGps} report{noGps === 1 ? " has" : "s have"} no GPS pin (landmark only) and {noGps === 1 ? "is" : "are"} not shown.
              </p>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

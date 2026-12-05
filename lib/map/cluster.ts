export type MapPoint = {
  id: string;
  lat: number;
  lng: number;
  created_at: string;
  status: string;
  place: string;
};

export type Spot<T extends MapPoint> = {
  lat: number;
  lng: number;
  points: T[];
  /** Reports at this spot in the last 30 days (rejected ones are not counted). */
  recentCount: number;
  isHotspot: boolean;
  /** Most common landmark/purok text at this spot. */
  place: string;
};

const EARTH_RADIUS_M = 6_371_000;

/** Distance in metres between two GPS points (haversine formula). */
export function distanceMeters(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
}

/**
 * Groups reports that are within `radius` metres of each other into one spot.
 * A spot with `hotspotMin` or more reports in the last 30 days is a hotspot.
 */
export function clusterReports<T extends MapPoint>(
  points: T[],
  { radius = 50, hotspotMin = 3, now = Date.now() } = {},
): Spot<T>[] {
  const since = now - 30 * 24 * 60 * 60 * 1000;
  const spots: { lat: number; lng: number; points: T[] }[] = [];

  // Oldest first, so spot centres are stable as new reports arrive.
  for (const p of [...points].sort((a, b) => a.created_at.localeCompare(b.created_at))) {
    let best: (typeof spots)[number] | null = null;
    let bestDistance = Infinity;
    for (const s of spots) {
      const d = distanceMeters(s, p);
      if (d <= radius && d < bestDistance) {
        best = s;
        bestDistance = d;
      }
    }
    if (best) {
      best.points.push(p);
      best.lat = best.points.reduce((sum, q) => sum + q.lat, 0) / best.points.length;
      best.lng = best.points.reduce((sum, q) => sum + q.lng, 0) / best.points.length;
    } else {
      spots.push({ lat: p.lat, lng: p.lng, points: [p] });
    }
  }

  return spots
    .map((s) => {
      const recentCount = s.points.filter((p) => p.status !== "rejected" && new Date(p.created_at).getTime() >= since).length;
      const places = new Map<string, number>();
      for (const p of s.points) places.set(p.place, (places.get(p.place) ?? 0) + 1);
      const place = [...places.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
      return { ...s, recentCount, isHotspot: recentCount >= hotspotMin, place };
    })
    .sort((a, b) => b.recentCount - a.recentCount || b.points.length - a.points.length);
}

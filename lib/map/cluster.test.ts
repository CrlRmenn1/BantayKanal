import { describe, expect, it } from "vitest";
import { clusterReports, distanceMeters, type MapPoint } from "./cluster";

const now = new Date("2026-12-10T00:00:00Z").getTime();
const ago = (d: number) => new Date(now - d * 86400000).toISOString();
let n = 0;
const pt = (lat: number, lng: number, over: Partial<MapPoint> = {}): MapPoint => ({
  id: `p${++n}`, lat, lng, created_at: ago(1), status: "submitted", place: "Chapel, Purok 1", ...over,
});

describe("clusterReports", () => {
  it("measures distance in metres", () => {
    // 0.001° of latitude is about 111 m
    expect(distanceMeters({ lat: 7.3, lng: 125.68 }, { lat: 7.301, lng: 125.68 })).toBeGreaterThan(105);
    expect(distanceMeters({ lat: 7.3, lng: 125.68 }, { lat: 7.301, lng: 125.68 })).toBeLessThan(117);
  });

  it("groups reports within 50 m and keeps far ones apart", () => {
    const spots = clusterReports([pt(7.3, 125.68), pt(7.3002, 125.6801), pt(7.31, 125.69)], { now });
    expect(spots).toHaveLength(2);
    expect(spots[0].points).toHaveLength(2);
  });

  it("marks 3+ recent reports as a hotspot", () => {
    const spots = clusterReports([pt(7.3, 125.68), pt(7.3001, 125.68), pt(7.3, 125.6801)], { now });
    expect(spots[0].isHotspot).toBe(true);
    expect(spots[0].recentCount).toBe(3);
  });

  it("does not count old or rejected reports toward a hotspot", () => {
    const spots = clusterReports(
      [pt(7.3, 125.68), pt(7.3001, 125.68, { created_at: ago(40) }), pt(7.3, 125.6801, { status: "rejected" })],
      { now },
    );
    expect(spots[0].points).toHaveLength(3);
    expect(spots[0].isHotspot).toBe(false);
  });
});

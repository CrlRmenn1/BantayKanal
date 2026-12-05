import { describe, expect, it } from "vitest";
import { triage, type TriageInput } from "./index";

const base: TriageInput = {
  reported_category: "illegal_dumping",
  blockage: "none",
  water_pooling: false,
  pile_size: "small",
  near_waterway: false,
};

const run = (over: Partial<TriageInput>) => triage({ ...base, ...over });

describe("triage rules", () => {
  it("R1: full blockage with pooling water is urgency 5, high risk", () => {
    expect(run({ blockage: "full", water_pooling: true })).toMatchObject({ urgency: 5, floodRisk: "high", ruleId: "R1" });
  });

  it("R2: full blockage without pooling is urgency 4", () => {
    expect(run({ blockage: "full" })).toMatchObject({ urgency: 4, floodRisk: "high", ruleId: "R2" });
  });

  it("R3: partial blockage near a waterway is urgency 4", () => {
    expect(run({ blockage: "partial", near_waterway: true })).toMatchObject({ urgency: 4, ruleId: "R3" });
  });

  it("R3: partial blockage with pooling water is urgency 4", () => {
    expect(run({ blockage: "partial", water_pooling: true })).toMatchObject({ urgency: 4, ruleId: "R3" });
  });

  it("R4: medium or large trash in a waterway is urgency 4", () => {
    expect(run({ reported_category: "waterway_trash", pile_size: "medium" })).toMatchObject({ urgency: 4, ruleId: "R4" });
  });

  it("R4 does not apply to a small amount of waterway trash", () => {
    expect(run({ reported_category: "waterway_trash", pile_size: "small" }).ruleId).not.toBe("R4");
  });

  it("R5: partial blockage alone is urgency 3, medium risk", () => {
    expect(run({ blockage: "partial" })).toMatchObject({ urgency: 3, floodRisk: "medium", ruleId: "R5" });
  });

  it("R6: large pile near a waterway is urgency 3", () => {
    expect(run({ pile_size: "large", near_waterway: true })).toMatchObject({ urgency: 3, ruleId: "R6" });
  });

  it("R7: pooling water with no blockage is urgency 3", () => {
    expect(run({ water_pooling: true })).toMatchObject({ urgency: 3, ruleId: "R7" });
  });

  it("R8: medium pile with no drain nearby is urgency 2, low risk", () => {
    expect(run({ pile_size: "medium" })).toMatchObject({ urgency: 2, floodRisk: "low", ruleId: "R8" });
  });

  it("R9: small litter with nothing else is urgency 1", () => {
    expect(run({})).toMatchObject({ urgency: 1, floodRisk: "low", ruleId: "R9" });
  });

  it("earlier rules win: full blockage beats a large pile", () => {
    expect(run({ blockage: "full", pile_size: "large", near_waterway: true }).ruleId).toBe("R2");
  });

  it("always returns a reason", () => {
    for (const blockage of ["none", "partial", "full"] as const) {
      for (const water_pooling of [true, false]) {
        expect(run({ blockage, water_pooling }).reason.length).toBeGreaterThan(10);
      }
    }
  });
});

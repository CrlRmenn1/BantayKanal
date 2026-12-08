import type { Blockage, Category, FloodRisk, PileSize } from "@/lib/types";

export type TriageInput = {
  reported_category: Category;
  blockage: Blockage;
  water_pooling: boolean;
  pile_size: PileSize;
  near_waterway: boolean;
};

export type TriageResult = {
  urgency: 1 | 2 | 3 | 4 | 5;
  floodRisk: FloodRisk;
  reason: string;
  ruleId: string;
};

type Rule = {
  id: string;
  when: (i: TriageInput) => boolean;
  urgency: TriageResult["urgency"];
  floodRisk: FloodRisk;
  reason: string;
};

/**
 * Urgency rules, checked from top to bottom. The FIRST rule that matches wins.
 * Urgency 5 = act today (flooding now), 1 = can wait for the regular cleanup.
 */
export const TRIAGE_RULES: Rule[] = [
  {
    id: "R1",
    when: (i) => i.blockage === "full" && i.water_pooling,
    urgency: 5,
    floodRisk: "high",
    reason: "The drain is fully blocked and water is already pooling.",
  },
  {
    id: "R2",
    when: (i) => i.blockage === "full",
    urgency: 4,
    floodRisk: "high",
    reason: "The drain is fully blocked, so the next heavy rain will flood the area.",
  },
  {
    id: "R3",
    when: (i) => i.blockage === "partial" && (i.near_waterway || i.water_pooling),
    urgency: 4,
    floodRisk: "high",
    reason: "A partly blocked drain next to a waterway or with pooling water can clog completely in the next rain.",
  },
  {
    id: "R4",
    when: (i) => i.reported_category === "waterway_trash" && i.pile_size !== "small",
    urgency: 4,
    floodRisk: "high",
    reason: "A lot of garbage in a waterway can block the flow downstream.",
  },
  {
    id: "R5",
    when: (i) => i.blockage === "partial",
    urgency: 3,
    floodRisk: "medium",
    reason: "The drain is partly blocked.",
  },
  {
    id: "R6",
    when: (i) => i.pile_size === "large" && i.near_waterway,
    urgency: 3,
    floodRisk: "medium",
    reason: "A large pile near a waterway can be washed into the drains by rain.",
  },
  {
    id: "R7",
    when: (i) => i.water_pooling,
    urgency: 3,
    floodRisk: "medium",
    reason: "Water is pooling at the site.",
  },
  {
    id: "R8",
    when: (i) => i.pile_size !== "small",
    urgency: 2,
    floodRisk: "low",
    reason: "A medium or large pile of garbage with no drain blocked yet.",
  },
];

const DEFAULT: Omit<Rule, "when"> = {
  id: "R9",
  urgency: 1,
  floodRisk: "low",
  reason: "A small amount of litter with no drain blocked.",
};

/** Applies the rules above to a resident's checklist answers. */
export function triage(input: TriageInput): TriageResult {
  const rule = TRIAGE_RULES.find((r) => r.when(input)) ?? DEFAULT;
  return { urgency: rule.urgency, floodRisk: rule.floodRisk, reason: rule.reason, ruleId: rule.id };
}

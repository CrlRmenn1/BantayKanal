import { describe, expect, it } from "vitest";
import { interpretScores } from "./interpret";
import { AI_LABELS } from "./labels";

/** Builds fake CLIP output: every label gets `rest`, except the ones given. */
function fake(scores: Record<string, number>) {
  const named = Object.values(scores).reduce((a, b) => a + b, 0);
  const others = AI_LABELS.filter((l) => !(l.text in scores));
  const rest = (1 - named) / others.length;
  return AI_LABELS.map((l) => ({ label: l.text, score: scores[l.text] ?? rest }));
}

describe("interpretScores", () => {
  it("adds up descriptions of the same category", () => {
    const r = interpretScores(
      fake({
        "a photo of a street drain or canal clogged with garbage": 0.4,
        "a photo of a drainage grate blocked by trash, leaves and mud": 0.3,
      }),
    );
    expect(r.ai_category).toBe("clogged_drain");
    expect(r.ai_is_waste).toBe(true);
    expect(r.ai_scores.clogged_drain).toBeGreaterThan(0.69);
  });

  it("flags a selfie as not waste", () => {
    const r = interpretScores(fake({ "a selfie or portrait of a person": 0.85 }));
    expect(r.ai_is_waste).toBe(false);
    expect(r.ai_scores.not_waste).toBeGreaterThan(0.85);
  });

  it("confidence is the top category's share of the waste score", () => {
    const r = interpretScores(fake({ "a photo of an overflowing trash bin": 0.6 }));
    expect(r.ai_category).toBe("overflowing_bin");
    expect(r.ai_confidence).toBeGreaterThan(0.6);
    expect(r.ai_confidence).toBeLessThanOrEqual(1);
  });

  it("ignores labels it does not know", () => {
    const r = interpretScores([{ label: "something else", score: 1 }]);
    expect(r.ai_category).toBeNull();
    expect(r.ai_is_waste).toBe(false);
  });
});

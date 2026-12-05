import type { Category } from "@/lib/types";
import { AI_LABELS, WASTE_THRESHOLD } from "./labels";

export type LabelScore = { label: string; score: number };

export type AiResult = {
  ai_category: Category | null;
  ai_is_waste: boolean;
  /** How sure the model is about ai_category (0–1). */
  ai_confidence: number;
  /** Total score per category, plus "not_waste". */
  ai_scores: Record<string, number>;
};

const round = (n: number) => Math.round(n * 1000) / 1000;

/**
 * Turns CLIP's per-description scores (they add up to 1) into one result:
 * add up the scores of descriptions that share a category, then pick the highest.
 */
export function interpretScores(scores: LabelScore[]): AiResult {
  const byText = new Map(AI_LABELS.map((l) => [l.text, l.category]));
  const totals: Record<string, number> = {};
  let notWaste = 0;

  for (const { label, score } of scores) {
    const category = byText.get(label);
    if (category === undefined) continue;
    if (category === null) notWaste += score;
    else totals[category] = (totals[category] ?? 0) + score;
  }

  const waste = Object.values(totals).reduce((a, b) => a + b, 0);
  const ranked = Object.entries(totals).sort((a, b) => b[1] - a[1]);
  const [topCategory, topScore] = ranked[0] ?? [null, 0];
  const isWaste = waste >= WASTE_THRESHOLD;

  return {
    ai_category: (topCategory as Category | null) ?? null,
    ai_is_waste: isWaste,
    // Share of the waste score that went to the top category.
    ai_confidence: round(waste > 0 ? topScore / waste : 0),
    ai_scores: Object.fromEntries([...ranked.map(([k, v]) => [k, round(v)]), ["not_waste", round(notWaste)]]),
  };
}

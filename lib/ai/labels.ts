import type { Category } from "@/lib/types";

/**
 * AI image classification setup.
 *
 * Model: OpenAI CLIP (ViT-B/32), converted for the browser by Xenova and run with
 * Transformers.js. CLIP compares a photo with a list of text descriptions and scores
 * how well each description matches ("zero-shot" = no extra training needed).
 * It runs entirely in the official's browser: free, no API key, photos never leave
 * our system.
 */
export const AI_MODEL = "Xenova/clip-vit-base-patch32";

/** The photo is compared with each description below. `category: null` means "not waste". */
export const AI_LABELS: { text: string; category: Category | null }[] = [
  { text: "a photo of a street drain or canal clogged with garbage", category: "clogged_drain" },
  { text: "a photo of a drainage grate blocked by trash, leaves and mud", category: "clogged_drain" },
  { text: "a photo of a pile of garbage dumped on the roadside", category: "illegal_dumping" },
  { text: "a photo of garbage bags thrown in an empty lot", category: "illegal_dumping" },
  { text: "a photo of an overflowing trash bin", category: "overflowing_bin" },
  { text: "a photo of a garbage can full of trash", category: "overflowing_bin" },
  { text: "a photo of plastic trash floating in a river, creek or canal", category: "waterway_trash" },
  { text: "a photo of a polluted waterway full of garbage", category: "waterway_trash" },
  { text: "a photo of scattered litter on the ground", category: "other" },
  // Not waste: used to catch wrong or prank photos.
  { text: "a selfie or portrait of a person", category: null },
  { text: "a photo of a clean street", category: null },
  { text: "a photo of food on a plate", category: null },
  { text: "a screenshot of a phone screen or a document", category: null },
  { text: "a photo of a pet or animal", category: null },
  { text: "a photo of the inside of a room", category: null },
  { text: "a photo of a clean river or nature landscape", category: null },
];

/** The photo counts as waste-related when the waste descriptions together score at least this much. */
export const WASTE_THRESHOLD = 0.5;

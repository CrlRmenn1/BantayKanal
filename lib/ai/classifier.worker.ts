/// <reference lib="webworker" />
// Runs CLIP in a background thread so the page does not freeze while it works.
import { env, pipeline, type ZeroShotImageClassificationPipeline } from "@huggingface/transformers";
import { AI_LABELS, AI_MODEL } from "./labels";

env.allowLocalModels = false; // download from the Hugging Face hub, then the browser caches it

let classifier: Promise<ZeroShotImageClassificationPipeline> | null = null;

function load() {
  classifier ??= pipeline("zero-shot-image-classification", AI_MODEL, {
    dtype: "q8", // 8-bit quantized: smaller download, same labels
    progress_callback: (p: { status: string; progress?: number; file?: string }) => {
      if (p.status === "progress") self.postMessage({ type: "progress", progress: p.progress ?? 0, file: p.file });
    },
  }) as Promise<ZeroShotImageClassificationPipeline>;
  return classifier;
}

self.onmessage = async (event: MessageEvent<{ id: number; imageUrl: string }>) => {
  const { id, imageUrl } = event.data;
  try {
    const clf = await load();
    self.postMessage({ id, type: "running" });
    const output = await clf(imageUrl, AI_LABELS.map((l) => l.text), { hypothesis_template: "{}" });
    self.postMessage({ id, type: "result", scores: output });
  } catch (err) {
    classifier = null; // allow a retry
    self.postMessage({ id, type: "error", message: err instanceof Error ? err.message : String(err) });
  }
};

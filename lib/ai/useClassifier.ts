"use client";

import { useCallback, useState } from "react";
import { interpretScores, type AiResult, type LabelScore } from "./interpret";

type Phase = "idle" | "loading-model" | "running" | "done" | "error";

let worker: Worker | null = null;
let nextId = 1;

function getWorker() {
  worker ??= new Worker(new URL("./classifier.worker.ts", import.meta.url), { type: "module" });
  return worker;
}

/** React hook: classify(photoUrl) → AiResult, with progress while the model downloads. */
export function useClassifier() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const classify = useCallback((imageUrl: string) => {
    const w = getWorker();
    const id = nextId++;
    setPhase("loading-model");
    setError(null);
    setProgress(0);

    return new Promise<AiResult>((resolve, reject) => {
      const onMessage = (event: MessageEvent) => {
        const msg = event.data;
        if (msg.type === "progress") {
          setProgress(Math.round(msg.progress));
          return;
        }
        if (msg.id !== id) return;
        if (msg.type === "running") {
          setPhase("running");
        } else if (msg.type === "result") {
          w.removeEventListener("message", onMessage);
          setPhase("done");
          resolve(interpretScores(msg.scores as LabelScore[]));
        } else if (msg.type === "error") {
          w.removeEventListener("message", onMessage);
          setPhase("error");
          setError(msg.message);
          reject(new Error(msg.message));
        }
      };
      w.addEventListener("message", onMessage);
      w.postMessage({ id, imageUrl });
    });
  }, []);

  return { classify, phase, progress, error };
}

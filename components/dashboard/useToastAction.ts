"use client";

import { useActionState } from "react";
import { toast } from "sonner";
import { initialState, type ActionState } from "@/lib/action-state";

/** useActionState + a toast for the result (green on success, red on error). */
export function useToastAction(
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>,
  onSuccess?: (state: ActionState) => void,
) {
  return useActionState(async (prev: ActionState, fd: FormData) => {
    const res = await action(prev, fd);
    if (res.ok) {
      toast.success(res.message ?? "Saved.");
      onSuccess?.(res);
    } else if (res.message) {
      toast.error(res.message);
    }
    return res;
  }, initialState);
}

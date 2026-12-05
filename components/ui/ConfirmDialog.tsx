"use client";

import { useRef, useState } from "react";
import { Button } from "./Button";

/**
 * A button that opens a confirmation dialog before running `onConfirm`.
 * Used for every delete in the app.
 */
export function ConfirmButton({
  label,
  title,
  body,
  confirmLabel = "Delete",
  onConfirm,
  variant = "danger",
  className = "",
}: {
  label: React.ReactNode;
  title: string;
  body: React.ReactNode;
  confirmLabel?: string;
  onConfirm: () => Promise<void>;
  variant?: "danger" | "secondary" | "primary";
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);

  return (
    <>
      <Button type="button" variant={variant} className={className} onClick={() => ref.current?.showModal()}>
        {label}
      </Button>
      <dialog
        ref={ref}
        className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-xl p-0 shadow-xl backdrop:bg-black/40"
        onCancel={(e) => busy && e.preventDefault()}
      >
        <div className="p-5">
          <h2 className="text-lg font-bold text-gray-900">{title}</h2>
          <div className="mt-2 text-sm text-gray-600">{body}</div>
          <div className="mt-5 flex justify-end gap-2">
            <Button type="button" variant="secondary" disabled={busy} onClick={() => ref.current?.close()}>
              Cancel
            </Button>
            <Button
              type="button"
              variant={variant === "danger" ? "danger" : "primary"}
              loading={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await onConfirm();
                } finally {
                  setBusy(false);
                  ref.current?.close();
                }
              }}
            >
              {confirmLabel}
            </Button>
          </div>
        </div>
      </dialog>
    </>
  );
}

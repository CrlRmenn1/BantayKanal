"use client";

import { Button } from "@/components/ui/Button";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto max-w-md rounded-xl border border-red-200 bg-white p-6 text-center">
      <h1 className="text-lg font-bold text-red-700">Something went wrong</h1>
      <p className="mt-2 text-sm text-gray-600">
        Please check your internet connection and try again. If it keeps happening, tell the barangay admin.
      </p>
      <Button className="mt-4" onClick={reset}>
        Try again
      </Button>
    </div>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { RefreshCw, TriangleAlert } from "lucide-react";

export default function DataUnavailable() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <div className="state-page">
      <div className="state-card" role="alert">
        <div className="state-head">
          <TriangleAlert size={20} strokeWidth={1.9} aria-hidden="true" />
          <h1>Results unavailable</h1>
        </div>
        <p>The results data could not be loaded. Try again in a moment.</p>
        <div className="state-actions">
          <button
            type="button"
            className="btn btn-primary"
            disabled={pending}
            onClick={() => startTransition(() => router.refresh())}
          >
            <RefreshCw size={15} strokeWidth={2} aria-hidden="true" />
            {pending ? "Trying again…" : "Try again"}
          </button>
        </div>
      </div>
    </div>
  );
}

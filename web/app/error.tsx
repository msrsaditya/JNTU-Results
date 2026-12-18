"use client";

import { useEffect } from "react";
import { TriangleAlert } from "lucide-react";

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="page">
      <div className="state-page">
        <div className="state-card" role="alert">
          <div className="state-head">
            <TriangleAlert size={20} strokeWidth={1.9} aria-hidden="true" />
            <h1>Page could not be loaded</h1>
          </div>
          <p>Something went wrong while loading this page. Try again.</p>
          <div className="state-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => reset()}
            >
              Try again
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

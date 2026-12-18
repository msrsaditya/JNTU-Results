import type { Metadata } from "next";
import Link from "next/link";
import { SearchX } from "lucide-react";

export const metadata: Metadata = { title: "Record not found" };

export default function NotFound() {
  return (
    <div className="page">
      <div className="state-page">
        <div className="state-card">
          <div className="state-head">
            <SearchX size={20} strokeWidth={1.9} aria-hidden="true" />
            <h1>Record not found</h1>
          </div>
          <p>
            This roll number is not an active student record. Check the roll
            number or search for an active student.
          </p>
          <div className="state-actions">
            <Link href="/" className="btn btn-primary">
              Back to Overview
            </Link>
            <Link href="/students" className="btn">
              Open a student record
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

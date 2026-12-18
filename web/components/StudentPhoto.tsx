"use client";

import { useState } from "react";
import { UserRound } from "lucide-react";

function initialsOf(fullName: string | null): string {
  if (!fullName) return "";
  const words = fullName.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
}

export default function StudentPhoto({
  hallTicket,
  fullName,
  hasPhoto,
}: {
  hallTicket: string;
  fullName: string | null;
  hasPhoto: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const initials = initialsOf(fullName);

  if (!hasPhoto || failed) {
    return (
      <div
        className="photo-placeholder"
        role="img"
        aria-label="No student photo on record"
      >
        {initials ? (
          <span className="photo-placeholder-initials" aria-hidden="true">
            {initials}
          </span>
        ) : (
          <UserRound size={30} strokeWidth={1.5} aria-hidden="true" />
        )}
        <span>No photo on record</span>
      </div>
    );
  }

  return (
    <img
      src={`/api/students/${encodeURIComponent(hallTicket)}/photo`}
      alt={`Student photo of ${fullName ?? hallTicket}`}
      width={150}
      height={180}
      onError={() => setFailed(true)}
    />
  );
}

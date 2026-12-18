"use client";

import { useId, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";

type DisclosureProps = {
  label: string;
  openLabel?: string;
  children: ReactNode;
  defaultOpen?: boolean;
  className?: string;
  meta?: ReactNode;
};

export default function Disclosure({
  label,
  openLabel,
  children,
  defaultOpen = false,
  className = "",
  meta,
}: DisclosureProps) {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = useId();
  const shownLabel = open ? (openLabel ?? label) : label;

  return (
    <div className={`disclosure ${className}`.trim()} data-open={open}>
      <button
        type="button"
        className="disclosure-trigger"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen((value) => !value)}
      >
        <span>{shownLabel}</span>
        {meta ? <span className="disclosure-meta">{meta}</span> : null}
        <ChevronDown
          className="disclosure-icon"
          size={16}
          strokeWidth={2}
          aria-hidden="true"
        />
      </button>
      {open ? (
        <div id={panelId} className="disclosure-panel">
          {children}
        </div>
      ) : null}
    </div>
  );
}

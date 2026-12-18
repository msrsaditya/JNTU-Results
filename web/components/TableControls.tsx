"use client";

import { useCallback, useEffect, useState } from "react";
import {
  DEFAULT_TABLE_LIMIT,
  effectiveTableLimit,
  parseTableLimit,
  readStoredTableLimit,
  showingCaption,
  writeStoredTableLimit,
} from "@/lib/tableLimit";

export function useTableLimit(tableId: string, totalRows: number) {
  const [committed, setCommitted] = useState(DEFAULT_TABLE_LIMIT);
  const [draft, setDraft] = useState(String(DEFAULT_TABLE_LIMIT));

  useEffect(() => {
    let storage: Storage | null = null;
    try {
      storage = window.sessionStorage;
    } catch {
      storage = null;
    }
    const stored = readStoredTableLimit(storage, tableId);
    setCommitted(stored);
    setDraft(String(stored));
  }, [tableId]);

  const persist = useCallback(
    (value: number) => {
      try {
        writeStoredTableLimit(window.sessionStorage, tableId, value);
      } catch {}
    },
    [tableId],
  );

  const commit = useCallback(() => {
    const parsed = parseTableLimit(draft);
    if (parsed === null) {
      setDraft(String(committed));
      return;
    }
    setCommitted(parsed);
    setDraft(String(parsed));
    persist(parsed);
  }, [committed, draft, persist]);

  const showAll = useCallback(() => {
    if (totalRows <= 0) return;
    const total = Math.trunc(totalRows);
    setCommitted(total);
    setDraft(String(total));
    persist(total);
  }, [persist, totalRows]);

  const limit = effectiveTableLimit(committed, totalRows);
  return {
    committed,
    draft,
    setDraft,
    commit,
    showAll,
    limit,
    total: Math.max(0, Math.trunc(totalRows)),
    disabled: totalRows <= 0,
    caption: showingCaption(totalRows, committed),
  };
}

type TableLimitControlsProps = {
  tableName: string;
  disabled: boolean;
  draft: string;
  captionId?: string;
  onDraftChange: (value: string) => void;
  onCommit: () => void;
  onShowAll: () => void;
};

export function TableLimitControls({
  tableName,
  disabled,
  draft,
  captionId,
  onDraftChange,
  onCommit,
  onShowAll,
}: TableLimitControlsProps) {
  return (
    <div className="table-controls" data-disabled={disabled ? "true" : "false"}>
      <label className="table-limit-field">
        <span>Show</span>
        <input
          className="table-limit-input"
          type="number"
          min={1}
          step={1}
          inputMode="numeric"
          value={draft}
          disabled={disabled}
          aria-label={`Show entries for ${tableName}`}
          aria-describedby={captionId}
          onChange={(event) => onDraftChange(event.target.value)}
          onBlur={onCommit}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              onCommit();
            }
          }}
        />
        <span>entries</span>
      </label>
      <button
        type="button"
        className="btn btn-table"
        disabled={disabled}
        aria-label={`Show all rows in ${tableName}`}
        onClick={onShowAll}
      >
        Show all
      </button>
    </div>
  );
}

export function TableCaption({
  caption,
  id,
}: {
  caption: string;
  id?: string;
}) {
  return (
    <span id={id} className="table-caption" aria-live="polite">
      {caption}
    </span>
  );
}

export function TableEmptyMessage() {
  return (
    <p className="table-empty" role="status">
      No entries to show.
    </p>
  );
}

type TableToolbarProps = {
  tableName: string;
  caption: string;
  captionId?: string;
  disabled: boolean;
  draft: string;
  onDraftChange: (value: string) => void;
  onCommit: () => void;
  onShowAll: () => void;
};

export function TableToolbar({
  tableName,
  caption,
  captionId,
  disabled,
  draft,
  onDraftChange,
  onCommit,
  onShowAll,
}: TableToolbarProps) {
  return (
    <div className="table-toolbar">
      <TableCaption caption={caption} id={captionId} />
      <TableLimitControls
        tableName={tableName}
        disabled={disabled}
        draft={draft}
        captionId={captionId}
        onDraftChange={onDraftChange}
        onCommit={onCommit}
        onShowAll={onShowAll}
      />
    </div>
  );
}

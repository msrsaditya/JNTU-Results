export const DEFAULT_TABLE_LIMIT = 10;
export const TABLE_LIMIT_STORAGE_PREFIX = "jntu-table-limit:";

export function tableLimitStorageKey(tableId: string): string {
  return `${TABLE_LIMIT_STORAGE_PREFIX}${tableId}`;
}

export function parseTableLimit(raw: string): number | null {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed) || parsed < 1) return null;
  return parsed;
}

type ReadableStorage = Pick<Storage, "getItem">;

export function readStoredTableLimit(
  storage: ReadableStorage | null | undefined,
  tableId: string,
): number {
  if (!storage) return DEFAULT_TABLE_LIMIT;
  try {
    const parsed = parseTableLimit(
      storage.getItem(tableLimitStorageKey(tableId)) ?? "",
    );
    return parsed ?? DEFAULT_TABLE_LIMIT;
  } catch {
    return DEFAULT_TABLE_LIMIT;
  }
}

export function writeStoredTableLimit(
  storage: Pick<Storage, "setItem"> | null | undefined,
  tableId: string,
  requested: number,
): void {
  if (!storage) return;
  try {
    storage.setItem(tableLimitStorageKey(tableId), String(requested));
  } catch {}
}

export function effectiveTableLimit(
  requested: number,
  totalRows: number,
): number {
  if (!Number.isFinite(totalRows) || totalRows <= 0) return 0;
  const safeRequested =
    Number.isFinite(requested) && requested >= 1
      ? Math.trunc(requested)
      : DEFAULT_TABLE_LIMIT;
  return Math.min(safeRequested, Math.trunc(totalRows));
}

export function visibleTableRows<T>(rows: T[], requested: number): T[] {
  return rows.slice(0, effectiveTableLimit(requested, rows.length));
}

export function showingCaption(totalRows: number, requested: number): string {
  const total = Math.max(0, Math.trunc(totalRows));
  return `Showing ${effectiveTableLimit(requested, total)} of ${total}`;
}

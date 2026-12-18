export type LoadResult<T> =
  | { ok: true; data: T }
  | { ok: false; message: string };

export function safeLoad<T>(loader: () => T): LoadResult<T> {
  try {
    return { ok: true, data: loader() };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { ok: false, message };
  }
}

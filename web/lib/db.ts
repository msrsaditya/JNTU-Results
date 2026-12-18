import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";

const LFS_POINTER_PREFIX = "version https://git-lfs.github.com/spec/v1";

type DbGlobal = typeof globalThis & {
  __jntuResultsDb?: Database.Database;
  __jntuResultsDbPath?: string;
};

const globalForDb = globalThis as DbGlobal;

export class DatabaseUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DatabaseUnavailableError";
  }
}

export function resolveDbPath(): string {
  const configured = process.env.RESULTS_DB_PATH;
  if (configured && configured.trim() !== "") return path.resolve(configured);

  const candidates = [
    path.resolve(process.cwd(), "..", "Results.db"),
    path.resolve(process.cwd(), "Results.db"),
    path.resolve(process.cwd(), "..", "..", "Results.db"),
  ];
  return (
    candidates.find((candidate) => fs.existsSync(candidate)) ?? candidates[0]
  );
}

export function isLfsPointerFile(filePath: string): boolean {
  try {
    const fd = fs.openSync(filePath, "r");
    try {
      const buffer = Buffer.alloc(LFS_POINTER_PREFIX.length);
      const bytesRead = fs.readSync(fd, buffer, 0, buffer.length, 0);
      return buffer
        .subarray(0, bytesRead)
        .toString("utf8")
        .startsWith(LFS_POINTER_PREFIX);
    } finally {
      fs.closeSync(fd);
    }
  } catch {
    return false;
  }
}

export function assertDatabaseReadable(filePath: string): void {
  if (!fs.existsSync(filePath)) {
    throw new DatabaseUnavailableError(
      `Results database not found at ${filePath}. Run the data pipeline or set RESULTS_DB_PATH to a valid SQLite database.`,
    );
  }
  if (isLfsPointerFile(filePath)) {
    throw new DatabaseUnavailableError(
      `${filePath} is a Git LFS pointer, not a SQLite database. Install git-lfs and run "git lfs pull" to fetch it.`,
    );
  }
  const fd = fs.openSync(filePath, "r");
  try {
    const header = Buffer.alloc(16);
    fs.readSync(fd, header, 0, header.length, 0);
    if (header.toString("utf8") !== "SQLite format 3\u0000") {
      throw new DatabaseUnavailableError(
        `${filePath} is not a readable SQLite database.`,
      );
    }
  } finally {
    fs.closeSync(fd);
  }
}

export function getDb(): Database.Database {
  const dbPath = resolveDbPath();
  if (
    globalForDb.__jntuResultsDb &&
    globalForDb.__jntuResultsDbPath === dbPath
  ) {
    return globalForDb.__jntuResultsDb;
  }

  assertDatabaseReadable(dbPath);

  if (
    globalForDb.__jntuResultsDb &&
    globalForDb.__jntuResultsDbPath !== dbPath
  ) {
    try {
      globalForDb.__jntuResultsDb.close();
    } catch {}
  }

  let db: Database.Database;
  try {
    db = new Database(dbPath, { readonly: true, fileMustExist: true });
    db.pragma("busy_timeout = 5000");
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new DatabaseUnavailableError(
      `Unable to open ${dbPath} read-only: ${detail}`,
    );
  }

  globalForDb.__jntuResultsDb = db;
  globalForDb.__jntuResultsDbPath = dbPath;
  return db;
}

export function resetDbConnection(): void {
  if (globalForDb.__jntuResultsDb) {
    try {
      globalForDb.__jntuResultsDb.close();
    } catch {}
  }
  globalForDb.__jntuResultsDb = undefined;
  globalForDb.__jntuResultsDbPath = undefined;
}

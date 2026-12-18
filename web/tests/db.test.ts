import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  DatabaseUnavailableError,
  assertDatabaseReadable,
  getDb,
  isLfsPointerFile,
  resetDbConnection,
} from "@/lib/db";

const originalDbPath = process.env.RESULTS_DB_PATH;

afterEach(() => {
  resetDbConnection();
  if (originalDbPath === undefined) delete process.env.RESULTS_DB_PATH;
  else process.env.RESULTS_DB_PATH = originalDbPath;
});

describe("database safety checks", () => {
  it("detects Git LFS pointer files and invalid SQLite headers", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "jntu-results-db-"));
    try {
      const pointer = path.join(dir, "pointer.db");
      fs.writeFileSync(
        pointer,
        "version https://git-lfs.github.com/spec/v1\noid sha256:abc\nsize 12345\n",
      );
      expect(isLfsPointerFile(pointer)).toBe(true);
      expect(() => assertDatabaseReadable(pointer)).toThrow(
        DatabaseUnavailableError,
      );
      expect(() => assertDatabaseReadable(pointer)).toThrow(/Git LFS pointer/);

      const corrupt = path.join(dir, "corrupt.db");
      fs.writeFileSync(corrupt, "not a sqlite database at all");
      expect(isLfsPointerFile(corrupt)).toBe(false);
      expect(() => assertDatabaseReadable(corrupt)).toThrow(
        /not a readable SQLite database/,
      );

      const missing = path.join(dir, "missing.db");
      expect(() => assertDatabaseReadable(missing)).toThrow(
        /Results database not found/,
      );
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("opens Results.db read-only and refuses a missing RESULTS_DB_PATH override", () => {
    process.env.RESULTS_DB_PATH = path.resolve(
      import.meta.dirname,
      "..",
      "..",
      "Results.db",
    );
    resetDbConnection();
    const db = getDb();
    const row = db
      .prepare("SELECT COUNT(*) AS count FROM students WHERE status = 'ACTIVE'")
      .get() as {
      count: number;
    };
    expect(row.count).toBe(71);
    expect(() =>
      db.prepare("CREATE TABLE should_fail (id INTEGER)").run(),
    ).toThrow();

    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "jntu-results-missing-"));
    try {
      process.env.RESULTS_DB_PATH = path.join(dir, "missing.db");
      expect(() => getDb()).toThrow(DatabaseUnavailableError);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});

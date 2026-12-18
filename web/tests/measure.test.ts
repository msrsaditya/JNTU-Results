import { describe, expect, it } from "vitest";
import { median } from "@/lib/analytics";
import {
  DEFAULT_MEASURE,
  isMeasure,
  MEASURE_STORAGE_KEY,
  measureLabel,
  measureLower,
  selectMeasureValue,
} from "@/lib/measure";
import {
  DEFAULT_TABLE_LIMIT,
  effectiveTableLimit,
  parseTableLimit,
  readStoredTableLimit,
  showingCaption,
  tableLimitStorageKey,
  visibleTableRows,
  writeStoredTableLimit,
} from "@/lib/tableLimit";

describe("median helper", () => {
  it("returns null for an empty list", () => {
    expect(median([])).toBeNull();
  });

  it("returns the middle value for odd counts without mutating input", () => {
    const values = [9, 7, 8];
    expect(median(values)).toBe(8);
    expect(values).toEqual([9, 7, 8]);
  });

  it("averages the two middle values for even counts", () => {
    expect(median([10, 7, 9, 8])).toBe(8.5);
    expect(median([7.1, 7.1])).toBeCloseTo(7.1, 10);
    expect(median([8, 8, 8, 8, 8, 8])).toBe(8);
  });

  it("handles a single value and duplicates", () => {
    expect(median([6.25])).toBe(6.25);
    expect(median([7, 7, 9, 9])).toBe(8);
  });
});

describe("measure helpers", () => {
  it("defines Average as the default and validates stored values", () => {
    expect(DEFAULT_MEASURE).toBe("average");
    expect(MEASURE_STORAGE_KEY).toBe("jntu-measure");
    expect(isMeasure("average")).toBe(true);
    expect(isMeasure("median")).toBe(true);
    expect(isMeasure("mean")).toBe(false);
    expect(isMeasure(null)).toBe(false);
  });

  it("exposes consistent labels", () => {
    expect(measureLabel("average")).toBe("Average");
    expect(measureLabel("median")).toBe("Median");
    expect(measureLower("average")).toBe("average");
    expect(measureLower("median")).toBe("median");
  });

  it("selects the requested value and treats missing values as null", () => {
    expect(selectMeasureValue(7.97, 7.99, "average")).toBe(7.97);
    expect(selectMeasureValue(7.97, 7.99, "median")).toBe(7.99);
    expect(selectMeasureValue(undefined, 7.99, "average")).toBeNull();
    expect(selectMeasureValue(7.97, null, "median")).toBeNull();
    expect(selectMeasureValue(Number.NaN, 7.99, "average")).toBeNull();
    expect(selectMeasureValue(7.97, 7.99, "median")).not.toBeNull();
  });
});

describe("table limit helpers", () => {
  it("validates whole positive numbers silently", () => {
    expect(parseTableLimit("10")).toBe(10);
    expect(parseTableLimit(" 3 ")).toBe(3);
    expect(parseTableLimit("0010")).toBe(10);
    expect(parseTableLimit("0")).toBeNull();
    expect(parseTableLimit("-1")).toBeNull();
    expect(parseTableLimit("2.5")).toBeNull();
    expect(parseTableLimit("1e3")).toBeNull();
    expect(parseTableLimit("abc")).toBeNull();
    expect(parseTableLimit("")).toBeNull();
    expect(parseTableLimit("999999999999999999999")).toBeNull();
  });

  it("clamps requested limits to the available rows", () => {
    expect(DEFAULT_TABLE_LIMIT).toBe(10);
    expect(effectiveTableLimit(10, 71)).toBe(10);
    expect(effectiveTableLimit(200, 71)).toBe(71);
    expect(effectiveTableLimit(10, 2)).toBe(2);
    expect(effectiveTableLimit(10, 0)).toBe(0);
    expect(effectiveTableLimit(Number.NaN, 5)).toBe(5);
    expect(effectiveTableLimit(-3, 5)).toBe(5);
    expect(visibleTableRows([1, 2, 3, 4], 2)).toEqual([1, 2]);
    expect(visibleTableRows([1, 2, 3, 4], 100)).toEqual([1, 2, 3, 4]);
  });

  it("formats captions for limited, all-visible, and zero-row tables", () => {
    expect(showingCaption(71, 10)).toBe("Showing 10 of 71");
    expect(showingCaption(71, 200)).toBe("Showing 71 of 71");
    expect(showingCaption(43, 10)).toBe("Showing 10 of 43");
    expect(showingCaption(0, 10)).toBe("Showing 0 of 0");
  });

  it("persists limits per table in the given session storage", () => {
    const values = new Map<string, string>();
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => {
        values.set(key, value);
      },
    };
    expect(tableLimitStorageKey("subjects-hardest")).toBe(
      "jntu-table-limit:subjects-hardest",
    );
    expect(readStoredTableLimit(storage, "toppers-top-students")).toBe(10);
    writeStoredTableLimit(storage, "toppers-top-students", 25);
    writeStoredTableLimit(storage, "subjects-easiest", 4);
    expect(values.get("jntu-table-limit:toppers-top-students")).toBe("25");
    expect(readStoredTableLimit(storage, "toppers-top-students")).toBe(25);
    expect(readStoredTableLimit(storage, "subjects-easiest")).toBe(4);
    expect(readStoredTableLimit(storage, "subjects-hardest")).toBe(10);
    values.set("jntu-table-limit:broken", "not-a-number");
    expect(readStoredTableLimit(storage, "broken")).toBe(10);
    expect(readStoredTableLimit(null, "toppers-top-students")).toBe(10);
  });
});

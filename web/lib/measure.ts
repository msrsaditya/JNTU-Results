export type Measure = "average" | "median";

export const DEFAULT_MEASURE: Measure = "average";
export const MEASURE_STORAGE_KEY = "jntu-measure";

export function isMeasure(value: unknown): value is Measure {
  return value === "average" || value === "median";
}

export function measureLabel(measure: Measure): string {
  return measure === "average" ? "Average" : "Median";
}

export function measureLower(measure: Measure): string {
  return measure === "average" ? "average" : "median";
}

export function selectMeasureValue(
  average: number | null | undefined,
  median: number | null | undefined,
  measure: Measure,
): number | null {
  const value = measure === "average" ? average : median;
  return value === null || value === undefined || Number.isNaN(value)
    ? null
    : value;
}

import { formatFixedHalfUp, numericValue } from "@/lib/format";
import type { Measure } from "@/lib/measure";
import type {
  BacklogRow,
  BacklogSummary,
  CgpaRecord,
  CohortStatistic,
  ConsistentPerformer,
  ExamHistoryRecord,
  SemesterAverage,
  SemesterRecord,
  SemesterTopper,
  StudentHistoryRecord,
  SubjectStatistic,
} from "@/lib/types";

export const FAIL_GRADE_TOKENS = new Set(["F", "AB", "ABSENT"]);
export const MIN_STUDENTS_FOR_SUBJECT_STATS = 5;
export const CONSISTENT_MEAN_SGPA_THRESHOLD = 7.5;

export function isFailedAttempt(grade: unknown, gradePoints: unknown): boolean {
  const token = String(grade ?? "")
    .trim()
    .toUpperCase();
  const points = numericValue(gradePoints);
  return FAIL_GRADE_TOKENS.has(token) || points === 0;
}

export const EXCLUDED_SUBJECT_TERMS = [
  "LAB",
  "LABORATORY",
  "PROJECT",
  "INTERNSHIP",
  "SEMINAR",
  "WORKSHOP",
  "MINI",
  "TERM PAPER",
  "COMPREHENSIVE",
] as const;

export function isPureSubject(subjectName: string | null | undefined): boolean {
  if (!subjectName) return false;
  const upperName = String(subjectName).toUpperCase();
  return !EXCLUDED_SUBJECT_TERMS.some((term) => upperName.includes(term));
}

export function mean(values: number[]): number {
  if (values.length === 0) return 0;
  let sum = 0;
  let compensation = 0;
  for (const value of values) {
    const adjusted = value - compensation;
    const next = sum + adjusted;
    compensation = next - sum - adjusted;
    sum = next;
  }
  return sum / values.length;
}

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[middle];
  return (sorted[middle - 1] + sorted[middle]) / 2;
}

export function sampleStdDev(values: number[]): number {
  if (values.length < 2) return 0;
  const avg = mean(values);
  const squared = values.reduce((sum, value) => sum + (value - avg) ** 2, 0);
  return Math.sqrt(squared / (values.length - 1));
}

export function quantileLinear(
  sortedValues: number[],
  probability: number,
): number {
  if (sortedValues.length === 0) return 0;
  if (sortedValues.length === 1) return sortedValues[0];
  const position = (sortedValues.length - 1) * probability;
  const lower = Math.floor(position);
  const upper = Math.ceil(position);
  if (lower === upper) return sortedValues[lower];
  const weight = position - lower;
  return (
    sortedValues[lower] + (sortedValues[upper] - sortedValues[lower]) * weight
  );
}

export type BoxStats = {
  min: number;
  q1: number;
  median: number;
  q3: number;
  max: number;
  lowerWhisker: number;
  upperWhisker: number;
  outliers: number[];
  values: number[];
};

export function computeBoxStats(inputValues: number[]): BoxStats {
  const values = [...inputValues]
    .filter((value) => Number.isFinite(value))
    .sort((a, b) => a - b);
  if (values.length === 0) {
    return {
      min: 0,
      q1: 0,
      median: 0,
      q3: 0,
      max: 0,
      lowerWhisker: 0,
      upperWhisker: 0,
      outliers: [],
      values: [],
    };
  }
  const q1 = quantileLinear(values, 0.25);
  const med = quantileLinear(values, 0.5);
  const q3 = quantileLinear(values, 0.75);
  const iqr = q3 - q1;
  const lowerFence = q1 - 1.5 * iqr;
  const upperFence = q3 + 1.5 * iqr;
  const inliers = values.filter(
    (value) => value >= lowerFence && value <= upperFence,
  );
  const lowerWhisker = inliers.length > 0 ? Math.min(...inliers) : values[0];
  const upperWhisker =
    inliers.length > 0 ? Math.max(...inliers) : values[values.length - 1];
  const outliers = values.filter(
    (value) => value < lowerWhisker || value > upperWhisker,
  );
  return {
    min: values[0],
    q1,
    median: med,
    q3,
    max: values[values.length - 1],
    lowerWhisker,
    upperWhisker,
    outliers,
    values,
  };
}

export type HistogramBin = {
  lower: number;
  upper: number;
  midpoint: number;
  count: number;
};

export function computeHistogram(
  values: number[],
  binCount = 30,
): HistogramBin[] {
  const numeric = values.filter((value) => Number.isFinite(value));
  if (numeric.length === 0) return [];
  const minimum = Math.min(...numeric);
  const maximum = Math.max(...numeric);
  if (minimum === maximum) {
    return [
      {
        lower: minimum,
        upper: maximum,
        midpoint: minimum,
        count: numeric.length,
      },
    ];
  }
  const width = (maximum - minimum) / binCount;
  const bins: HistogramBin[] = Array.from({ length: binCount }, (_, index) => {
    const lower = minimum + index * width;
    return {
      lower,
      upper: index === binCount - 1 ? maximum : minimum + (index + 1) * width,
      midpoint: lower + width / 2,
      count: 0,
    };
  });
  for (const value of numeric) {
    const index = Math.min(binCount - 1, Math.floor((value - minimum) / width));
    bins[index].count += 1;
  }
  return bins;
}

export function roundTo2(value: number): number {
  return Number(formatFixedHalfUp(value, 2));
}

export function computeSgpaTrend(
  values: Array<number | null | undefined>,
): number {
  const valid = values
    .map((value) => numericValue(value))
    .filter(
      (value): value is number => value !== null && value > 0 && value <= 10,
    );
  if (valid.length < 2) return 0;
  return roundTo2(valid[valid.length - 1] - valid[0]);
}

type WorkingAttempt = {
  id: number;
  order: number;
  gradePoints: number | null;
  failed: boolean;
};

export function computeSubjectStatistics(
  rows: ExamHistoryRecord[],
): SubjectStatistic[] {
  type SubjectAccumulator = {
    subject: string;
    type: string;
    attemptsByStudent: Map<string, WorkingAttempt[]>;
  };
  const groups = new Map<string, SubjectAccumulator>();

  rows.forEach((row, order) => {
    if (!isPureSubject(row.subjectName)) return;
    const subjectName = String(row.subjectName).trim();
    const subjectType = String(row.subjectType ?? "").trim();
    const gradeText = String(row.grade ?? "")
      .trim()
      .toUpperCase();
    if (gradeText === "CMP") return;
    const groupKey = JSON.stringify([subjectName, subjectType]);
    let group = groups.get(groupKey);
    if (!group) {
      group = {
        subject: subjectName,
        type: subjectType,
        attemptsByStudent: new Map(),
      };
      groups.set(groupKey, group);
    }
    const attempts = group.attemptsByStudent.get(row.hallTicket) ?? [];
    attempts.push({
      id: row.id,
      order,
      gradePoints: numericValue(row.gradePoints),
      failed: isFailedAttempt(row.grade, row.gradePoints),
    });
    group.attemptsByStudent.set(row.hallTicket, attempts);
  });

  if (groups.size === 0) return [];

  return [...groups.values()]
    .map((group) => {
      const bestValues: number[] = [];
      let failedStudents = 0;
      let failedAttempts = 0;
      let repeatFailedStudents = 0;
      let maxFailedAttempts = 0;
      let neverCleared = 0;
      let failedAttemptsAfterPass = 0;
      let triangularTotal = 0;

      for (const attempts of group.attemptsByStudent.values()) {
        attempts.sort((a, b) => a.id - b.id || a.order - b.order);

        let passed = false;
        let failedBeforeFirstPass = 0;
        let bestGradePoints: number | null = null;
        for (const attempt of attempts) {
          if (attempt.gradePoints !== null) {
            bestGradePoints =
              bestGradePoints === null
                ? attempt.gradePoints
                : Math.max(bestGradePoints, attempt.gradePoints);
          }
          if (attempt.failed) {
            if (passed) failedAttemptsAfterPass += 1;
            else failedBeforeFirstPass += 1;
          } else if (!passed) {
            passed = true;
          }
        }
        if (bestGradePoints !== null) bestValues.push(bestGradePoints);

        if (failedBeforeFirstPass >= 1) failedStudents += 1;
        if (failedBeforeFirstPass >= 2) repeatFailedStudents += 1;
        failedAttempts += failedBeforeFirstPass;
        maxFailedAttempts = Math.max(maxFailedAttempts, failedBeforeFirstPass);
        if (!passed) neverCleared += 1;
        triangularTotal +=
          (failedBeforeFirstPass * (failedBeforeFirstPass + 1)) / 2;
      }

      const students = group.attemptsByStudent.size;
      return {
        subject: group.subject,
        type: group.type,
        students,
        failedStudents,
        failedShare: students > 0 ? (failedStudents / students) * 100 : 0,
        failedAttempts,
        repeatFailedStudents,
        failedAttemptsAfterPass,
        maxFailedAttempts,
        neverCleared,
        failureScore: students > 0 ? triangularTotal / students : 0,
        avgCgpa: bestValues.length > 0 ? mean(bestValues) : 0,
        medianCgpa: median(bestValues) ?? 0,
        maxCgpa: bestValues.length > 0 ? Math.max(...bestValues) : 0,
      };
    })
    .sort((a, b) => {
      if (a.subject !== b.subject) return a.subject < b.subject ? -1 : 1;
      return a.type < b.type ? -1 : a.type > b.type ? 1 : 0;
    });
}

export function isQualifyingSubject(row: SubjectStatistic): boolean {
  return row.students >= MIN_STUDENTS_FOR_SUBJECT_STATS;
}

export function sortHardSubjects(rows: SubjectStatistic[]): SubjectStatistic[] {
  return [...rows].sort((a, b) => {
    if (b.failureScore !== a.failureScore)
      return b.failureScore - a.failureScore;
    if (b.failedStudents !== a.failedStudents)
      return b.failedStudents - a.failedStudents;
    if (a.avgCgpa !== b.avgCgpa) return a.avgCgpa - b.avgCgpa;
    if (a.subject !== b.subject) return a.subject < b.subject ? -1 : 1;
    return a.type < b.type ? -1 : a.type > b.type ? 1 : 0;
  });
}

export function sortEasySubjects(
  rows: SubjectStatistic[],
  measure: Measure,
): SubjectStatistic[] {
  return [...rows].sort((a, b) => {
    if (measure === "median") {
      if (b.medianCgpa !== a.medianCgpa) return b.medianCgpa - a.medianCgpa;
      if (b.avgCgpa !== a.avgCgpa) return b.avgCgpa - a.avgCgpa;
    } else if (b.avgCgpa !== a.avgCgpa) {
      return b.avgCgpa - a.avgCgpa;
    }
    if (a.subject !== b.subject) return a.subject < b.subject ? -1 : 1;
    return a.type < b.type ? -1 : a.type > b.type ? 1 : 0;
  });
}

export function computeSemesterToppers(
  semesterRows: SemesterRecord[],
): SemesterTopper[] {
  const semesters = [
    ...new Set(semesterRows.map((row) => row.semester)),
  ].sort();
  const toppers: SemesterTopper[] = [];
  for (const semester of semesters) {
    const rows = semesterRows.filter((row) => row.semester === semester);
    if (rows.length === 0) continue;
    const maxSgpa = Math.max(...rows.map((row) => row.sgpa));
    const topRows = rows
      .filter((row) => row.sgpa === maxSgpa)
      .sort((a, b) =>
        a.hallTicket < b.hallTicket ? -1 : a.hallTicket > b.hallTicket ? 1 : 0,
      );
    const top = topRows[0];
    const name =
      topRows.length > 1
        ? `${top.fullName ?? ""} (+${topRows.length - 1})`
        : (top.fullName ?? "");
    toppers.push({
      semester,
      hallTicket: top.hallTicket,
      name,
      sgpa: maxSgpa,
    });
  }
  return toppers;
}

export function computeConsistentPerformerCandidates(
  cgpaRows: CgpaRecord[],
  semesterRows: SemesterRecord[],
): ConsistentPerformer[] {
  const cgpaByTicket = new Map(cgpaRows.map((row) => [row.hallTicket, row]));
  const semesterValues = new Map<string, number[]>();
  for (const row of semesterRows) {
    const values = semesterValues.get(row.hallTicket) ?? [];
    values.push(row.sgpa);
    semesterValues.set(row.hallTicket, values);
  }

  const performers: ConsistentPerformer[] = [];
  for (const [hallTicket, values] of semesterValues) {
    const cgpa = cgpaByTicket.get(hallTicket);
    if (!cgpa) continue;
    const batchRank =
      1 + cgpaRows.filter((row) => row.regularCgpa > cgpa.regularCgpa).length;
    performers.push({
      hallTicket,
      fullName: cgpa.fullName,
      meanSgpa: mean(values),
      medianSgpa: median(values),
      stdDev: sampleStdDev(values),
      regularCgpa: cgpa.regularCgpa,
      batchRank,
    });
  }
  return performers.sort((a, b) => a.hallTicket.localeCompare(b.hallTicket));
}

export function qualifiesAsConsistentPerformer(
  row: ConsistentPerformer,
  measure: Measure,
): boolean {
  const value = measure === "average" ? row.meanSgpa : row.medianSgpa;
  return value !== null && value >= CONSISTENT_MEAN_SGPA_THRESHOLD;
}

function compareNullableDesc(a: number | null, b: number | null): number {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return b - a;
}

function compareConsistentTieBreak(
  a: ConsistentPerformer,
  b: ConsistentPerformer,
  measure: Measure,
): number {
  if (measure === "median") {
    const medianDiff = compareNullableDesc(a.medianSgpa, b.medianSgpa);
    if (medianDiff !== 0) return medianDiff;
  }
  if (b.meanSgpa !== a.meanSgpa) return b.meanSgpa - a.meanSgpa;
  if (b.regularCgpa !== a.regularCgpa) return b.regularCgpa - a.regularCgpa;
  return a.hallTicket.localeCompare(b.hallTicket);
}

export function sortConsistentPerformers(
  performers: ConsistentPerformer[],
  measure: Measure,
): ConsistentPerformer[] {
  return [...performers].sort((a, b) => {
    if (a.stdDev !== b.stdDev) return a.stdDev - b.stdDev;
    return compareConsistentTieBreak(a, b, measure);
  });
}

export function computeConsistentPerformers(
  cgpaRows: CgpaRecord[],
  semesterRows: SemesterRecord[],
  measure: Measure = "average",
  limit: number | null = 10,
): ConsistentPerformer[] {
  const qualifying = computeConsistentPerformerCandidates(
    cgpaRows,
    semesterRows,
  ).filter((row) => qualifiesAsConsistentPerformer(row, measure));
  const sorted = sortConsistentPerformers(qualifying, measure);
  return limit === null ? sorted : sorted.slice(0, limit);
}

export function computeSemesterAverages(
  semesterRows: SemesterRecord[],
): SemesterAverage[] {
  const grouped = new Map<string, number[]>();
  for (const row of semesterRows) {
    if (!(row.sgpa > 0 && row.sgpa <= 10)) continue;
    const values = grouped.get(row.semester) ?? [];
    values.push(row.sgpa);
    grouped.set(row.semester, values);
  }
  return [...grouped.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([semester, values]) => ({
      semester,
      mean: mean(values),
      median: median(values) ?? 0,
      stdDev: sampleStdDev(values),
      count: values.length,
    }));
}

export function computeCohortStatistics(
  cgpaRows: CgpaRecord[],
): CohortStatistic[] {
  const grouped = new Map<string, number[]>();
  for (const row of cgpaRows) {
    const cohort = String(row.studentType ?? "-");
    const values = grouped.get(cohort) ?? [];
    values.push(row.regularCgpa);
    grouped.set(cohort, values);
  }
  return [...grouped.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([cohort, values]) => ({
      cohort,
      meanCgpa: mean(values),
      medianCgpa: median(values) ?? 0,
      stdDev: sampleStdDev(values),
      count: values.length,
    }));
}

export function computeBacklogs(
  history: StudentHistoryRecord[],
): BacklogSummary {
  const gradePoints = history.map((row) => numericValue(row.gradePoints));
  const maxByCode = new Map<string, number>();
  history.forEach((row, index) => {
    const code = row.subjectCode ?? "";
    const points = gradePoints[index] ?? 0;
    maxByCode.set(code, Math.max(maxByCode.get(code) ?? 0, points));
  });

  const rows: BacklogRow[] = [];
  history.forEach((row, index) => {
    if (!isFailedAttempt(row.grade, row.gradePoints ?? gradePoints[index]))
      return;
    const code = row.subjectCode ?? "";
    rows.push({
      ...row,
      active: (maxByCode.get(code) ?? 0) === 0,
    });
  });

  const activeBacklogs = new Set(
    rows.filter((row) => row.active).map((row) => row.subjectCode ?? ""),
  ).size;
  return {
    rows,
    totalFailedAttempts: rows.length,
    activeBacklogs,
  };
}

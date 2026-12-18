import { describe, expect, it } from "vitest";
import {
  computeBacklogs,
  computeBoxStats,
  computeCohortStatistics,
  computeConsistentPerformers,
  computeConsistentPerformerCandidates,
  computeHistogram,
  computeSemesterAverages,
  computeSemesterToppers,
  computeSgpaTrend,
  computeSubjectStatistics,
  isFailedAttempt,
  isPureSubject,
  isQualifyingSubject,
  qualifiesAsConsistentPerformer,
  sortConsistentPerformers,
  sortEasySubjects,
  sortHardSubjects,
} from "@/lib/analytics";
import type {
  CgpaRecord,
  ConsistentPerformer,
  ExamHistoryRecord,
  SemesterRecord,
  StudentHistoryRecord,
  SubjectStatistic,
} from "@/lib/types";

function cgpaRow(overrides: Partial<CgpaRecord>): CgpaRecord {
  return {
    hallTicket: "A",
    fullName: "Student A",
    branch: "IT",
    studentType: "REGULAR",
    degreeType: "REGULAR",
    regularCgpa: 8,
    regularPercentage: 75,
    regularCreditsSecured: 160,
    regularCreditsRegistered: 160,
    degreeClass: "FIRST CLASS",
    regularDegreeStatus: "AWARDED",
    honorsCgpa: 0,
    minorsCgpa: 0,
    honorsDegreeStatus: "NOT AWARDED",
    minorsDegreeStatus: "NOT AWARDED",
    honorsCreditsRegistered: 0,
    honorsCreditsSecured: 0,
    minorsCreditsRegistered: 0,
    minorsCreditsSecured: 0,
    ...overrides,
  };
}

function semesterRow(
  hallTicket: string,
  semester: string,
  sgpa: number,
  overrides: Partial<SemesterRecord> = {},
): SemesterRecord {
  return {
    id: 1,
    hallTicket,
    fullName: hallTicket,
    branch: "IT",
    studentType: "REGULAR",
    semester,
    credits: 20,
    sgpa,
    status: "PASSED",
    honorsSgpa: 0,
    minorsSgpa: 0,
    ...overrides,
  };
}

const BASE_EXAM: Omit<
  ExamHistoryRecord,
  "id" | "hallTicket" | "subjectName" | "subjectType" | "grade" | "gradePoints"
> = {
  semester: "I-I",
  examType: "REGULAR",
  subjectCode: "S1",
  credits: 3,
  examRef: "ref",
};

type Attempt = { grade: string; gradePoints: number | null };

function examRows(
  subjectName: string,
  attemptsByStudent: Record<string, Attempt[]>,
  subjectType = "REGULAR",
): ExamHistoryRecord[] {
  const rows: ExamHistoryRecord[] = [];
  let id = 1;
  for (const [hallTicket, attempts] of Object.entries(attemptsByStudent)) {
    for (const attempt of attempts) {
      rows.push({
        ...BASE_EXAM,
        id: id++,
        hallTicket,
        subjectName,
        subjectType,
        grade: attempt.grade,
        gradePoints: attempt.gradePoints as number,
      });
    }
  }
  return rows;
}

const PASS: Attempt = { grade: "A", gradePoints: 9 };
const PASS_TOP: Attempt = { grade: "A+", gradePoints: 10 };
const FAIL: Attempt = { grade: "F", gradePoints: 0 };
const FAIL_AB: Attempt = { grade: "AB", gradePoints: 0 };

function withPassingPeers(
  failing: Record<string, Attempt[]>,
  peerCount = 4,
): Record<string, Attempt[]> {
  const students: Record<string, Attempt[]> = { ...failing };
  for (let index = 0; index < peerCount; index += 1) {
    students[`PEER${index + 1}`] = [PASS];
  }
  return students;
}

function subjectStat(overrides: Partial<SubjectStatistic>): SubjectStatistic {
  return {
    subject: "Subject",
    type: "REGULAR",
    students: 10,
    failedStudents: 0,
    failedShare: 0,
    failedAttempts: 0,
    repeatFailedStudents: 0,
    failedAttemptsAfterPass: 0,
    maxFailedAttempts: 0,
    neverCleared: 0,
    failureScore: 0,
    avgCgpa: 7,
    medianCgpa: 7,
    maxCgpa: 9,
    ...overrides,
  };
}

function performer(
  overrides: Partial<ConsistentPerformer>,
): ConsistentPerformer {
  return {
    hallTicket: "A",
    fullName: "Student",
    meanSgpa: 7.8,
    medianSgpa: 7.8,
    stdDev: 0.5,
    regularCgpa: 8,
    batchRank: 10,
    ...overrides,
  };
}

describe("subject analytics", () => {
  it("filters labs and projects from pure subjects", () => {
    expect(isPureSubject("Mathematics-I")).toBe(true);
    expect(isPureSubject("Data Structures Lab")).toBe(false);
    expect(isPureSubject("Major Project")).toBe(false);
    expect(isPureSubject(null)).toBe(false);
  });

  it("uses one failed-attempt predicate across grades and zero points", () => {
    expect(isFailedAttempt("F", 0)).toBe(true);
    expect(isFailedAttempt("f", 4)).toBe(true);
    expect(isFailedAttempt("AB", 0)).toBe(true);
    expect(isFailedAttempt("ABSENT", 0)).toBe(true);
    expect(isFailedAttempt("absent", 9)).toBe(true);
    expect(isFailedAttempt("A", 0)).toBe(true);
    expect(isFailedAttempt("A+", 10)).toBe(false);
    expect(isFailedAttempt("CMP", null)).toBe(false);
    expect(isFailedAttempt(null, null)).toBe(false);
  });

  it("computes subject attempts, best-attempt CGPA, and excludes CMP", () => {
    const rows = examRows("Maths", {
      A: [FAIL, FAIL, { grade: "A+", gradePoints: 10 }, FAIL],
      B: [FAIL],
      C: [PASS],
    });
    rows.push({
      ...BASE_EXAM,
      id: 99,
      hallTicket: "A",
      subjectName: "Maths",
      subjectType: "REGULAR",
      grade: "CMP",
      gradePoints: 0,
    });
    rows.push({
      ...BASE_EXAM,
      id: 100,
      hallTicket: "D",
      subjectName: "Maths Lab",
      subjectType: "REGULAR",
      grade: "A",
      gradePoints: 9,
    });
    const stats = computeSubjectStatistics(rows);
    expect(stats).toHaveLength(1);
    expect(stats[0]).toMatchObject({
      subject: "Maths",
      type: "REGULAR",
      students: 3,
      failedStudents: 2,
      failedShare: (2 / 3) * 100,
      failedAttempts: 3,
      repeatFailedStudents: 1,
      failedAttemptsAfterPass: 1,
      maxFailedAttempts: 2,
      neverCleared: 1,
      failureScore: 4 / 3,
      avgCgpa: (10 + 0 + 9) / 3,
      medianCgpa: 9,
      maxCgpa: 10,
    });
    expect(isQualifyingSubject(stats[0])).toBe(false);
  });

  it("reports no failures for a clean subject", () => {
    const [stats] = computeSubjectStatistics(
      examRows("Clean", withPassingPeers({ A: [PASS_TOP] })),
    );
    expect(stats).toMatchObject({
      students: 5,
      failedStudents: 0,
      failedShare: 0,
      failedAttempts: 0,
      repeatFailedStudents: 0,
      failedAttemptsAfterPass: 0,
      maxFailedAttempts: 0,
      neverCleared: 0,
      failureScore: 0,
      avgCgpa: 9.2,
    });
    expect(isQualifyingSubject(stats)).toBe(true);
  });

  it("counts a single failed attempt before the first pass", () => {
    const [stats] = computeSubjectStatistics(
      examRows("Single failure", withPassingPeers({ A: [FAIL, PASS_TOP] })),
    );
    expect(stats).toMatchObject({
      students: 5,
      failedStudents: 1,
      failedAttempts: 1,
      repeatFailedStudents: 0,
      maxFailedAttempts: 1,
      neverCleared: 0,
      failureScore: 1 / 5,
    });
    expect(stats.failedShare).toBeCloseTo(20, 10);
  });

  it("weights three failures before a pass with the triangular score", () => {
    const [stats] = computeSubjectStatistics(
      examRows(
        "Three failures",
        withPassingPeers({ A: [FAIL, FAIL, FAIL, PASS_TOP] }),
      ),
    );
    expect(stats).toMatchObject({
      students: 5,
      failedStudents: 1,
      failedAttempts: 3,
      repeatFailedStudents: 1,
      maxFailedAttempts: 3,
      neverCleared: 0,
      failureScore: 6 / 5,
      avgCgpa: 9.2,
    });
  });

  it("counts all failures when a student never clears", () => {
    const [stats] = computeSubjectStatistics(
      examRows("Never cleared", withPassingPeers({ A: [FAIL, FAIL] })),
    );
    expect(stats).toMatchObject({
      students: 5,
      failedStudents: 1,
      failedAttempts: 2,
      repeatFailedStudents: 1,
      maxFailedAttempts: 2,
      neverCleared: 1,
      failureScore: 3 / 5,
      avgCgpa: (0 + 4 * 9) / 5,
      medianCgpa: 9,
    });
  });

  it("treats an AB-only attempt as a failure", () => {
    const [stats] = computeSubjectStatistics(
      examRows(
        "AB only",
        withPassingPeers({ A: [FAIL_AB, { grade: "B", gradePoints: 8 }] }),
      ),
    );
    expect(stats).toMatchObject({
      students: 5,
      failedStudents: 1,
      failedAttempts: 1,
      failedAttemptsAfterPass: 0,
      failureScore: 1 / 5,
      avgCgpa: (8 + 4 * 9) / 5,
    });
  });

  it("ignores failures after the first pass for the score but reports them", () => {
    const [stats] = computeSubjectStatistics(
      examRows(
        "After pass",
        withPassingPeers({ A: [PASS_TOP, FAIL, FAIL_AB] }),
      ),
    );
    expect(stats).toMatchObject({
      students: 5,
      failedStudents: 0,
      failedShare: 0,
      failedAttempts: 0,
      repeatFailedStudents: 0,
      failedAttemptsAfterPass: 2,
      maxFailedAttempts: 0,
      neverCleared: 0,
      failureScore: 0,
    });
  });

  it("returns statistics for groups below five students but marks them unqualified", () => {
    const rows = examRows("Small group", {
      A: [FAIL, PASS],
      B: [PASS],
      C: [PASS],
      D: [PASS],
    });
    const [stats] = computeSubjectStatistics(rows);
    expect(stats.students).toBe(4);
    expect(stats.failedStudents).toBe(1);
    expect(isQualifyingSubject(stats)).toBe(false);
    expect(isQualifyingSubject({ ...stats, students: 5 })).toBe(true);
  });

  it("matches the worked example T=10, B=4, F=7 across all four candidates", () => {
    const [stats] = computeSubjectStatistics(
      examRows("Worked example", {
        S1: [FAIL, FAIL, FAIL, PASS_TOP],
        S2: [FAIL, FAIL, PASS],
        S3: [FAIL, PASS],
        S4: [FAIL, PASS],
        S5: [PASS],
        S6: [PASS],
        S7: [PASS],
        S8: [PASS],
        S9: [PASS],
        S10: [PASS],
      }),
    );
    const T = stats.students;
    const B = stats.failedStudents;
    const F = stats.failedAttempts;
    const U = stats.neverCleared;
    expect({ T, B, F, U }).toEqual({ T: 10, B: 4, F: 7, U: 0 });
    expect(stats.repeatFailedStudents).toBe(2);
    expect(stats.maxFailedAttempts).toBe(3);
    expect(stats.failedShare).toBeCloseTo(40, 10);
    expect((B / T) * 100).toBeCloseTo(40, 10);
    expect(F / T).toBeCloseTo(0.7, 10);
    expect(stats.failureScore).toBeCloseTo(1.1, 10);
    expect(F / (F + (T - U))).toBeCloseTo(7 / 17, 10);
    expect((F / (F + (T - U))) * 100).toBeCloseTo(41.176470588, 6);
  });

  it("orders hardest subjects by score, failed students, average CGPA, then name", () => {
    const rows = [
      subjectStat({
        subject: "Alpha",
        failureScore: 1.5,
        failedStudents: 2,
        avgCgpa: 7.2,
      }),
      subjectStat({
        subject: "Beta",
        failureScore: 1.5,
        failedStudents: 3,
        avgCgpa: 6.8,
      }),
      subjectStat({
        subject: "Gamma",
        failureScore: 1.5,
        failedStudents: 3,
        avgCgpa: 6.4,
      }),
      subjectStat({
        subject: "Delta",
        failureScore: 1.5,
        failedStudents: 3,
        avgCgpa: 6.4,
      }),
      subjectStat({ subject: "Top", failureScore: 2 }),
    ];
    expect(sortHardSubjects(rows).map((row) => row.subject)).toEqual([
      "Top",
      "Delta",
      "Gamma",
      "Beta",
      "Alpha",
    ]);
  });

  it("orders easiest subjects by average or median CGPA then name", () => {
    const rows = [
      subjectStat({ subject: "Beta", avgCgpa: 7.5, medianCgpa: 8 }),
      subjectStat({ subject: "Alpha", avgCgpa: 7.5, medianCgpa: 7.9 }),
      subjectStat({ subject: "Median Top", avgCgpa: 7.1, medianCgpa: 8.4 }),
      subjectStat({ subject: "Median Tie", avgCgpa: 7.9, medianCgpa: 8.4 }),
    ];
    expect(sortEasySubjects(rows, "average").map((row) => row.subject)).toEqual(
      ["Median Tie", "Alpha", "Beta", "Median Top"],
    );
    expect(sortEasySubjects(rows, "median").map((row) => row.subject)).toEqual([
      "Median Tie",
      "Median Top",
      "Beta",
      "Alpha",
    ]);
  });

  it("computes SGPA trend ignoring invalid gap semesters", () => {
    expect(computeSgpaTrend([0, 8, 9.5, 0])).toBe(1.5);
    expect(computeSgpaTrend([Number.NaN, 7])).toBe(0);
    expect(computeSgpaTrend([9])).toBe(0);
    expect(computeSgpaTrend([9.5, 8])).toBe(-1.5);
  });
});

describe("aggregate analytics", () => {
  it("computes semester toppers with tie suffixes", () => {
    const rows = [
      semesterRow("B", "I-I", 9),
      semesterRow("A", "I-I", 9),
      semesterRow("C", "I-I", 8),
      semesterRow("A", "I-II", 8.5),
    ];
    expect(computeSemesterToppers(rows)).toEqual([
      { semester: "I-I", hallTicket: "A", name: "A (+1)", sgpa: 9 },
      { semester: "I-II", hallTicket: "A", name: "A", sgpa: 8.5 },
    ]);
  });

  it("computes semester mean/median/std/count on valid SGPAs only", () => {
    const rows = [
      semesterRow("A", "I-I", 8),
      semesterRow("B", "I-I", 6),
      semesterRow("C", "I-I", 0),
      semesterRow("D", "I-I", 10),
    ];
    const [avg] = computeSemesterAverages(rows);
    expect(avg.count).toBe(3);
    expect(avg.mean).toBe(8);
    expect(avg.median).toBe(8);
    expect(avg.stdDev).toBeCloseTo(2, 10);
  });

  it("computes cohorts with mean, median, and std dev", () => {
    const cgpa = [
      cgpaRow({
        hallTicket: "A",
        fullName: "A",
        studentType: "REGULAR",
        regularCgpa: 9,
      }),
      cgpaRow({
        hallTicket: "B",
        fullName: "B",
        studentType: "LATERAL",
        regularCgpa: 7,
      }),
      cgpaRow({
        hallTicket: "C",
        fullName: "C",
        studentType: "REGULAR",
        regularCgpa: 8,
      }),
    ];
    const cohorts = computeCohortStatistics(cgpa);
    expect(cohorts.map((row) => row.cohort)).toEqual(["LATERAL", "REGULAR"]);
    expect(cohorts[0]).toMatchObject({ meanCgpa: 7, medianCgpa: 7, count: 1 });
    expect(cohorts[1]).toMatchObject({
      meanCgpa: 8.5,
      medianCgpa: 8.5,
      count: 2,
    });
  });

  it("computes consistent performers and their candidates from every semester", () => {
    const cgpa = [
      cgpaRow({
        hallTicket: "A",
        fullName: "A",
        studentType: "REGULAR",
        regularCgpa: 9,
      }),
      cgpaRow({
        hallTicket: "B",
        fullName: "B",
        studentType: "LATERAL",
        regularCgpa: 7,
      }),
    ];
    const semesters = [
      semesterRow("A", "I-I", 8),
      semesterRow("A", "I-II", 9),
      semesterRow("B", "I-I", 7.6),
      semesterRow("B", "I-II", 7.6),
    ];
    const consistent = computeConsistentPerformers(cgpa, semesters);
    expect(consistent.map((row) => row.hallTicket)).toEqual(["B", "A"]);
    expect(consistent[1].batchRank).toBe(1);
    expect(consistent[0].batchRank).toBe(2);
    expect(consistent[0]).toMatchObject({
      meanSgpa: 7.6,
      medianSgpa: 7.6,
      stdDev: 0,
    });
    expect(consistent[1]).toMatchObject({ meanSgpa: 8.5, medianSgpa: 8.5 });

    const candidates = computeConsistentPerformerCandidates(cgpa, semesters);
    expect(candidates).toHaveLength(2);
    expect(qualifiesAsConsistentPerformer(candidates[0], "average")).toBe(true);
    expect(qualifiesAsConsistentPerformer(candidates[0], "median")).toBe(true);
  });

  it("applies median-first tie-breaks and puts missing medians last", () => {
    const rows = [
      performer({
        hallTicket: "ROLL-C",
        medianSgpa: 8.2,
        meanSgpa: 7.7,
        regularCgpa: 8.1,
      }),
      performer({
        hallTicket: "ROLL-D",
        medianSgpa: 8.2,
        meanSgpa: 7.7,
        regularCgpa: 8.3,
      }),
      performer({
        hallTicket: "ROLL-A",
        medianSgpa: 8.2,
        meanSgpa: 7.7,
        regularCgpa: 8.3,
      }),
      performer({
        hallTicket: "ROLL-B",
        medianSgpa: 8.2,
        meanSgpa: 7.9,
        regularCgpa: 7.8,
      }),
      performer({
        hallTicket: "MISSING",
        medianSgpa: null,
        meanSgpa: 9,
        regularCgpa: 9,
      }),
    ];
    expect(
      sortConsistentPerformers(rows, "median").map((row) => row.hallTicket),
    ).toEqual(["ROLL-B", "ROLL-A", "ROLL-D", "ROLL-C", "MISSING"]);
    expect(
      sortConsistentPerformers(rows, "average").map((row) => row.hallTicket),
    ).toEqual(["MISSING", "ROLL-B", "ROLL-A", "ROLL-D", "ROLL-C"]);
    const lowMedian = performer({ medianSgpa: 7.3, meanSgpa: 9 });
    expect(qualifiesAsConsistentPerformer(lowMedian, "average")).toBe(true);
    expect(qualifiesAsConsistentPerformer(lowMedian, "median")).toBe(false);
    expect(
      qualifiesAsConsistentPerformer(performer({ medianSgpa: null }), "median"),
    ).toBe(false);
  });

  it("computes box plot quartiles and outliers", () => {
    const stats = computeBoxStats([1, 2, 3, 4, 5, 6, 7, 8, 9, 100]);
    expect(stats.median).toBe(5.5);
    expect(stats.q1).toBe(3.25);
    expect(stats.q3).toBe(7.75);
    expect(stats.outliers).toContain(100);
    expect(stats.lowerWhisker).toBe(1);
    expect(stats.upperWhisker).toBe(9);
  });

  it("builds histogram bins including the maximum value", () => {
    const bins = computeHistogram([6, 7, 8, 9], 4);
    expect(bins.map((bin) => bin.count)).toEqual([1, 1, 1, 1]);
    expect(computeHistogram([], 10)).toEqual([]);
  });

  it("detects active versus cleared backlogs with the shared failure predicate", () => {
    const history: StudentHistoryRecord[] = [
      {
        id: 1,
        semester: "I-I",
        examType: "REGULAR",
        subjectCode: "S1",
        subjectName: "Maths",
        grade: "F",
        gradePoints: 0,
        subjectType: "REGULAR",
      },
      {
        id: 2,
        semester: "I-I",
        examType: "SUPPLY",
        subjectCode: "S1",
        subjectName: "Maths",
        grade: "A",
        gradePoints: 9,
        subjectType: "REGULAR",
      },
      {
        id: 3,
        semester: "I-I",
        examType: "REGULAR",
        subjectCode: "S2",
        subjectName: "Physics",
        grade: "AB",
        gradePoints: 0,
        subjectType: "REGULAR",
      },
      {
        id: 4,
        semester: "I-I",
        examType: "REGULAR",
        subjectCode: "S3",
        subjectName: "Chemistry",
        grade: "A",
        gradePoints: 0,
        subjectType: "REGULAR",
      },
    ];
    const result = computeBacklogs(history);
    expect(result.totalFailedAttempts).toBe(3);
    expect(result.activeBacklogs).toBe(2);
    expect(result.rows.map((row) => [row.subjectCode, row.active])).toEqual([
      ["S1", false],
      ["S2", true],
      ["S3", true],
    ]);
  });
});

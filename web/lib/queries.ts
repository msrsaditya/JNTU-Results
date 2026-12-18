import { getDb } from "@/lib/db";
import {
  computeBacklogs,
  computeCohortStatistics,
  computeConsistentPerformerCandidates,
  computeConsistentPerformers,
  computeSemesterAverages,
  computeSemesterToppers,
  computeSubjectStatistics,
  isQualifyingSubject,
  mean,
  median,
  sortEasySubjects,
  sortHardSubjects,
} from "@/lib/analytics";
import {
  cleanStatus,
  formatPhoneNumber,
  numericOrZero,
  numericValue,
} from "@/lib/format";
import type {
  ActiveStudent,
  BacklogSummary,
  CgpaRecord,
  CohortStatistic,
  ConsistentPerformer,
  ExamHistoryRecord,
  MarkRecord,
  SemesterAverage,
  SemesterRecord,
  SemesterTopper,
  StudentHistoryRecord,
  StudentMark,
  StudentRecord,
  StudentSemesterRecord,
  SubjectStatistic,
} from "@/lib/types";

type CgpaRaw = Omit<
  CgpaRecord,
  | "regularCgpa"
  | "regularPercentage"
  | "regularCreditsSecured"
  | "regularCreditsRegistered"
  | "honorsCgpa"
  | "minorsCgpa"
  | "honorsCreditsRegistered"
  | "honorsCreditsSecured"
  | "minorsCreditsRegistered"
  | "minorsCreditsSecured"
> & {
  regularCgpa: unknown;
  regularPercentage: unknown;
  regularCreditsSecured: unknown;
  regularCreditsRegistered: unknown;
  honorsCgpa: unknown;
  minorsCgpa: unknown;
  honorsCreditsRegistered: unknown;
  honorsCreditsSecured: unknown;
  minorsCreditsRegistered: unknown;
  minorsCreditsSecured: unknown;
};

function mapCgpa(raw: CgpaRaw): CgpaRecord {
  return {
    hallTicket: raw.hallTicket,
    fullName: raw.fullName,
    branch: raw.branch,
    studentType: raw.studentType,
    degreeType: raw.degreeType,
    regularCgpa: numericOrZero(raw.regularCgpa),
    regularPercentage: numericOrZero(raw.regularPercentage),
    regularCreditsSecured: numericOrZero(raw.regularCreditsSecured),
    regularCreditsRegistered: numericOrZero(raw.regularCreditsRegistered),
    degreeClass: raw.degreeClass,
    regularDegreeStatus: raw.regularDegreeStatus,
    honorsCgpa: numericOrZero(raw.honorsCgpa),
    minorsCgpa: numericOrZero(raw.minorsCgpa),
    honorsDegreeStatus: raw.honorsDegreeStatus,
    minorsDegreeStatus: raw.minorsDegreeStatus,
    honorsCreditsRegistered: numericOrZero(raw.honorsCreditsRegistered),
    honorsCreditsSecured: numericOrZero(raw.honorsCreditsSecured),
    minorsCreditsRegistered: numericOrZero(raw.minorsCreditsRegistered),
    minorsCreditsSecured: numericOrZero(raw.minorsCreditsSecured),
  };
}

export function getActiveStudentsLite(): ActiveStudent[] {
  const db = getDb();
  return db
    .prepare(
      `SELECT hall_ticket AS hallTicket, full_name AS fullName
       FROM students
       WHERE status = 'ACTIVE'
       ORDER BY hall_ticket ASC`,
    )
    .all() as ActiveStudent[];
}

export function loadAllCgpaData(): CgpaRecord[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT
         s.hall_ticket AS hallTicket,
         s.full_name AS fullName,
         s.branch AS branch,
         s.student_type AS studentType,
         s.degree_type AS degreeType,
         c.regular_cgpa AS regularCgpa,
         c.regular_percentage AS regularPercentage,
         c.regular_credits_secured AS regularCreditsSecured,
         c.regular_credits_registered AS regularCreditsRegistered,
         c.degree_class AS degreeClass,
         c.regular_degree_status AS regularDegreeStatus,
         c.honors_cgpa AS honorsCgpa,
         c.minors_cgpa AS minorsCgpa,
         c.honors_degree_status AS honorsDegreeStatus,
         c.minors_degree_status AS minorsDegreeStatus,
         c.honors_credits_registered AS honorsCreditsRegistered,
         c.honors_credits_secured AS honorsCreditsSecured,
         c.minors_credits_registered AS minorsCreditsRegistered,
         c.minors_credits_secured AS minorsCreditsSecured
       FROM students s
       JOIN overall_cgpa c ON s.hall_ticket = c.hall_ticket
       WHERE s.status = 'ACTIVE'
       ORDER BY c.regular_cgpa DESC, s.hall_ticket ASC`,
    )
    .all() as CgpaRaw[];
  return rows.map(mapCgpa);
}

export function loadAllSemesterResults(): SemesterRecord[] {
  const db = getDb();
  const raw = db
    .prepare(
      `SELECT
         sr.id AS id,
         sr.hall_ticket AS hallTicket,
         s.full_name AS fullName,
         s.branch AS branch,
         s.student_type AS studentType,
         sr.semester AS semester,
         sr.credits AS credits,
         sr.sgpa AS sgpa,
         sr.status AS status,
         sr.honors_sgpa AS honorsSgpa,
         sr.minors_sgpa AS minorsSgpa
       FROM semester_results sr
       JOIN students s ON sr.hall_ticket = s.hall_ticket
       WHERE s.status = 'ACTIVE'
       ORDER BY sr.semester ASC, sr.sgpa DESC, sr.hall_ticket ASC`,
    )
    .all() as Array<
    Omit<SemesterRecord, "credits" | "sgpa" | "honorsSgpa" | "minorsSgpa"> & {
      credits: unknown;
      sgpa: unknown;
      honorsSgpa: unknown;
      minorsSgpa: unknown;
    }
  >;
  return raw.map((row) => ({
    ...row,
    credits: numericOrZero(row.credits),
    sgpa: numericOrZero(row.sgpa),
    honorsSgpa: numericOrZero(row.honorsSgpa),
    minorsSgpa: numericOrZero(row.minorsSgpa),
  }));
}

export function loadAllMarks(): MarkRecord[] {
  const db = getDb();
  const raw = db
    .prepare(
      `SELECT
         m.subject_code AS subjectCode,
         m.subject_name AS subjectName,
         m.credits AS credits,
         m.grade AS grade,
         m.grade_points AS gradePoints,
         m.subject_type AS subjectType,
         sr.hall_ticket AS hallTicket,
         sr.semester AS semester,
         s.full_name AS fullName
       FROM marks m
       JOIN semester_results sr ON m.result_id = sr.id
       JOIN students s ON sr.hall_ticket = s.hall_ticket
       WHERE s.status = 'ACTIVE'
         AND (m.grade IS NULL OR m.grade != 'CMP')`,
    )
    .all() as Array<{
    subjectCode: string;
    subjectName: string | null;
    credits: unknown;
    grade: string | null;
    gradePoints: unknown;
    subjectType: string | null;
    hallTicket: string;
    semester: string;
    fullName: string | null;
  }>;
  return raw.map((row) => ({
    subjectCode: row.subjectCode,
    subjectName: row.subjectName,
    credits: row.credits === null ? null : numericOrZero(row.credits),
    grade: row.grade,
    gradePoints: numericOrZero(row.gradePoints),
    subjectType: row.subjectType,
    hallTicket: row.hallTicket,
    semester: row.semester,
    fullName: row.fullName,
  }));
}

export function loadAllExamHistory(): ExamHistoryRecord[] {
  const db = getDb();
  const raw = db
    .prepare(
      `SELECT
         eh.id AS id,
         eh.hall_ticket AS hallTicket,
         eh.semester AS semester,
         eh.exam_type AS examType,
         eh.subject_code AS subjectCode,
         eh.subject_name AS subjectName,
         eh.grade AS grade,
         eh.grade_points AS gradePoints,
         eh.credits AS credits,
         eh.subject_type AS subjectType,
         eh.exam_ref AS examRef
       FROM exam_history eh
       JOIN students s ON eh.hall_ticket = s.hall_ticket
       WHERE s.status = 'ACTIVE'
         AND (eh.grade IS NULL OR eh.grade != 'CMP')
       ORDER BY eh.id ASC`,
    )
    .all() as Array<
    Omit<ExamHistoryRecord, "gradePoints" | "credits"> & {
      gradePoints: unknown;
      credits: unknown;
    }
  >;
  return raw.map((row) => ({
    ...row,
    gradePoints: numericOrZero(row.gradePoints),
    credits: row.credits === null ? null : numericOrZero(row.credits),
  }));
}

export type OverviewData = {
  totalStudents: number;
  honorsCount: number;
  minorsCount: number;
  highestCgpa: number;
  averageCgpa: number;
  medianCgpa: number;
  degreeDistribution: Array<{ name: string; value: number }>;
  gradeDistribution: Array<{ name: string; value: number }>;
  cgpaValues: number[];
};

export function getOverviewData(): OverviewData {
  const students = getActiveStudentsLite();
  const cgpa = loadAllCgpaData();
  const marks = loadAllMarks();

  const degreeCounts = new Map<string, number>();
  for (const row of cgpa) {
    const key = row.degreeClass ?? "UNKNOWN";
    degreeCounts.set(key, (degreeCounts.get(key) ?? 0) + 1);
  }
  const degreeDistribution = [...degreeCounts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([name, value]) => ({ name, value }));

  const gradeCounts = new Map<string, number>();
  for (const row of marks) {
    if (row.subjectType !== "REGULAR") continue;
    const key = row.grade ?? "";
    gradeCounts.set(key, (gradeCounts.get(key) ?? 0) + 1);
  }
  const gradeDistribution = [...gradeCounts.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([name, value]) => ({ name, value }));

  const cgpaValues = cgpa.map((row) => row.regularCgpa);
  return {
    totalStudents: students.length,
    honorsCount: cgpa.filter((row) => row.honorsCgpa > 0).length,
    minorsCount: cgpa.filter((row) => row.minorsCgpa > 0).length,
    highestCgpa: cgpa.length ? Math.max(...cgpaValues) : 0,
    averageCgpa: mean(cgpaValues),
    medianCgpa: median(cgpaValues) ?? 0,
    degreeDistribution,
    gradeDistribution,
    cgpaValues,
  };
}

export type TopperRow = {
  hallTicket: string;
  fullName: string | null;
  regularCgpa: number;
  regularPercentage: number;
  regularCreditsSecured: number;
  degreeClass: string | null;
  honorsCgpa: number;
  minorsCgpa: number;
  averageSgpa: number | null;
  medianSgpa: number | null;
};

export type ToppersData = {
  topperRows: TopperRow[];
  semesterToppers: SemesterTopper[];
  consistentPerformers: ConsistentPerformer[];
  consistentPerformerCandidates: ConsistentPerformer[];
};

export function getToppersData(): ToppersData {
  const cgpa = loadAllCgpaData();
  const semesters = loadAllSemesterResults();
  const sgpaByTicket = new Map<string, number[]>();
  for (const row of semesters) {
    const values = sgpaByTicket.get(row.hallTicket) ?? [];
    values.push(row.sgpa);
    sgpaByTicket.set(row.hallTicket, values);
  }
  return {
    topperRows: cgpa.map((row) => {
      const sgpaValues = sgpaByTicket.get(row.hallTicket) ?? [];
      return {
        hallTicket: row.hallTicket,
        fullName: row.fullName,
        regularCgpa: row.regularCgpa,
        regularPercentage: row.regularPercentage,
        regularCreditsSecured: row.regularCreditsSecured,
        degreeClass: row.degreeClass,
        honorsCgpa: row.honorsCgpa,
        minorsCgpa: row.minorsCgpa,
        averageSgpa: sgpaValues.length > 0 ? mean(sgpaValues) : null,
        medianSgpa: median(sgpaValues),
      };
    }),
    semesterToppers: computeSemesterToppers(semesters),
    consistentPerformers: computeConsistentPerformers(cgpa, semesters),
    consistentPerformerCandidates: computeConsistentPerformerCandidates(
      cgpa,
      semesters,
    ),
  };
}

export type SemesterOptionData = {
  semesters: string[];
  rowsBySemesterForClient: Record<string, SemesterTableRow[]>;
  boxValues: Record<string, number[]>;
  gradeSeries: Array<{ grade: string; data: number[] }>;
  averages: SemesterAverage[];
};

export type SemesterTableRow = {
  hallTicket: string;
  fullName: string | null;
  sgpa: number;
  credits: number;
  status: string | null;
  honorsSgpa: number;
  minorsSgpa: number;
};

export function getSemestersData(): SemesterOptionData {
  const semesterRows = loadAllSemesterResults();
  const marks = loadAllMarks();
  const semesters = [
    ...new Set(semesterRows.map((row) => row.semester)),
  ].sort();

  const rowsBySemester: Record<string, SemesterRecord[]> = {};
  for (const semester of semesters) {
    rowsBySemester[semester] = semesterRows
      .filter((row) => row.semester === semester)
      .sort(
        (a, b) => b.sgpa - a.sgpa || a.hallTicket.localeCompare(b.hallTicket),
      );
  }

  const rowsBySemesterForClient: Record<string, SemesterTableRow[]> = {};
  for (const semester of semesters) {
    rowsBySemesterForClient[semester] = rowsBySemester[semester].map((row) => ({
      hallTicket: row.hallTicket,
      fullName: row.fullName,
      sgpa: row.sgpa,
      credits: row.credits,
      status: row.status,
      honorsSgpa: row.honorsSgpa,
      minorsSgpa: row.minorsSgpa,
    }));
  }

  const boxValues: Record<string, number[]> = {};
  for (const semester of semesters) {
    boxValues[semester] = rowsBySemester[semester].map((row) => row.sgpa);
  }

  const gradeSet = new Set<string>();
  const countBySemesterAndGrade = new Map<string, Map<string, number>>();
  for (const row of marks) {
    if (row.subjectType !== "REGULAR") continue;
    const grade = row.grade ?? "";
    if (!grade) continue;
    gradeSet.add(grade);
    const semesterMap =
      countBySemesterAndGrade.get(row.semester) ?? new Map<string, number>();
    semesterMap.set(grade, (semesterMap.get(grade) ?? 0) + 1);
    countBySemesterAndGrade.set(row.semester, semesterMap);
  }
  const gradeOrder = [
    "O",
    "A+",
    "A",
    "B+",
    "B",
    "C",
    "D",
    "E",
    "F",
    "Ab",
    "AB",
    "ABSENT",
  ];
  const grades = [...gradeSet].sort((a, b) => {
    const ai = gradeOrder.indexOf(a);
    const bi = gradeOrder.indexOf(b);
    if (ai !== -1 && bi !== -1) return ai - bi;
    if (ai !== -1) return -1;
    if (bi !== -1) return 1;
    return a < b ? -1 : a > b ? 1 : 0;
  });
  const gradeSeries = grades.map((grade) => ({
    grade,
    data: semesters.map(
      (semester) => countBySemesterAndGrade.get(semester)?.get(grade) ?? 0,
    ),
  }));

  return {
    semesters,
    rowsBySemesterForClient,
    boxValues,
    gradeSeries,
    averages: computeSemesterAverages(semesterRows),
  };
}

export type SubjectsData = {
  hard: SubjectStatistic[];
  easy: SubjectStatistic[];
  validCount: number;
};

export function getSubjectsData(): SubjectsData {
  const stats = computeSubjectStatistics(loadAllExamHistory());
  const valid = stats.filter(isQualifyingSubject);
  return {
    hard: sortHardSubjects(valid),
    easy: sortEasySubjects(valid, "average"),
    validCount: valid.length,
  };
}

export type ScatterPoint = {
  hallTicket: string;
  fullName: string | null;
  regularCgpa: number;
  trackCgpa: number;
};

export type HonorsVsRegularRow = {
  group: string;
  avgRegularCgpa: number;
  medianRegularCgpa: number;
};

export type CohortsData = {
  cohorts: CohortStatistic[];
  honorsCount: number;
  honorsAvgCgpa: number;
  honorsMedianCgpa: number;
  minorsCount: number;
  minorsAvgCgpa: number;
  minorsMedianCgpa: number;
  honorsVsRegular: HonorsVsRegularRow[];
  honorsPoints: ScatterPoint[];
  minorsPoints: ScatterPoint[];
};

export function getCohortsData(): CohortsData {
  const cgpa = loadAllCgpaData();
  const honors = cgpa.filter((row) => row.honorsCgpa > 0);
  const minors = cgpa.filter((row) => row.minorsCgpa > 0);
  const regularOnly = cgpa.filter((row) => row.honorsCgpa === 0);
  const honorsRegularValues = honors.map((row) => row.regularCgpa);
  const regularOnlyValues = regularOnly.map((row) => row.regularCgpa);

  return {
    cohorts: computeCohortStatistics(cgpa),
    honorsCount: honors.length,
    honorsAvgCgpa: honors.length
      ? mean(honors.map((row) => row.honorsCgpa))
      : 0,
    honorsMedianCgpa: honors.length
      ? (median(honors.map((row) => row.honorsCgpa)) ?? 0)
      : 0,
    minorsCount: minors.length,
    minorsAvgCgpa: minors.length
      ? mean(minors.map((row) => row.minorsCgpa))
      : 0,
    minorsMedianCgpa: minors.length
      ? (median(minors.map((row) => row.minorsCgpa)) ?? 0)
      : 0,
    honorsVsRegular: honors.length
      ? [
          {
            group: "Honors Students",
            avgRegularCgpa: mean(honorsRegularValues),
            medianRegularCgpa: median(honorsRegularValues) ?? 0,
          },
          {
            group: "Regular Only",
            avgRegularCgpa: regularOnly.length ? mean(regularOnlyValues) : 0,
            medianRegularCgpa: regularOnly.length
              ? (median(regularOnlyValues) ?? 0)
              : 0,
          },
        ]
      : [],
    honorsPoints: honors.map((row) => ({
      hallTicket: row.hallTicket,
      fullName: row.fullName,
      regularCgpa: row.regularCgpa,
      trackCgpa: row.honorsCgpa,
    })),
    minorsPoints: minors.map((row) => ({
      hallTicket: row.hallTicket,
      fullName: row.fullName,
      regularCgpa: row.regularCgpa,
      trackCgpa: row.minorsCgpa,
    })),
  };
}

export type StudentPageData = {
  student: StudentRecord;
  cgpa: CgpaRecord | null;
  semesters: StudentSemesterRecord[];
  marksBySemester: Record<string, StudentMark[]>;
  history: StudentHistoryRecord[];
  backlogs: BacklogSummary;
  rank: number;
  totalRanked: number;
  percentile: number;
};

export function getStudentPageData(hallTicket: string): StudentPageData | null {
  const db = getDb();
  const rawStudent = db
    .prepare(
      `SELECT
         hall_ticket AS hallTicket,
         full_name AS fullName,
         branch AS branch,
         student_type AS studentType,
         degree_type AS degreeType,
         status AS status,
         blood_group AS bloodGroup,
         dob AS dob,
         phone AS phone,
         address AS address,
         photo IS NOT NULL AS hasPhoto
       FROM students
       WHERE hall_ticket = ? AND status = 'ACTIVE'`,
    )
    .get(hallTicket) as
    | (Omit<StudentRecord, "hasPhoto" | "phone"> & {
        hasPhoto: unknown;
        phone: unknown;
      })
    | undefined;

  if (!rawStudent) return null;

  const student: StudentRecord = {
    ...rawStudent,
    phone: formatPhoneNumber(rawStudent.phone),
    hasPhoto: Boolean(rawStudent.hasPhoto),
  };

  const rawCgpa = db
    .prepare(
      `SELECT
         s.hall_ticket AS hallTicket,
         s.full_name AS fullName,
         s.branch AS branch,
         s.student_type AS studentType,
         s.degree_type AS degreeType,
         c.regular_cgpa AS regularCgpa,
         c.regular_percentage AS regularPercentage,
         c.regular_credits_secured AS regularCreditsSecured,
         c.regular_credits_registered AS regularCreditsRegistered,
         c.degree_class AS degreeClass,
         c.regular_degree_status AS regularDegreeStatus,
         c.honors_cgpa AS honorsCgpa,
         c.minors_cgpa AS minorsCgpa,
         c.honors_degree_status AS honorsDegreeStatus,
         c.minors_degree_status AS minorsDegreeStatus,
         c.honors_credits_registered AS honorsCreditsRegistered,
         c.honors_credits_secured AS honorsCreditsSecured,
         c.minors_credits_registered AS minorsCreditsRegistered,
         c.minors_credits_secured AS minorsCreditsSecured
       FROM students s
       JOIN overall_cgpa c ON s.hall_ticket = c.hall_ticket
       WHERE s.hall_ticket = ?`,
    )
    .get(hallTicket) as CgpaRaw | undefined;
  const cgpa = rawCgpa ? mapCgpa(rawCgpa) : null;

  const rawSemesters = db
    .prepare(
      `SELECT
         id AS id,
         hall_ticket AS hallTicket,
         semester AS semester,
         credits AS credits,
         sgpa AS sgpa,
         status AS status,
         honors_sgpa AS honorsSgpa,
         minors_sgpa AS minorsSgpa
       FROM semester_results
       WHERE hall_ticket = ?
       ORDER BY semester ASC`,
    )
    .all(hallTicket) as Array<{
    id: number;
    hallTicket: string;
    semester: string;
    credits: unknown;
    sgpa: unknown;
    status: string | null;
    honorsSgpa: unknown;
    minorsSgpa: unknown;
  }>;
  const semesters: StudentSemesterRecord[] = rawSemesters.map((row) => ({
    id: row.id,
    hallTicket: row.hallTicket,
    semester: row.semester,
    credits: numericOrZero(row.credits),
    sgpa: numericOrZero(row.sgpa),
    status: row.status,
    honorsSgpa: numericOrZero(row.honorsSgpa),
    minorsSgpa: numericOrZero(row.minorsSgpa),
  }));

  const rawMarks = db
    .prepare(
      `SELECT
         m.subject_code AS subjectCode,
         m.subject_name AS subjectName,
         m.credits AS credits,
         m.grade AS grade,
         m.grade_points AS gradePoints,
         m.subject_type AS subjectType,
         sr.semester AS semester
       FROM marks m
       JOIN semester_results sr ON m.result_id = sr.id
       WHERE sr.hall_ticket = ?
         AND (m.grade IS NULL OR m.grade != 'CMP')
       ORDER BY sr.semester ASC, m.subject_type ASC, m.subject_code ASC`,
    )
    .all(hallTicket) as Array<{
    subjectCode: string;
    subjectName: string | null;
    credits: unknown;
    grade: string | null;
    gradePoints: unknown;
    subjectType: string | null;
    semester: string;
  }>;
  const marksBySemester: Record<string, StudentMark[]> = {};
  for (const row of rawMarks) {
    const list = marksBySemester[row.semester] ?? [];
    list.push({
      subjectCode: row.subjectCode,
      subjectName: row.subjectName,
      credits: row.credits === null ? null : numericOrZero(row.credits),
      grade: row.grade,
      gradePoints: Math.trunc(numericOrZero(row.gradePoints)),
      subjectType: row.subjectType,
    });
    marksBySemester[row.semester] = list;
  }

  const rawHistory = db
    .prepare(
      `SELECT
         id AS id,
         semester AS semester,
         exam_type AS examType,
         subject_code AS subjectCode,
         subject_name AS subjectName,
         grade AS grade,
         grade_points AS gradePoints,
         subject_type AS subjectType
       FROM exam_history
       WHERE hall_ticket = ?
       ORDER BY id ASC`,
    )
    .all(hallTicket) as Array<
    Omit<StudentHistoryRecord, "gradePoints"> & { gradePoints: unknown }
  >;
  const history: StudentHistoryRecord[] = rawHistory.map((row) => ({
    ...row,
    gradePoints: numericValue(row.gradePoints),
  }));

  const allCgpa = loadAllCgpaData();
  const regularCgpa = cgpa?.regularCgpa ?? 0;
  const rank =
    allCgpa.filter((row) => row.regularCgpa > regularCgpa).length + 1;
  const totalRanked = allCgpa.length;
  const percentile = totalRanked
    ? ((totalRanked - rank + 1) / totalRanked) * 100
    : 0;

  return {
    student,
    cgpa,
    semesters,
    marksBySemester,
    history,
    backlogs: computeBacklogs(history),
    rank,
    totalRanked,
    percentile,
  };
}

export type StudentPhoto = {
  data: Buffer;
  contentType: string;
};

export function getStudentPhoto(hallTicket: string): StudentPhoto | null {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT photo AS photo
       FROM students
       WHERE hall_ticket = ? AND status = 'ACTIVE' AND photo IS NOT NULL`,
    )
    .get(hallTicket) as { photo: Buffer | Uint8Array } | undefined;
  if (!row || !row.photo) return null;
  const data = Buffer.isBuffer(row.photo) ? row.photo : Buffer.from(row.photo);
  let contentType = "image/jpeg";
  if (
    data.length >= 8 &&
    data[0] === 0x89 &&
    data[1] === 0x50 &&
    data[2] === 0x4e &&
    data[3] === 0x47
  ) {
    contentType = "image/png";
  } else if (
    data.length >= 12 &&
    data.subarray(0, 4).toString("ascii") === "RIFF" &&
    data.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    contentType = "image/webp";
  }
  return { data, contentType };
}

export function getStudentDegreeTypeDisplay(student: StudentRecord): string {
  const degreeType = student.degreeType;
  if (degreeType && ["HONORS", "MINORS"].includes(degreeType))
    return degreeType;
  return student.studentType ?? "-";
}

export function getStudentStatusDisplay(student: StudentRecord): string {
  return cleanStatus(student.status);
}

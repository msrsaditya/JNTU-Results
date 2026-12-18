export type ActiveStudent = {
  hallTicket: string;
  fullName: string | null;
};

export type StudentRecord = {
  hallTicket: string;
  fullName: string | null;
  branch: string | null;
  studentType: string | null;
  degreeType: string | null;
  status: string | null;
  bloodGroup: string | null;
  dob: string | null;
  phone: string | null;
  address: string | null;
  hasPhoto: boolean;
};

export type CgpaRecord = {
  hallTicket: string;
  fullName: string | null;
  branch: string | null;
  studentType: string | null;
  degreeType: string | null;
  regularCgpa: number;
  regularPercentage: number;
  regularCreditsSecured: number;
  regularCreditsRegistered: number;
  degreeClass: string | null;
  regularDegreeStatus: string | null;
  honorsCgpa: number;
  minorsCgpa: number;
  honorsDegreeStatus: string | null;
  minorsDegreeStatus: string | null;
  honorsCreditsRegistered: number;
  honorsCreditsSecured: number;
  minorsCreditsRegistered: number;
  minorsCreditsSecured: number;
};

export type SemesterRecord = {
  id: number;
  hallTicket: string;
  fullName: string | null;
  branch: string | null;
  studentType: string | null;
  semester: string;
  credits: number;
  sgpa: number;
  status: string | null;
  honorsSgpa: number;
  minorsSgpa: number;
};

export type StudentSemesterRecord = Omit<
  SemesterRecord,
  "fullName" | "branch" | "studentType"
>;

export type MarkRecord = {
  hallTicket: string;
  semester: string;
  fullName: string | null;
  subjectCode: string;
  subjectName: string | null;
  credits: number | null;
  gradePoints: number;
  grade: string | null;
  subjectType: string | null;
};

export type StudentMark = {
  subjectCode: string;
  subjectName: string | null;
  credits: number | null;
  gradePoints: number;
  grade: string | null;
  subjectType: string | null;
};

export type ExamHistoryRecord = {
  id: number;
  hallTicket: string;
  semester: string | null;
  examType: string | null;
  subjectCode: string | null;
  subjectName: string | null;
  grade: string | null;
  gradePoints: number;
  credits: number | null;
  subjectType: string | null;
  examRef: string | null;
};

export type StudentHistoryRecord = {
  id: number;
  semester: string | null;
  examType: string | null;
  subjectCode: string | null;
  subjectName: string | null;
  grade: string | null;
  gradePoints: number | null;
  subjectType: string | null;
};

export type SubjectStatistic = {
  subject: string;
  type: string;
  students: number;
  failedStudents: number;
  failedShare: number;
  failedAttempts: number;
  repeatFailedStudents: number;
  failedAttemptsAfterPass: number;
  maxFailedAttempts: number;
  neverCleared: number;
  failureScore: number;
  avgCgpa: number;
  medianCgpa: number;
  maxCgpa: number;
};

export type SemesterTopper = {
  semester: string;
  hallTicket: string;
  name: string;
  sgpa: number;
};

export type ConsistentPerformer = {
  hallTicket: string;
  fullName: string | null;
  meanSgpa: number;
  medianSgpa: number | null;
  stdDev: number;
  regularCgpa: number;
  batchRank: number;
};

export type SemesterAverage = {
  semester: string;
  mean: number;
  median: number;
  stdDev: number;
  count: number;
};

export type CohortStatistic = {
  cohort: string;
  meanCgpa: number;
  medianCgpa: number;
  stdDev: number;
  count: number;
};

export type BacklogRow = StudentHistoryRecord & {
  active: boolean;
};

export type BacklogSummary = {
  rows: BacklogRow[];
  totalFailedAttempts: number;
  activeBacklogs: number;
};

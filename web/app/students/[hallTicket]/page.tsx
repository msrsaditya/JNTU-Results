import type { Metadata } from "next";
import { notFound } from "next/navigation";
import DataUnavailable from "@/components/DataUnavailable";
import Disclosure from "@/components/Disclosure";
import StudentBacklogSection from "@/components/StudentBacklogSection";
import StudentPhoto from "@/components/StudentPhoto";
import StudentSemesterDetails from "@/components/StudentSemesterDetails";
import StudentTrendSection from "@/components/StudentTrendSection";
import {
  InfoTip,
  StatStrip,
  StatusBadge,
  type StatItem,
} from "@/components/ui";
import { median } from "@/lib/analytics";
import {
  cleanStatus,
  displayValue,
  formatDecimal,
  getShortDegreeClass,
  truncateInt,
} from "@/lib/format";
import { getStudentDegreeTypeDisplay, getStudentPageData } from "@/lib/queries";
import { safeLoad } from "@/lib/safe";
import type { CgpaRecord } from "@/lib/types";

type PageProps = {
  params: Promise<{ hallTicket: string }>;
};

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { hallTicket } = await params;
  const decoded = safeDecode(hallTicket);
  const result = safeLoad(() => getStudentPageData(decoded));
  if (result.ok) {
    return {
      title: result.data
        ? (result.data.student.fullName ?? decoded)
        : "Record not found",
    };
  }
  return { title: "Student record" };
}

export const dynamic = "force-dynamic";

type StatCard = { label: string; value: string };

const PRIMARY_STAT_LABELS = new Set([
  "CGPA",
  "Regular CGPA",
  "Honors CGPA",
  "Minors CGPA",
  "Credits",
  "Regular Credits",
  "Batch Rank",
  "Percentage",
  "Degree Class",
  "Regular Degree Class",
]);

function buildStats(
  cgpa: CgpaRecord | null,
  rank: number,
  totalRanked: number,
  percentile: number,
): StatCard[] {
  if (!cgpa) return [];
  const percentage = `${formatDecimal(cgpa.regularPercentage)}%`;
  const percentileText = `${formatDecimal(percentile)}%`;
  const batchRank = `${rank}/${totalRanked}`;
  const regularCredits = `${truncateInt(cgpa.regularCreditsSecured)}/${truncateInt(cgpa.regularCreditsRegistered)}`;

  if (cgpa.honorsCgpa > 0) {
    return [
      { label: "Regular CGPA", value: formatDecimal(cgpa.regularCgpa) },
      { label: "Honors CGPA", value: formatDecimal(cgpa.honorsCgpa) },
      { label: "Regular Credits", value: regularCredits },
      {
        label: "Honors Credits",
        value: `${truncateInt(cgpa.honorsCreditsSecured)}/${truncateInt(cgpa.honorsCreditsRegistered)}`,
      },
      { label: "Percentage", value: percentage },
      { label: "Percentile", value: percentileText },
      { label: "Batch Rank", value: batchRank },
      {
        label: "Regular Degree Class",
        value: getShortDegreeClass(cgpa.degreeClass),
      },
      {
        label: "Regular Degree Status",
        value: cleanStatus(cgpa.regularDegreeStatus),
      },
      {
        label: "Honors Degree Status",
        value: cleanStatus(cgpa.honorsDegreeStatus),
      },
    ];
  }
  if (cgpa.minorsCgpa > 0) {
    return [
      { label: "Regular CGPA", value: formatDecimal(cgpa.regularCgpa) },
      { label: "Minors CGPA", value: formatDecimal(cgpa.minorsCgpa) },
      { label: "Regular Credits", value: regularCredits },
      {
        label: "Minors Credits",
        value: `${truncateInt(cgpa.minorsCreditsSecured)}/${truncateInt(cgpa.minorsCreditsRegistered)}`,
      },
      { label: "Percentage", value: percentage },
      { label: "Percentile", value: percentileText },
      { label: "Batch Rank", value: batchRank },
      {
        label: "Regular Degree Class",
        value: getShortDegreeClass(cgpa.degreeClass),
      },
      {
        label: "Regular Degree Status",
        value: cleanStatus(cgpa.regularDegreeStatus),
      },
      {
        label: "Minors Degree Status",
        value: cleanStatus(cgpa.minorsDegreeStatus),
      },
    ];
  }
  return [
    { label: "CGPA", value: formatDecimal(cgpa.regularCgpa) },
    { label: "Credits", value: regularCredits },
    { label: "Percentage", value: percentage },
    { label: "Percentile", value: percentileText },
    { label: "Batch Rank", value: batchRank },
    { label: "Degree Class", value: getShortDegreeClass(cgpa.degreeClass) },
    { label: "Degree Status", value: cleanStatus(cgpa.regularDegreeStatus) },
  ];
}

function looksNumeric(value: string): boolean {
  return /^[0-9+\-.,/% ]+$/.test(value);
}

function toStatItems(stats: StatCard[]): StatItem[] {
  return stats.map((stat) => ({
    label: stat.label,
    value: stat.value,
    small: !looksNumeric(stat.value),
  }));
}

export default async function StudentPage({ params }: PageProps) {
  const { hallTicket } = await params;
  const decoded = safeDecode(hallTicket);
  const result = safeLoad(() => getStudentPageData(decoded));
  if (!result.ok) return <DataUnavailable />;
  const data = result.data;
  if (!data) notFound();

  const {
    student,
    cgpa,
    semesters,
    marksBySemester,
    backlogs,
    rank,
    totalRanked,
    percentile,
  } = data;
  const studentType = getStudentDegreeTypeDisplay(student);
  const stats = buildStats(cgpa, rank, totalRanked, percentile);
  const primaryStats = stats.filter((stat) =>
    PRIMARY_STAT_LABELS.has(stat.label),
  );
  const secondaryStats = stats.filter(
    (stat) => !PRIMARY_STAT_LABELS.has(stat.label),
  );

  const validSemesters = semesters.filter((row) => row.sgpa > 0);
  const hasTrend = validSemesters.length > 0;
  const sgpaValues = validSemesters.map((row) => row.sgpa);
  const avgSgpa = sgpaValues.length
    ? sgpaValues.reduce((sum, value) => sum + value, 0) / sgpaValues.length
    : 0;
  const medianSgpa = median(sgpaValues) ?? 0;

  const totalFailedAttempts = backlogs.totalFailedAttempts;
  const activeBacklogs = backlogs.activeBacklogs;

  return (
    <div className="page">
      <header className="student-head">
        <div className="student-top">
          <div className="student-head-main">
            <h1 className="student-title">{displayValue(student.fullName)}</h1>
          </div>

          <div className="photo-frame">
            <StudentPhoto
              hallTicket={student.hallTicket}
              fullName={student.fullName}
              hasPhoto={student.hasPhoto}
            />
          </div>
        </div>

        <div
          className="identity-ledger identity-summary"
          aria-label="Student information"
        >
          <div className="identity-cell">
            <div className="cell-label">Roll Number</div>
            <div className="cell-value mono">{student.hallTicket}</div>
          </div>
          <div className="identity-cell">
            <div className="cell-label">Branch</div>
            <div className="cell-value">{displayValue(student.branch)}</div>
          </div>
          <div className="identity-cell">
            <div className="cell-label">Type</div>
            <div className="cell-value">
              <span className="badge badge-primary">{studentType}</span>
            </div>
          </div>
          <div className="identity-cell">
            <div className="cell-label">Status</div>
            <div className="cell-value">
              <StatusBadge status={student.status} />
            </div>
          </div>
        </div>

        <Disclosure
          label="Show personal & contact details"
          openLabel="Hide personal & contact details"
          className="personal-disclosure"
        >
          <div
            className="identity-ledger identity-personal"
            aria-label="Personal and contact details"
          >
            <div className="identity-cell">
              <div className="cell-label">DOB</div>
              <div className="cell-value tnum">{displayValue(student.dob)}</div>
            </div>
            <div className="identity-cell">
              <div className="cell-label">Blood Group</div>
              <div className="cell-value">
                {displayValue(student.bloodGroup)}
              </div>
            </div>
            <div className="identity-cell">
              <div className="cell-label">Phone</div>
              <div className="cell-value tnum">
                {displayValue(student.phone)}
              </div>
            </div>
            <div className="identity-cell identity-wide">
              <div className="cell-label">Address</div>
              <div className="cell-value">{displayValue(student.address)}</div>
            </div>
          </div>
        </Disclosure>
      </header>

      <section className="section" aria-labelledby="academic-summary">
        <div className="section-head">
          <div className="section-heading">
            <h2 className="section-title" id="academic-summary">
              Academic Summary
            </h2>
            <InfoTip label="About academic summary">
              Key results appear first. Percentile, track credits, and degree
              statuses are under More academic details.
            </InfoTip>
          </div>
        </div>

        {cgpa ? (
          <>
            <StatStrip
              label="Key academic results"
              columns={Math.min(primaryStats.length, 6)}
              items={toStatItems(primaryStats)}
            />
            {secondaryStats.length > 0 ? (
              <div className="summary-details">
                <Disclosure
                  label="Show more academic details"
                  openLabel="Hide more academic details"
                >
                  <StatStrip
                    label="Additional academic details"
                    columns={Math.min(secondaryStats.length, 4)}
                    items={toStatItems(secondaryStats)}
                  />
                </Disclosure>
              </div>
            ) : null}
          </>
        ) : (
          <div className="notice">
            <div>
              <div className="notice-title">No overall CGPA record</div>
              <p>No CGPA summary is on file for this student.</p>
            </div>
          </div>
        )}
      </section>

      {hasTrend ? (
        <StudentTrendSection
          semesters={validSemesters}
          averageSgpa={avgSgpa}
          medianSgpa={medianSgpa}
        />
      ) : null}

      <StudentBacklogSection
        rows={backlogs.rows}
        hallTicket={student.hallTicket}
        totalFailedAttempts={totalFailedAttempts}
        activeBacklogs={activeBacklogs}
      />

      <section className="section" aria-label="Semester-wise details">
        <StudentSemesterDetails
          key={student.hallTicket}
          semesters={semesters}
          marksBySemester={marksBySemester}
        />
      </section>
    </div>
  );
}

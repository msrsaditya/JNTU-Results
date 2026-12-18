"use client";

import { useEffect, useId, useMemo, useState } from "react";
import type { EChartsOption } from "echarts";
import { ChevronDown, Info } from "lucide-react";
import Disclosure from "@/components/Disclosure";
import EChart from "@/components/EChart";
import {
  TableEmptyMessage,
  TableToolbar,
  useTableLimit,
} from "@/components/TableControls";
import { useTheme } from "@/components/ThemeProvider";
import { DataTable, StatStrip, StatusBadge } from "@/components/ui";
import { isFailedAttempt } from "@/lib/analytics";
import type { StudentMark, StudentSemesterRecord } from "@/lib/types";
import { CHART_FONT_FAMILY, escapeHtml, getChartTheme } from "@/lib/chartTheme";
import { formatCredits, formatDecimal } from "@/lib/format";

const SUBJECT_TYPES = ["REGULAR", "HONORS", "MINORS"] as const;
const TYPE_LABELS: Record<string, string> = {
  REGULAR: "Regular",
  HONORS: "Honors",
  MINORS: "Minors",
};

export default function StudentSemesterDetails({
  semesters,
  marksBySemester,
}: {
  semesters: StudentSemesterRecord[];
  marksBySemester: Record<string, StudentMark[]>;
}) {
  const { theme } = useTheme();
  const chartTheme = useMemo(() => getChartTheme(theme), [theme]);
  const {
    colors,
    tooltipBase,
    axisLabelBase,
    axisNameBase,
    splitLineBase,
    axisLineBase,
  } = chartTheme;

  const [selected, setSelected] = useState(semesters[0]?.semester ?? "");

  useEffect(() => {
    if (semesters.length === 0) return;
    if (!semesters.some((row) => row.semester === selected)) {
      setSelected(semesters[0].semester);
    }
  }, [semesters, selected]);

  const info =
    semesters.find((row) => row.semester === selected) ?? semesters[0];
  const marks = info ? (marksBySemester[info.semester] ?? []) : [];
  const regularMarks = marks.filter((mark) => mark.subjectType === "REGULAR");
  const honorsMarks = marks.filter((mark) => mark.subjectType === "HONORS");
  const minorsMarks = marks.filter((mark) => mark.subjectType === "MINORS");
  const ticket = semesters[0]?.hallTicket ?? "student";
  const regularLimit = useTableLimit(
    `student-${ticket}-regular-marks`,
    regularMarks.length,
  );
  const honorsLimit = useTableLimit(
    `student-${ticket}-honors-marks`,
    honorsMarks.length,
  );
  const minorsLimit = useTableLimit(
    `student-${ticket}-minors-marks`,
    minorsMarks.length,
  );
  const regularCaptionId = useId();
  const honorsCaptionId = useId();
  const minorsCaptionId = useId();
  const gradeCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const mark of regularMarks) {
      const grade = mark.grade ?? "";
      if (!grade) continue;
      counts.set(grade, (counts.get(grade) ?? 0) + 1);
    }
    return [...counts.entries()].sort(
      (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
    );
  }, [regularMarks]);

  const gradeOption = useMemo<EChartsOption>(() => {
    const entries = gradeCounts;
    return {
      grid: { left: 10, right: 16, top: 28, bottom: 28, containLabel: true },
      tooltip: {
        ...tooltipBase,
        trigger: "axis",
        axisPointer: {
          type: "shadow",
          shadowStyle: { color: colors.pointerShadow },
        },
        formatter: (params: unknown) => {
          const list = Array.isArray(params) ? params : [params];
          const item = list[0] as { dataIndex?: number } | undefined;
          const entry =
            item?.dataIndex !== undefined ? entries[item.dataIndex] : undefined;
          if (!entry) return "";
          return `Grade <b>${escapeHtml(entry[0])}</b><br/><b>${entry[1]}</b> ${entry[1] === 1 ? "subject" : "subjects"}`;
        },
      },
      xAxis: {
        type: "category",
        data: entries.map(([grade]) => grade),
        name: "Grade",
        nameLocation: "middle",
        nameGap: 24,
        nameTextStyle: axisNameBase,
        axisLabel: axisLabelBase,
        axisLine: axisLineBase,
        axisTick: { show: false },
      },
      yAxis: {
        type: "value",
        name: "Count",
        nameTextStyle: { ...axisNameBase, align: "left" },
        nameGap: 12,
        minInterval: 1,
        axisLabel: axisLabelBase,
        axisLine: { show: false },
        axisTick: { show: false },
        splitLine: splitLineBase,
      },
      series: [
        {
          type: "bar",
          name: "Subjects",
          data: entries.map(([grade, count]) => ({
            value: count,
            itemStyle: {
              color: chartTheme.gradeColor(grade),
              borderRadius: [4, 4, 0, 0],
            },
          })),
          barMaxWidth: 38,
          label: {
            show: true,
            position: "top",
            color: colors.ink,
            fontFamily: CHART_FONT_FAMILY,
            fontSize: 11.5,
            fontWeight: 600,
          },
        },
      ],
    };
  }, [
    axisLabelBase,
    axisLineBase,
    axisNameBase,
    chartTheme,
    colors,
    gradeCounts,
    splitLineBase,
    tooltipBase,
  ]);

  if (semesters.length === 0) {
    return (
      <div className="empty-state">
        <h3>No semester details available</h3>
        <p>This student has no semester results on file.</p>
      </div>
    );
  }

  const gradeSummary = gradeCounts
    .map(([grade, count]) => `${grade} ${count}`)
    .join(", ");

  return (
    <>
      <div className="section-head">
        <div>
          <h2 className="section-title" id="semester-details">
            Semester-wise Details
          </h2>
          <p className="section-desc">
            Choose a semester to see its results and subject marks.
          </p>
        </div>
        <div className="control-row">
          <label className="field-label" htmlFor="student-semester-select">
            Semester
          </label>
          <span className="select-wrap">
            <select
              id="student-semester-select"
              className="select"
              value={info?.semester ?? selected}
              onChange={(event) => setSelected(event.target.value)}
            >
              {semesters.map((row) => (
                <option key={row.id} value={row.semester}>
                  {row.semester}
                </option>
              ))}
            </select>
            <ChevronDown size={16} strokeWidth={2} aria-hidden="true" />
          </span>
        </div>
      </div>

      {info ? (
        <StatStrip
          label="Selected semester summary"
          columns={3}
          items={[
            { label: "SGPA", value: formatDecimal(info.sgpa) },
            { label: "Credits", value: formatCredits(info.credits) },
            {
              label: "Status",
              value: <StatusBadge status={info.status} />,
              small: true,
            },
          ]}
        />
      ) : null}

      {marks.length === 0 ? (
        <div className="notice notice-info section-notice">
          <Info size={17} strokeWidth={2} aria-hidden="true" />
          <div>
            <div className="notice-title">
              No subject marks recorded for {info?.semester ?? "this semester"}
            </div>
            <p>
              This semester has no marks on file for this student. Lateral-entry
              students typically have no I-I or I-II marks; their SGPA reads
              0.00 with N/A status.
            </p>
          </div>
        </div>
      ) : (
        <Disclosure
          label="Show subjects and grade chart"
          openLabel="Hide subjects and grade chart"
        >
          <div className="semester-marks">
            {SUBJECT_TYPES.map((type) => {
              const typeMarks = marks.filter(
                (mark) => mark.subjectType === type,
              );
              if (typeMarks.length === 0) return null;
              const limitState =
                type === "REGULAR"
                  ? regularLimit
                  : type === "HONORS"
                    ? honorsLimit
                    : minorsLimit;
              const captionId =
                type === "REGULAR"
                  ? regularCaptionId
                  : type === "HONORS"
                    ? honorsCaptionId
                    : minorsCaptionId;
              const visibleMarks = typeMarks.slice(0, limitState.limit);
              return (
                <div className="subject-block" key={type}>
                  <div className="subject-block-head">
                    <h3 className="sub-title">{TYPE_LABELS[type]} Subjects</h3>
                    <TableToolbar
                      tableName={`${TYPE_LABELS[type]} Subjects (${info?.semester ?? ""})`}
                      caption={limitState.caption}
                      captionId={captionId}
                      disabled={limitState.disabled}
                      draft={limitState.draft}
                      onDraftChange={limitState.setDraft}
                      onCommit={limitState.commit}
                      onShowAll={limitState.showAll}
                    />
                  </div>
                  {visibleMarks.length === 0 ? (
                    <TableEmptyMessage />
                  ) : (
                    <DataTable
                      label={`${TYPE_LABELS[type]} subjects for ${info?.semester ?? ""}`}
                    >
                      <thead>
                        <tr>
                          <th scope="col" className="idx">
                            S.No.
                          </th>
                          <th scope="col">Code</th>
                          <th scope="col">Subject</th>
                          <th scope="col" className="num">
                            Credits
                          </th>
                          <th scope="col" className="center">
                            Gr
                          </th>
                          <th scope="col" className="num">
                            CGPA
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {visibleMarks.map((mark, index) => {
                          const failed = isFailedAttempt(
                            mark.grade,
                            mark.gradePoints,
                          );
                          return (
                            <tr key={`${mark.subjectCode}-${type}`}>
                              <td className="idx">{index + 1}</td>
                              <td
                                data-label="Code"
                                className="mono strong nowrap"
                                data-primary="true"
                              >
                                {mark.subjectCode}
                              </td>
                              <td data-label="Subject" className="wrap-cell">
                                {mark.subjectName ?? "-"}
                              </td>
                              <td data-label="Credits" className="num tnum">
                                {formatCredits(mark.credits)}
                              </td>
                              <td
                                data-label="Gr"
                                className="center strong"
                                style={{
                                  color: failed
                                    ? "var(--danger)"
                                    : "var(--ink)",
                                }}
                              >
                                {mark.grade ?? "-"}
                              </td>
                              <td data-label="CGPA" className="num tnum">
                                {mark.gradePoints}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </DataTable>
                  )}

                  {type === "REGULAR" && gradeCounts.length > 0 ? (
                    <div className="chart-card chart-card-plain subject-chart">
                      <EChart
                        option={gradeOption}
                        height={260}
                        label={`Grade counts for regular subjects in ${info?.semester ?? "the selected semester"}: ${gradeSummary}.`}
                      />
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </Disclosure>
      )}
    </>
  );
}

"use client";

import { useId, useMemo } from "react";
import Link from "next/link";
import type { EChartsOption } from "echarts";
import Disclosure from "@/components/Disclosure";
import EChart from "@/components/EChart";
import { useMeasure } from "@/components/MeasureProvider";
import {
  TableEmptyMessage,
  TableToolbar,
  useTableLimit,
} from "@/components/TableControls";
import { useTheme } from "@/components/ThemeProvider";
import { DataTable, InfoTip } from "@/components/ui";
import {
  qualifiesAsConsistentPerformer,
  sortConsistentPerformers,
} from "@/lib/analytics";
import { CHART_FONT_FAMILY, escapeHtml, getChartTheme } from "@/lib/chartTheme";
import {
  displayValue,
  formatCredits,
  formatDecimal,
  formatOptionalDecimal,
} from "@/lib/format";
import { measureLower, type Measure } from "@/lib/measure";
import type { TopperRow, ToppersData } from "@/lib/queries";

function compareNullableDesc(a: number | null, b: number | null): number {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return b - a;
}

function sortTopStudents(rows: TopperRow[], measure: Measure): TopperRow[] {
  if (measure === "average") return rows;
  return [...rows].sort((a, b) => {
    const medianDiff = compareNullableDesc(a.medianSgpa, b.medianSgpa);
    if (medianDiff !== 0) return medianDiff;
    const averageDiff = compareNullableDesc(a.averageSgpa, b.averageSgpa);
    if (averageDiff !== 0) return averageDiff;
    if (b.regularCgpa !== a.regularCgpa) return b.regularCgpa - a.regularCgpa;
    return a.hallTicket.localeCompare(b.hallTicket);
  });
}

function formatOptionalValue(value: number | null, fallback = "-"): string {
  return value === null ? fallback : formatDecimal(value);
}

export default function ToppersView({ data }: { data: ToppersData }) {
  const { theme } = useTheme();
  const { measure } = useMeasure();
  const chartTheme = useMemo(() => getChartTheme(theme), [theme]);
  const {
    colors,
    tooltipBase,
    axisLabelBase,
    axisNameBase,
    splitLineBase,
    axisLineBase,
  } = chartTheme;

  const totalStudents = data.topperRows.length;
  const sortedTopRows = useMemo(
    () => sortTopStudents(data.topperRows, measure),
    [data.topperRows, measure],
  );
  const topLimit = useTableLimit("toppers-top-students", totalStudents);
  const topRows = sortedTopRows.slice(0, topLimit.limit);

  const semTopperTotal = data.semesterToppers.length;
  const semLimit = useTableLimit("toppers-semester-toppers", semTopperTotal);
  const semRows = data.semesterToppers.slice(0, semLimit.limit);

  const qualifyingPerformers = useMemo(
    () =>
      sortConsistentPerformers(
        data.consistentPerformerCandidates.filter((row) =>
          qualifiesAsConsistentPerformer(row, measure),
        ),
        measure,
      ),
    [data.consistentPerformerCandidates, measure],
  );
  const consistentLimit = useTableLimit(
    "toppers-consistent-performers",
    qualifyingPerformers.length,
  );
  const consistentRows = qualifyingPerformers.slice(0, consistentLimit.limit);

  const topCaptionId = useId();
  const semCaptionId = useId();
  const consistentCaptionId = useId();

  const topDisclosureLabel =
    measure === "average" ? "Show CGPA chart" : "Show median SGPA chart";
  const topDisclosureOpenLabel =
    measure === "average" ? "Hide CGPA chart" : "Hide median SGPA chart";

  const topChartOption = useMemo<EChartsOption>(() => {
    const rows = topRows;
    const axisName = measure === "average" ? "CGPA" : "Median SGPA";
    return {
      grid: { left: 8, right: 46, top: 10, bottom: 26, containLabel: true },
      tooltip: {
        ...tooltipBase,
        trigger: "axis",
        axisPointer: {
          type: "shadow",
          shadowStyle: { color: colors.pointerShadow },
        },
        formatter: (params: unknown) => {
          const list = Array.isArray(params) ? params : [params];
          const item = list[0] as
            | { dataIndex?: number; value?: number }
            | undefined;
          const row =
            item?.dataIndex !== undefined ? rows[item.dataIndex] : undefined;
          if (!row) return "";
          if (measure === "average") {
            return `${escapeHtml(row.fullName ?? "Student")}<br/><span style="opacity:.7">${escapeHtml(row.hallTicket)}</span><br/><b>${formatDecimal(row.regularCgpa)}</b> CGPA`;
          }
          return `${escapeHtml(row.fullName ?? "Student")}<br/><span style="opacity:.7">${escapeHtml(row.hallTicket)}</span><br/><b>${formatOptionalValue(row.medianSgpa)}</b> Median SGPA<br/>CGPA: ${formatDecimal(row.regularCgpa)}`;
        },
      },
      xAxis: {
        type: "value",
        min: 0,
        max: 10,
        name: axisName,
        nameLocation: "middle",
        nameGap: 24,
        nameTextStyle: axisNameBase,
        axisLabel: axisLabelBase,
        axisLine: { show: false },
        axisTick: { show: false },
        splitLine: splitLineBase,
      },
      yAxis: {
        type: "category",
        inverse: true,
        data: rows.map((row) => row.fullName ?? row.hallTicket),
        axisLabel: {
          ...axisLabelBase,
          width: 168,
          overflow: "truncate",
          lineHeight: 14,
        },
        axisLine: { show: false },
        axisTick: { show: false },
      },
      series: [
        {
          type: "bar",
          name: axisName,
          data: rows.map((row) =>
            measure === "average" ? row.regularCgpa : (row.medianSgpa ?? 0),
          ),
          barMaxWidth: 19,
          itemStyle: { color: colors.primary, borderRadius: [0, 3, 3, 0] },
          emphasis: { itemStyle: { color: colors.accent } },
          label: {
            show: true,
            position: "right",
            color: colors.ink,
            fontFamily: CHART_FONT_FAMILY,
            fontSize: 11.5,
            fontWeight: 600,
            formatter: (params: { value?: unknown }) =>
              formatDecimal(params.value),
          },
        },
      ],
    };
  }, [
    axisLabelBase,
    axisNameBase,
    colors,
    measure,
    splitLineBase,
    tooltipBase,
    topRows,
  ]);

  const semChartOption = useMemo<EChartsOption>(() => {
    const rows = semRows;
    return {
      grid: { left: 12, right: 18, top: 30, bottom: 30, containLabel: true },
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
          const row =
            item?.dataIndex !== undefined ? rows[item.dataIndex] : undefined;
          if (!row) return "";
          return `${escapeHtml(row.semester)} topper<br/>${escapeHtml(row.name)}<br/><span style="opacity:.7">${escapeHtml(row.hallTicket)}</span><br/><b>${formatDecimal(row.sgpa)}</b> SGPA`;
        },
      },
      xAxis: {
        type: "category",
        data: rows.map((row) => row.semester),
        axisLabel: axisLabelBase,
        axisLine: axisLineBase,
        axisTick: { show: false },
      },
      yAxis: {
        type: "value",
        min: 0,
        max: 11,
        interval: 2,
        axisLabel: axisLabelBase,
        axisLine: { show: false },
        axisTick: { show: false },
        splitLine: splitLineBase,
      },
      series: [
        {
          type: "bar",
          name: "Semester CGPA",
          data: rows.map((row) => row.sgpa),
          barMaxWidth: 32,
          itemStyle: { color: colors.primary, borderRadius: [4, 4, 0, 0] },
          emphasis: { itemStyle: { color: colors.accent } },
          label: {
            show: true,
            position: "top",
            color: colors.ink,
            fontFamily: CHART_FONT_FAMILY,
            fontSize: 11.5,
            fontWeight: 600,
            formatter: (params: { value?: unknown }) =>
              formatDecimal(params.value),
          },
        },
      ],
    };
  }, [
    axisLabelBase,
    axisLineBase,
    colors,
    semRows,
    splitLineBase,
    tooltipBase,
  ]);

  const topChartHeight = Math.max(
    300,
    Math.min(2500, topRows.length * 31 + 56),
  );
  const semChartHeight = Math.max(
    340,
    Math.min(2000, semRows.length * 34 + 66),
  );
  const consistentColumnLabel =
    measure === "average" ? "Avg Sem. CGPA" : "Median Sem. CGPA";
  const consistentSectionDescription =
    measure === "average"
      ? "Students averaging at least 7.50 SGPA across all recorded semesters are ordered by lowest standard deviation."
      : "Students with a median of at least 7.50 SGPA across all recorded semesters are ordered by lowest standard deviation.";

  return (
    <>
      <section className="section" aria-labelledby="top-students">
        <div className="section-head">
          <div>
            <h2 className="section-title" id="top-students">
              Top Students
            </h2>
            <p className="section-desc">
              {measure === "average"
                ? "Students are ranked by regular CGPA, highest first."
                : "Students are ranked by median SGPA, highest first; missing SGPA values appear last."}
            </p>
          </div>
          <TableToolbar
            tableName="Top Students"
            caption={topLimit.caption}
            captionId={topCaptionId}
            disabled={topLimit.disabled}
            draft={topLimit.draft}
            onDraftChange={topLimit.setDraft}
            onCommit={topLimit.commit}
            onShowAll={topLimit.showAll}
          />
        </div>

        {topRows.length === 0 ? (
          <TableEmptyMessage />
        ) : (
          <DataTable label="Top students table">
            <thead>
              <tr>
                <th scope="col" className="idx">
                  S.No.
                </th>
                <th scope="col">Roll Number</th>
                <th scope="col">Name</th>
                <th scope="col" className="num">
                  CGPA
                </th>
                {measure === "median" ? (
                  <th scope="col" className="num">
                    Median SGPA
                  </th>
                ) : null}
                <th scope="col" className="num">
                  Percentage
                </th>
                <th scope="col" className="num">
                  Credits
                </th>
                <th scope="col">Class</th>
                <th scope="col" className="num">
                  Honors
                </th>
                <th scope="col" className="num">
                  Minors
                </th>
              </tr>
            </thead>
            <tbody>
              {topRows.map((row, index) => (
                <tr key={row.hallTicket}>
                  <td className="idx">{index + 1}</td>
                  <td
                    data-label="Roll Number"
                    className="nowrap"
                    data-primary="true"
                  >
                    <Link
                      className="roll-link"
                      href={`/students/${encodeURIComponent(row.hallTicket)}`}
                    >
                      {row.hallTicket}
                    </Link>
                  </td>
                  <td data-label="Name" className="strong wrap-cell">
                    <Link
                      className="row-link"
                      href={`/students/${encodeURIComponent(row.hallTicket)}`}
                    >
                      {displayValue(row.fullName)}
                    </Link>
                  </td>
                  <td data-label="CGPA" className="num strong tnum">
                    {formatDecimal(row.regularCgpa)}
                  </td>
                  {measure === "median" ? (
                    <td data-label="Median SGPA" className="num strong tnum">
                      {formatOptionalValue(row.medianSgpa)}
                    </td>
                  ) : null}
                  <td data-label="Percentage" className="num tnum">
                    {formatDecimal(row.regularPercentage)}
                  </td>
                  <td data-label="Credits" className="num tnum">
                    {formatCredits(row.regularCreditsSecured)}
                  </td>
                  <td data-label="Class" className="nowrap">
                    {displayValue(row.degreeClass)}
                  </td>
                  <td data-label="Honors" className="num tnum">
                    {formatOptionalDecimal(row.honorsCgpa)}
                  </td>
                  <td data-label="Minors" className="num tnum">
                    {formatOptionalDecimal(row.minorsCgpa)}
                  </td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        )}

        <Disclosure
          label={topDisclosureLabel}
          openLabel={topDisclosureOpenLabel}
        >
          <div className="chart-card chart-card-plain">
            {topRows.length === 0 ? (
              <TableEmptyMessage />
            ) : (
              <EChart
                option={topChartOption}
                height={topChartHeight}
                label={
                  measure === "average"
                    ? `Horizontal bar chart of the top ${topRows.length} students by regular CGPA: ${topRows
                        .map(
                          (row) =>
                            `${row.fullName ?? row.hallTicket} ${formatDecimal(row.regularCgpa)}`,
                        )
                        .join(", ")}.`
                    : `Horizontal bar chart of the top ${topRows.length} students by median SGPA: ${topRows
                        .map(
                          (row) =>
                            `${row.fullName ?? row.hallTicket} ${formatOptionalValue(row.medianSgpa)}`,
                        )
                        .join(", ")}.`
                }
              />
            )}
          </div>
        </Disclosure>
      </section>

      <section className="section" aria-labelledby="semester-toppers">
        <div className="section-head">
          <div>
            <h2 className="section-title" id="semester-toppers">
              Semester Toppers
            </h2>
            <p className="section-desc">
              The highest SGPA in each semester is shown, with ties noted beside
              the leading student.
            </p>
          </div>
          <TableToolbar
            tableName="Semester Toppers"
            caption={semLimit.caption}
            captionId={semCaptionId}
            disabled={semLimit.disabled}
            draft={semLimit.draft}
            onDraftChange={semLimit.setDraft}
            onCommit={semLimit.commit}
            onShowAll={semLimit.showAll}
          />
        </div>
        {semRows.length === 0 ? (
          <TableEmptyMessage />
        ) : (
          <DataTable label="Semester toppers table">
            <thead>
              <tr>
                <th scope="col" className="idx">
                  S.No.
                </th>
                <th scope="col">Semester</th>
                <th scope="col">Roll Number</th>
                <th scope="col">Name</th>
                <th scope="col" className="num">
                  Sem. CGPA
                </th>
              </tr>
            </thead>
            <tbody>
              {semRows.map((row, index) => (
                <tr key={row.semester}>
                  <td className="idx">{index + 1}</td>
                  <td
                    data-label="Semester"
                    className="strong nowrap"
                    data-primary="true"
                  >
                    {row.semester}
                  </td>
                  <td data-label="Roll Number" className="nowrap">
                    <Link
                      className="roll-link"
                      href={`/students/${encodeURIComponent(row.hallTicket)}`}
                    >
                      {row.hallTicket}
                    </Link>
                  </td>
                  <td data-label="Name" className="wrap-cell">
                    {row.name}
                  </td>
                  <td data-label="Sem. CGPA" className="num strong tnum">
                    {formatDecimal(row.sgpa)}
                  </td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        )}
        <Disclosure label="Show SGPA chart" openLabel="Hide SGPA chart">
          <div className="chart-card chart-card-plain">
            {semRows.length === 0 ? (
              <TableEmptyMessage />
            ) : (
              <EChart
                option={semChartOption}
                height={semChartHeight}
                label={`Bar chart of semester topper SGPA: ${semRows
                  .map((row) => `${row.semester} ${formatDecimal(row.sgpa)}`)
                  .join(", ")}.`}
              />
            )}
          </div>
        </Disclosure>
      </section>

      <section className="section" aria-labelledby="consistent-performers">
        <div className="section-head">
          <div>
            <div className="section-heading">
              <h2 className="section-title" id="consistent-performers">
                Most Consistent Performers
              </h2>
              <InfoTip label="About consistent performer calculations">
                Gap semesters count as 0 in the {measureLower(measure)} and
                standard deviation.
              </InfoTip>
            </div>
            <p className="section-desc">{consistentSectionDescription}</p>
          </div>
          <TableToolbar
            tableName="Most Consistent Performers"
            caption={consistentLimit.caption}
            captionId={consistentCaptionId}
            disabled={consistentLimit.disabled}
            draft={consistentLimit.draft}
            onDraftChange={consistentLimit.setDraft}
            onCommit={consistentLimit.commit}
            onShowAll={consistentLimit.showAll}
          />
        </div>
        {consistentRows.length === 0 ? (
          <TableEmptyMessage />
        ) : (
          <DataTable label="Most consistent performers table">
            <thead>
              <tr>
                <th scope="col" className="idx">
                  S.No.
                </th>
                <th scope="col">Roll Number</th>
                <th scope="col">Name</th>
                <th scope="col" className="num">
                  {consistentColumnLabel}
                </th>
                <th scope="col" className="num">
                  Std Dev
                </th>
                <th scope="col" className="num">
                  Batch Rank
                </th>
              </tr>
            </thead>
            <tbody>
              {consistentRows.map((row, index) => (
                <tr key={row.hallTicket}>
                  <td className="idx">{index + 1}</td>
                  <td
                    data-label="Roll Number"
                    className="nowrap"
                    data-primary="true"
                  >
                    <Link
                      className="roll-link"
                      href={`/students/${encodeURIComponent(row.hallTicket)}`}
                    >
                      {row.hallTicket}
                    </Link>
                  </td>
                  <td data-label="Name" className="strong wrap-cell">
                    <Link
                      className="row-link"
                      href={`/students/${encodeURIComponent(row.hallTicket)}`}
                    >
                      {displayValue(row.fullName)}
                    </Link>
                  </td>
                  <td
                    data-label={consistentColumnLabel}
                    className="num strong tnum"
                  >
                    {formatDecimal(
                      measure === "average"
                        ? row.meanSgpa
                        : (row.medianSgpa ?? 0),
                    )}
                  </td>
                  <td data-label="Std Dev" className="num tnum">
                    {formatDecimal(row.stdDev)}
                  </td>
                  <td data-label="Batch Rank" className="num tnum">
                    {row.batchRank}
                  </td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        )}
      </section>
    </>
  );
}

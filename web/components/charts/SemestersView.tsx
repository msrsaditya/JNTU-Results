"use client";

import { useId, useMemo, useState } from "react";
import Link from "next/link";
import type { EChartsOption } from "echarts";
import { ChevronDown } from "lucide-react";
import Disclosure from "@/components/Disclosure";
import EChart from "@/components/EChart";
import {
  TableEmptyMessage,
  TableToolbar,
  useTableLimit,
} from "@/components/TableControls";
import { useTheme } from "@/components/ThemeProvider";
import { ChartCard, DataTable, StatusBadge } from "@/components/ui";
import { computeBoxStats, type BoxStats } from "@/lib/analytics";
import { CHART_FONT_FAMILY, escapeHtml, getChartTheme } from "@/lib/chartTheme";
import {
  displayValue,
  formatCredits,
  formatDecimal,
  formatOptionalDecimal,
} from "@/lib/format";
import type { SemesterOptionData } from "@/lib/queries";

type BoxDatum = {
  semester: string;
  stats: BoxStats;
  color: string;
};

export default function SemestersView({ data }: { data: SemesterOptionData }) {
  const { theme } = useTheme();
  const chartTheme = useMemo(() => getChartTheme(theme), [theme]);
  const {
    colors,
    tooltipBase,
    axisLabelBase,
    axisNameBase,
    splitLineBase,
    axisLineBase,
    semesterColors,
  } = chartTheme;

  const [selected, setSelected] = useState(data.semesters[0] ?? "");
  const rows = data.rowsBySemesterForClient[selected] ?? [];
  const rankedLimit = useTableLimit("semesters-ranked-students", rows.length);
  const visibleRows = rows.slice(0, rankedLimit.limit);
  const rankedCaptionId = useId();
  const selectedLabel = selected || "the selected semester";

  const boxData = useMemo<BoxDatum[]>(
    () =>
      data.semesters.map((semester, index) => ({
        semester,
        stats: computeBoxStats(data.boxValues[semester] ?? []),
        color: semesterColors[index % semesterColors.length],
      })),
    [data.semesters, data.boxValues, semesterColors],
  );

  const boxOption = useMemo<EChartsOption>(() => {
    const seriesData = boxData.map((entry) => ({
      value: [
        entry.stats.lowerWhisker,
        entry.stats.q1,
        entry.stats.median,
        entry.stats.q3,
        entry.stats.upperWhisker,
      ],
      itemStyle: {
        color: `${entry.color}26`,
        borderColor: entry.color,
        borderWidth: 1.6,
      },
    }));
    const outlierData: Array<{
      value: [number, number];
      itemStyle: { color: string };
    }> = [];
    boxData.forEach((entry, index) => {
      entry.stats.outliers.forEach((outlier) => {
        outlierData.push({
          value: [index, outlier],
          itemStyle: { color: entry.color },
        });
      });
    });
    return {
      grid: { left: 10, right: 16, top: 24, bottom: 26, containLabel: true },
      tooltip: {
        ...tooltipBase,
        trigger: "item",
        formatter: (params: unknown) => {
          const p = params as {
            seriesType?: string;
            dataIndex?: number;
            value?: unknown;
          };
          if (p.seriesType === "scatter") {
            const value = Array.isArray(p.value) ? p.value : [];
            const sem = boxData[Number(value[0])]?.semester ?? "";
            return `${escapeHtml(sem)} · Outlier<br/><b>${formatDecimal(value[1])}</b> SGPA`;
          }
          const entry =
            p.dataIndex !== undefined ? boxData[p.dataIndex] : undefined;
          if (!entry) return "";
          const s = entry.stats;
          return `<b>${escapeHtml(entry.semester)}</b> · ${s.values.length} students<br/>Max whisker: ${formatDecimal(s.upperWhisker)}<br/>Q3: ${formatDecimal(s.q3)}<br/>Median: ${formatDecimal(s.median)}<br/>Q1: ${formatDecimal(s.q1)}<br/>Min whisker: ${formatDecimal(s.lowerWhisker)}<br/>Outliers: ${s.outliers.length}`;
        },
      },
      xAxis: {
        type: "category",
        data: boxData.map((entry) => entry.semester),
        axisLabel: axisLabelBase,
        axisLine: axisLineBase,
        axisTick: { show: false },
        splitArea: { show: false },
      },
      yAxis: {
        type: "value",
        name: "Semester CGPA",
        nameTextStyle: { ...axisNameBase, align: "left" },
        nameGap: 12,
        min: 0,
        max: 10.4,
        interval: 2,
        axisLabel: axisLabelBase,
        axisLine: { show: false },
        axisTick: { show: false },
        splitLine: splitLineBase,
      },
      series: [
        {
          type: "boxplot",
          name: "Semester CGPA",
          data: seriesData,
          boxWidth: ["14%", "46%"],
          emphasis: { itemStyle: { borderWidth: 2.2 } },
        },
        {
          type: "scatter",
          name: "Outliers",
          data: outlierData,
          symbolSize: 6,
          tooltip: { show: true },
          z: 5,
        },
      ],
    };
  }, [
    axisLabelBase,
    axisLineBase,
    axisNameBase,
    boxData,
    splitLineBase,
    tooltipBase,
  ]);

  const gradeOption = useMemo<EChartsOption>(() => {
    const gradeNames = data.gradeSeries.map((series) => series.grade);
    return {
      grid: { left: 10, right: 16, top: 16, bottom: 42, containLabel: true },
      legend: {
        show: true,
        bottom: 0,
        left: "center",
        icon: "roundRect",
        itemWidth: 10,
        itemHeight: 10,
        itemGap: 14,
        textStyle: {
          color: colors.ink2,
          fontFamily: CHART_FONT_FAMILY,
          fontSize: 11.5,
        },
      },
      tooltip: {
        ...tooltipBase,
        trigger: "axis",
        axisPointer: {
          type: "shadow",
          shadowStyle: { color: colors.pointerShadow },
        },
        formatter: (params: unknown) => {
          const list = Array.isArray(params) ? params : [params];
          const first = list[0] as
            | { axisValue?: string; dataIndex?: number }
            | undefined;
          const index = first?.dataIndex ?? 0;
          const lines = data.gradeSeries
            .map((series) => ({
              grade: series.grade,
              count: series.data[index] ?? 0,
            }))
            .filter((item) => item.count > 0)
            .map(
              (item) =>
                `<span style="display:inline-block;width:8px;height:8px;border-radius:2px;background:${chartTheme.gradeColor(item.grade)};margin-right:6px"></span>${escapeHtml(item.grade)}: <b>${item.count}</b>`,
            );
          return `<b>${escapeHtml(first?.axisValue)}</b><br/>${lines.join("<br/>")}`;
        },
      },
      xAxis: {
        type: "category",
        data: data.semesters,
        axisLabel: axisLabelBase,
        axisLine: axisLineBase,
        axisTick: { show: false },
      },
      yAxis: {
        type: "value",
        name: "Grade Count",
        nameTextStyle: { ...axisNameBase, align: "left" },
        nameGap: 12,
        axisLabel: axisLabelBase,
        axisLine: { show: false },
        axisTick: { show: false },
        splitLine: splitLineBase,
      },
      series: data.gradeSeries.map((series) => ({
        type: "bar",
        name: series.grade,
        stack: "grades",
        data: series.data,
        barMaxWidth: 34,
        itemStyle: { color: chartTheme.gradeColor(series.grade) },
        emphasis: { focus: "series" },
      })),
      color: gradeNames.map((grade) => chartTheme.gradeColor(grade)),
    };
  }, [
    axisLabelBase,
    axisLineBase,
    axisNameBase,
    chartTheme,
    colors,
    data.gradeSeries,
    data.semesters,
    splitLineBase,
    tooltipBase,
  ]);

  const avgOption = useMemo<EChartsOption>(() => {
    const semesters = data.averages.map((row) => row.semester);
    return {
      grid: { left: 10, right: 18, top: 34, bottom: 24, containLabel: true },
      legend: {
        show: true,
        top: 0,
        right: 0,
        icon: "circle",
        itemWidth: 8,
        itemHeight: 8,
        itemGap: 16,
        textStyle: {
          color: colors.ink2,
          fontFamily: CHART_FONT_FAMILY,
          fontSize: 12,
        },
      },
      tooltip: {
        ...tooltipBase,
        trigger: "axis",
        axisPointer: { type: "line", lineStyle: { color: colors.axis } },
        formatter: (params: unknown) => {
          const list = Array.isArray(params) ? params : [params];
          const index =
            (list[0] as { dataIndex?: number } | undefined)?.dataIndex ?? 0;
          const row = data.averages[index];
          if (!row) return "";
          return `<b>${escapeHtml(row.semester)}</b><br/>Average: <b>${formatDecimal(row.mean)}</b><br/>Median: <b>${formatDecimal(row.median)}</b><br/>Count: ${row.count}`;
        },
      },
      xAxis: {
        type: "category",
        data: semesters,
        boundaryGap: false,
        axisLabel: axisLabelBase,
        axisLine: axisLineBase,
        axisTick: { show: false },
      },
      yAxis: {
        type: "value",
        min: 0,
        max: 10,
        interval: 2,
        name: "CGPA",
        nameTextStyle: { ...axisNameBase, align: "left" },
        nameGap: 12,
        axisLabel: axisLabelBase,
        axisLine: { show: false },
        axisTick: { show: false },
        splitLine: splitLineBase,
      },
      series: [
        {
          type: "line",
          name: "Average",
          data: data.averages.map((row) => Number(row.mean.toFixed(4))),
          symbol: "circle",
          symbolSize: 7,
          lineStyle: { color: colors.primary, width: 2.6 },
          itemStyle: { color: colors.primary },
        },
        {
          type: "line",
          name: "Median",
          data: data.averages.map((row) => Number(row.median.toFixed(4))),
          symbol: "emptyCircle",
          symbolSize: 8,
          lineStyle: { color: colors.accentInk, width: 2, type: "dashed" },
          itemStyle: { color: colors.accentInk },
        },
      ],
    };
  }, [
    axisLabelBase,
    axisLineBase,
    axisNameBase,
    colors,
    data.averages,
    splitLineBase,
    tooltipBase,
  ]);

  const stdOption = useMemo<EChartsOption>(() => {
    const maxStd = Math.max(...data.averages.map((row) => row.stdDev), 0);
    const yMax = Math.ceil((maxStd + 0.12) * 10) / 10;
    return {
      grid: { left: 10, right: 16, top: 30, bottom: 26, containLabel: true },
      tooltip: {
        ...tooltipBase,
        trigger: "axis",
        axisPointer: {
          type: "shadow",
          shadowStyle: { color: colors.pointerShadowSlate },
        },
        formatter: (params: unknown) => {
          const list = Array.isArray(params) ? params : [params];
          const index =
            (list[0] as { dataIndex?: number } | undefined)?.dataIndex ?? 0;
          const row = data.averages[index];
          if (!row) return "";
          return `Semester: <b>${escapeHtml(row.semester)}</b><br/>Std Dev: <b>${formatDecimal(row.stdDev)}</b><br/>Count: ${row.count}`;
        },
      },
      xAxis: {
        type: "category",
        data: data.averages.map((row) => row.semester),
        name: "Semester",
        nameLocation: "middle",
        nameGap: 26,
        nameTextStyle: axisNameBase,
        axisLabel: axisLabelBase,
        axisLine: axisLineBase,
        axisTick: { show: false },
      },
      yAxis: {
        type: "value",
        name: "Standard Deviation",
        nameTextStyle: { ...axisNameBase, align: "left" },
        nameGap: 12,
        min: 0,
        max: yMax,
        axisLabel: axisLabelBase,
        axisLine: { show: false },
        axisTick: { show: false },
        splitLine: splitLineBase,
      },
      series: [
        {
          type: "bar",
          name: "Standard Deviation",
          data: data.averages.map((row) => Number(row.stdDev.toFixed(4))),
          barMaxWidth: 30,
          itemStyle: { color: colors.slate, borderRadius: [4, 4, 0, 0] },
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
    axisNameBase,
    colors,
    data.averages,
    splitLineBase,
    tooltipBase,
  ]);

  const boxSummary = boxData
    .map(
      (entry) =>
        `${entry.semester} median ${formatDecimal(entry.stats.median)}, range ${formatDecimal(entry.stats.lowerWhisker)} to ${formatDecimal(entry.stats.upperWhisker)}, ${entry.stats.outliers.length} outliers`,
    )
    .join("; ");
  const gradeSummary = data.gradeSeries
    .map(
      (series) =>
        `Grade ${series.grade}: ${series.data.reduce((sum, value) => sum + value, 0)} marks across semesters`,
    )
    .join("; ");
  const avgSummary = data.averages
    .map(
      (row) =>
        `${row.semester} average ${formatDecimal(row.mean)}, median ${formatDecimal(row.median)}, count ${row.count}`,
    )
    .join("; ");
  const stdSummary = data.averages
    .map(
      (row) =>
        `${row.semester} ${formatDecimal(row.stdDev)} (${row.count} students)`,
    )
    .join("; ");

  return (
    <>
      <section className="section" aria-labelledby="semester-overview">
        <div className="section-head">
          <div>
            <h2 className="section-title" id="semester-overview">
              Semester overview
            </h2>
            <p className="section-desc">
              Distributions and averages are shown across all eight semesters.
            </p>
          </div>
        </div>

        <div className="grid-2">
          <ChartCard
            title="Semester CGPA Distribution"
            description="Whiskers extend to 1.5× the interquartile range, and gap semesters are included at 0.00."
          >
            <EChart
              option={boxOption}
              height={320}
              label={`Box plot of semester SGPA across eight semesters. ${boxSummary}.`}
            />
          </ChartCard>

          <ChartCard
            title="Grade Counts"
            description="Regular subject grades are counted in each semester."
          >
            <EChart
              option={gradeOption}
              height={320}
              label={`Stacked bar chart of regular subject grade counts by semester. ${gradeSummary}.`}
            />
          </ChartCard>

          <ChartCard
            title="Average vs Median"
            description="Only valid SGPAs above 0 and up to 10 are included."
          >
            <EChart
              option={avgOption}
              height={320}
              label={`Line chart comparing average and median SGPA per semester. ${avgSummary}.`}
            />
          </ChartCard>

          <ChartCard
            title="Standard Deviation"
            description="Spread of valid SGPA within each semester. Hover to see the student count."
          >
            <EChart
              option={stdOption}
              height={320}
              label={`Bar chart of SGPA standard deviation per semester with counts: ${stdSummary}.`}
            />
          </ChartCard>
        </div>
      </section>

      <section
        className="section"
        id="ranked-students"
        aria-labelledby="ranked-students-title"
      >
        <div className="section-head">
          <div>
            <h2 className="section-title" id="ranked-students-title">
              Ranked Students
            </h2>
            <p className="section-desc">
              Choose a semester to see active students ordered by SGPA, highest
              first.
            </p>
          </div>
          <div className="section-tools">
            <div className="control-row">
              <label className="field-label" htmlFor="semester-select">
                Semester
              </label>
              <span className="select-wrap">
                <select
                  id="semester-select"
                  className="select"
                  value={selected}
                  onChange={(event) => setSelected(event.target.value)}
                >
                  {data.semesters.map((semester) => (
                    <option key={semester} value={semester}>
                      {semester}
                    </option>
                  ))}
                </select>
                <ChevronDown size={16} strokeWidth={2} aria-hidden="true" />
              </span>
            </div>
            <TableToolbar
              tableName={`Ranked Students (${selectedLabel})`}
              caption={rankedLimit.caption}
              captionId={rankedCaptionId}
              disabled={rankedLimit.disabled}
              draft={rankedLimit.draft}
              onDraftChange={rankedLimit.setDraft}
              onCommit={rankedLimit.commit}
              onShowAll={rankedLimit.showAll}
            />
          </div>
        </div>

        <Disclosure
          label={`Show ranked students for ${selectedLabel}`}
          openLabel="Hide ranked students"
        >
          {visibleRows.length === 0 ? (
            <TableEmptyMessage />
          ) : (
            <DataTable label={`Semester ${selected} performance table`}>
              <caption className="sr-only">
                Semester-wise performance for {selected}: {rows.length} active
                students sorted by SGPA descending.
              </caption>
              <thead>
                <tr>
                  <th scope="col" className="idx">
                    S.No.
                  </th>
                  <th scope="col">Roll Number</th>
                  <th scope="col">Name</th>
                  <th scope="col" className="num">
                    Sem. CGPA
                  </th>
                  <th scope="col" className="num">
                    Credits
                  </th>
                  <th scope="col">Status</th>
                  <th scope="col" className="num">
                    Honors
                  </th>
                  <th scope="col" className="num">
                    Minors
                  </th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((row, index) => (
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
                    <td data-label="Sem. CGPA" className="num strong tnum">
                      {formatDecimal(row.sgpa)}
                    </td>
                    <td data-label="Credits" className="num tnum">
                      {formatCredits(row.credits)}
                    </td>
                    <td data-label="Status">
                      <StatusBadge status={row.status} />
                    </td>
                    <td data-label="Honors" className="num tnum">
                      {formatOptionalDecimal(row.honorsSgpa)}
                    </td>
                    <td data-label="Minors" className="num tnum">
                      {formatOptionalDecimal(row.minorsSgpa)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </DataTable>
          )}
        </Disclosure>
      </section>
    </>
  );
}

"use client";

import { useMemo } from "react";
import type { EChartsOption } from "echarts";
import EChart from "@/components/EChart";
import { useMeasure } from "@/components/MeasureProvider";
import { useTheme } from "@/components/ThemeProvider";
import { ChartCard, ChartLegend, InfoTip } from "@/components/ui";
import { computeHistogram } from "@/lib/analytics";
import { CHART_FONT_FAMILY, escapeHtml, getChartTheme } from "@/lib/chartTheme";
import { formatDecimal, formatFixedHalfUp } from "@/lib/format";
import { measureLabel, measureLower, selectMeasureValue } from "@/lib/measure";
import type { OverviewData } from "@/lib/queries";

const GRADE_ORDER = [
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

function orderGrades(items: Array<{ name: string; value: number }>) {
  return [...items].sort((a, b) => {
    const ai = GRADE_ORDER.indexOf(a.name);
    const bi = GRADE_ORDER.indexOf(b.name);
    if (ai !== -1 && bi !== -1) return ai - bi;
    if (ai !== -1) return -1;
    if (bi !== -1) return 1;
    return a.name.localeCompare(b.name);
  });
}

function percentShare(value: number, total: number): string {
  if (total <= 0) return "0%";
  const pct = (value / total) * 100;
  const text = pct >= 10 ? pct.toFixed(0) : pct.toFixed(1);
  return `${text.replace(/\.0$/, "")}%`;
}

export default function OverviewCharts({ data }: { data: OverviewData }) {
  const { measure } = useMeasure();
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

  const degreeTotal = data.degreeDistribution.reduce(
    (sum, row) => sum + row.value,
    0,
  );
  const orderedGrades = useMemo(
    () => orderGrades(data.gradeDistribution),
    [data.gradeDistribution],
  );
  const gradeTotal = orderedGrades.reduce((sum, row) => sum + row.value, 0);

  const bins = useMemo(
    () => computeHistogram(data.cgpaValues, 30),
    [data.cgpaValues],
  );
  const binLabels = useMemo(
    () => bins.map((bin) => formatFixedHalfUp(bin.midpoint, 2)),
    [bins],
  );

  const degreeOption = useMemo<EChartsOption>(() => {
    const pieData = data.degreeDistribution.map((row) => ({
      name: row.name,
      value: row.value,
      itemStyle: { color: chartTheme.classColor(row.name) },
    }));
    return {
      tooltip: {
        ...tooltipBase,
        trigger: "item",
        formatter: (params: unknown) => {
          const p = params as {
            name?: string;
            value?: number;
            percent?: number;
          };
          return `${escapeHtml(p.name)}<br/><b>${escapeHtml(p.value)}</b> students · ${escapeHtml(p.percent)}%`;
        },
      },
      series: [
        {
          type: "pie",
          radius: ["0%", "72%"],
          center: ["50%", "50%"],
          data: pieData,
          itemStyle: {
            borderColor: colors.surface,
            borderWidth: 2,
            borderRadius: 3,
          },
          label: {
            show: true,
            position: "inside",
            color: colors.onSeries,
            fontSize: 11.5,
            fontWeight: 650,
            fontFamily: CHART_FONT_FAMILY,
            formatter: (params: { percent?: number }) =>
              (params.percent ?? 0) >= 8
                ? `${Math.round(params.percent ?? 0)}%`
                : "",
          },
          labelLine: { show: false },
          emphasis: { scale: true, scaleSize: 4 },
        },
      ],
    };
  }, [chartTheme, colors, data.degreeDistribution, tooltipBase]);

  const gradeOption = useMemo<EChartsOption>(() => {
    const pieData = orderedGrades.map((row) => ({
      name: row.name,
      value: row.value,
      itemStyle: { color: chartTheme.gradeColor(row.name) },
    }));
    return {
      tooltip: {
        ...tooltipBase,
        trigger: "item",
        formatter: (params: unknown) => {
          const p = params as {
            name?: string;
            value?: number;
            percent?: number;
          };
          return `Grade ${escapeHtml(p.name)}<br/><b>${escapeHtml(p.value)}</b> marks · ${escapeHtml(p.percent)}%`;
        },
      },
      title: {
        text: gradeTotal.toLocaleString("en-US"),
        subtext: "grades",
        left: "center",
        top: "34%",
        itemGap: 2,
        textStyle: {
          fontFamily: CHART_FONT_FAMILY,
          fontSize: 23,
          fontWeight: 660,
          color: colors.ink,
        },
        subtextStyle: {
          fontFamily: CHART_FONT_FAMILY,
          fontSize: 11.5,
          color: colors.muted,
        },
      },
      series: [
        {
          type: "pie",
          radius: ["47%", "73%"],
          center: ["50%", "50%"],
          data: pieData,
          itemStyle: {
            borderColor: colors.surface,
            borderWidth: 2,
            borderRadius: 3,
          },
          label: {
            show: true,
            position: "inside",
            color: colors.onSeries,
            fontSize: 11,
            fontWeight: 650,
            fontFamily: CHART_FONT_FAMILY,
            formatter: "{b}",
          },
          labelLine: { show: false },
          emphasis: { scale: true, scaleSize: 4 },
        },
      ],
    };
  }, [chartTheme, colors, gradeTotal, orderedGrades, tooltipBase]);

  const histogramOption = useMemo<EChartsOption>(() => {
    const selectedCgpa =
      selectMeasureValue(data.averageCgpa, data.medianCgpa, measure) ?? 0;
    let avgIndex = bins.findIndex(
      (bin) => selectedCgpa >= bin.lower && selectedCgpa <= bin.upper,
    );
    if (avgIndex === -1 && bins.length > 0) {
      avgIndex = selectedCgpa < bins[0].lower ? 0 : bins.length - 1;
    }
    const avgLabel = binLabels[avgIndex] ?? binLabels[0] ?? "0";
    const label = measureLabel(measure);
    return {
      grid: { left: 16, right: 26, top: 36, bottom: 42, containLabel: true },
      tooltip: {
        ...tooltipBase,
        trigger: "axis",
        axisPointer: {
          type: "shadow",
          shadowStyle: { color: colors.pointerShadow },
        },
        formatter: (params: unknown) => {
          const list = Array.isArray(params) ? params : [params];
          const first = list[0] as { dataIndex?: number } | undefined;
          const bin =
            first?.dataIndex !== undefined ? bins[first.dataIndex] : undefined;
          if (!bin) return "";
          return `CGPA ${formatFixedHalfUp(bin.lower, 2)}–${formatFixedHalfUp(bin.upper, 2)}<br/><b>${bin.count}</b> ${bin.count === 1 ? "student" : "students"}`;
        },
      },
      xAxis: {
        type: "category",
        data: binLabels,
        name: "CGPA",
        nameLocation: "middle",
        nameGap: 28,
        nameTextStyle: axisNameBase,
        axisLabel: { ...axisLabelBase, interval: 3, hideOverlap: true },
        axisLine: axisLineBase,
        axisTick: { show: false },
      },
      yAxis: {
        type: "value",
        name: "Number of Students",
        nameTextStyle: { ...axisNameBase, align: "left" },
        nameGap: 14,
        minInterval: 1,
        axisLabel: axisLabelBase,
        axisLine: { show: false },
        axisTick: { show: false },
        splitLine: splitLineBase,
      },
      series: [
        {
          type: "bar",
          name: "Students",
          data: bins.map((bin) => bin.count),
          barCategoryGap: "14%",
          itemStyle: { color: colors.primary, borderRadius: [3, 3, 0, 0] },
          emphasis: { itemStyle: { color: colors.primaryHover } },
          markLine: {
            silent: true,
            symbol: "none",
            lineStyle: { color: colors.danger, type: "dashed", width: 1.5 },
            label: {
              formatter: `${label}: ${formatDecimal(selectedCgpa)}`,
              color: colors.danger,
              fontFamily: CHART_FONT_FAMILY,
              fontSize: 11.5,
              fontWeight: 600,
              position: "insideEndTop",
              backgroundColor: colors.labelBg,
              padding: [2, 4],
              borderRadius: 3,
            },
            data: [{ xAxis: avgLabel }],
          },
        },
      ],
    };
  }, [
    axisLabelBase,
    axisLineBase,
    axisNameBase,
    binLabels,
    bins,
    chartTheme,
    colors,
    data.averageCgpa,
    data.medianCgpa,
    measure,
    splitLineBase,
    tooltipBase,
  ]);

  const degreeLegend = data.degreeDistribution.map((row) => ({
    label: row.name,
    value: row.value,
    color: chartTheme.classColor(row.name),
    share: percentShare(row.value, degreeTotal),
  }));

  const gradeLegend = orderedGrades.map((row) => ({
    label: row.name,
    value: row.value,
    color: chartTheme.gradeColor(row.name),
    share: percentShare(row.value, gradeTotal),
  }));

  const degreeSummary = data.degreeDistribution
    .map((row) => `${row.name} ${row.value}`)
    .join(", ");
  const gradeSummary = orderedGrades
    .map((row) => `${row.name} ${row.value}`)
    .join(", ");
  const histogramSummary = bins
    .filter((bin) => bin.count > 0)
    .map(
      (bin) =>
        `${formatFixedHalfUp(bin.lower, 2)} to ${formatFixedHalfUp(bin.upper, 2)}: ${bin.count}`,
    )
    .join(", ");

  return (
    <>
      <div className="grid-2">
        <ChartCard
          title="Degree Class Distribution"
          level={2}
          info={
            <InfoTip label="About degree class distribution">
              Regular degree class for every active student.
            </InfoTip>
          }
        >
          <div className="chart-stack">
            <EChart
              option={degreeOption}
              height={286}
              label={`Pie chart of degree class distribution for ${degreeTotal} active students: ${degreeSummary}.`}
            />
            <ChartLegend items={degreeLegend} />
          </div>
        </ChartCard>

        <ChartCard
          title="Overall Grade Distribution"
          level={2}
          info={
            <InfoTip label="About overall grade distribution">
              All recorded regular subject grades across active students.
            </InfoTip>
          }
        >
          <div className="chart-stack">
            <EChart
              option={gradeOption}
              height={286}
              label={`Donut chart of overall regular grade distribution across ${gradeTotal} marks: ${gradeSummary}.`}
            />
            <ChartLegend items={gradeLegend} />
          </div>
        </ChartCard>
      </div>

      <ChartCard
        title="CGPA Distribution"
        level={2}
        id="overview-cgpa"
        description={`Regular CGPA across 30 equal bins. The dashed line marks the cohort ${measureLower(measure)}.`}
      >
        <EChart
          option={histogramOption}
          height={320}
          label={`Histogram of regular CGPA among ${data.cgpaValues.length} active students, with a dashed ${measureLower(measure)} line at ${formatDecimal(selectMeasureValue(data.averageCgpa, data.medianCgpa, measure) ?? 0)}. Bin counts: ${histogramSummary}.`}
        />
      </ChartCard>
    </>
  );
}

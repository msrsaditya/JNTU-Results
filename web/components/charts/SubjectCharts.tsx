"use client";

import { useMemo } from "react";
import type { EChartsOption } from "echarts";
import EChart from "@/components/EChart";
import { useTheme } from "@/components/ThemeProvider";
import { CHART_FONT_FAMILY, escapeHtml, getChartTheme } from "@/lib/chartTheme";
import { formatDecimal } from "@/lib/format";
import { measureLower, selectMeasureValue, type Measure } from "@/lib/measure";
import type { SubjectStatistic } from "@/lib/types";

function chartHeight(rowCount: number): number {
  return Math.max(360, rowCount * 30 + 60);
}

function subjectWord(count: number): string {
  return count === 1 ? "subject" : "subjects";
}

function countWord(count: number): string {
  return count === 10 ? "ten" : String(count);
}

function measureWord(measure: Measure): string {
  return measure === "average" ? "Average" : "Median";
}

function roundChartValue(value: number): number {
  return Number(value.toFixed(4));
}

function niceScoreAxis(maxValue: number): { max: number; interval: number } {
  if (!Number.isFinite(maxValue) || maxValue <= 0)
    return { max: 1, interval: 0.25 };
  const rough = maxValue / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step =
    [1, 2, 2.5, 5, 10]
      .map((factor) => factor * power)
      .find((candidate) => candidate >= rough) ?? 10 * power;
  const interval = Number(step.toPrecision(6));
  const max = Number(
    (Math.ceil(maxValue / interval) * interval).toPrecision(12),
  );
  return { max, interval };
}

function formatTick(value: number): string {
  if (Number.isInteger(value)) return String(value);
  return value.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
}

export function HardSubjectsChart({
  data,
  measure,
}: {
  data: SubjectStatistic[];
  measure: Measure;
}) {
  const { theme } = useTheme();
  const chartTheme = useMemo(() => getChartTheme(theme), [theme]);
  const { colors, tooltipBase, axisLabelBase, axisNameBase, splitLineBase } =
    chartTheme;

  const option = useMemo<EChartsOption>(() => {
    const rows = data;
    const maxScore = rows.reduce(
      (current, row) => Math.max(current, row.failureScore),
      0,
    );
    const axis = niceScoreAxis(maxScore);
    return {
      grid: { left: 8, right: 72, top: 12, bottom: 34, containLabel: true },
      tooltip: {
        ...tooltipBase,
        trigger: "axis",
        axisPointer: {
          type: "shadow",
          shadowStyle: { color: colors.pointerShadowDanger },
        },
        formatter: (params: unknown) => {
          const list = Array.isArray(params) ? params : [params];
          const item = list[0] as { dataIndex?: number } | undefined;
          const row =
            item?.dataIndex !== undefined ? rows[item.dataIndex] : undefined;
          if (!row) return "";
          const selected =
            selectMeasureValue(row.avgCgpa, row.medianCgpa, measure) ?? 0;
          return `<b>${escapeHtml(row.subject)}</b> · ${escapeHtml(row.type)}<br/>Failure Score: <b>${formatDecimal(row.failureScore)}</b><br/>Students: ${row.students}<br/>Failed Students: ${row.failedStudents} (${formatDecimal(row.failedShare)}%)<br/>Failed Attempts: ${row.failedAttempts}<br/>${measureWord(measure)} CGPA: ${formatDecimal(selected)}`;
        },
      },
      xAxis: {
        type: "value",
        min: 0,
        max: axis.max,
        interval: axis.interval,
        name: "Failure Score",
        nameLocation: "middle",
        nameGap: 24,
        nameTextStyle: axisNameBase,
        axisLabel: {
          ...axisLabelBase,
          hideOverlap: true,
          formatter: (value: number) => formatTick(value),
        },
        axisLine: { show: false },
        axisTick: { show: false },
        splitLine: splitLineBase,
      },
      yAxis: {
        type: "category",
        inverse: true,
        data: rows.map((row) => row.subject),
        axisLabel: {
          ...axisLabelBase,
          width: 176,
          overflow: "break",
          lineHeight: 14,
        },
        axisLine: { show: false },
        axisTick: { show: false },
      },
      series: [
        {
          type: "bar",
          name: "Failure Score",
          data: rows.map((row) => roundChartValue(row.failureScore)),
          barMaxWidth: 18,
          itemStyle: { color: colors.danger, borderRadius: [0, 3, 3, 0] },
          emphasis: { itemStyle: { color: colors.danger, opacity: 0.82 } },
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
    data,
    measure,
    splitLineBase,
    tooltipBase,
  ]);

  const summary = data
    .map(
      (row) =>
        `${row.subject} (${row.type}) ${formatDecimal(row.failureScore)}`,
    )
    .join(", ");
  return (
    <EChart
      option={option}
      height={chartHeight(data.length)}
      label={`Horizontal bar chart of the ${countWord(data.length)} hardest ${subjectWord(data.length)} by failure score: ${summary}.`}
    />
  );
}

export function EasySubjectsChart({
  data,
  measure,
}: {
  data: SubjectStatistic[];
  measure: Measure;
}) {
  const { theme } = useTheme();
  const chartTheme = useMemo(() => getChartTheme(theme), [theme]);
  const { colors, tooltipBase, axisLabelBase, axisNameBase, splitLineBase } =
    chartTheme;

  const option = useMemo<EChartsOption>(() => {
    const rows = data;
    const axisName = `${measureWord(measure)} CGPA`;
    return {
      grid: { left: 8, right: 52, top: 12, bottom: 30, containLabel: true },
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
          const selected =
            selectMeasureValue(row.avgCgpa, row.medianCgpa, measure) ?? 0;
          return `<b>${escapeHtml(row.subject)}</b> · ${escapeHtml(row.type)}<br/>${axisName}: <b>${formatDecimal(selected)}</b><br/>Highest CGPA: ${formatDecimal(row.maxCgpa)}<br/>Students: ${row.students}<br/>Failed Students: ${row.failedStudents} (${formatDecimal(row.failedShare)}%)`;
        },
      },
      xAxis: {
        type: "value",
        min: 0,
        max: 10.6,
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
        data: rows.map((row) => row.subject),
        axisLabel: {
          ...axisLabelBase,
          width: 176,
          overflow: "break",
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
            roundChartValue(
              selectMeasureValue(row.avgCgpa, row.medianCgpa, measure) ?? 0,
            ),
          ),
          barMaxWidth: 18,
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
    data,
    measure,
    splitLineBase,
    tooltipBase,
  ]);

  const summary = data
    .map((row) => {
      const selected =
        selectMeasureValue(row.avgCgpa, row.medianCgpa, measure) ?? 0;
      return `${row.subject} (${row.type}) ${formatDecimal(selected)}`;
    })
    .join(", ");
  return (
    <EChart
      option={option}
      height={chartHeight(data.length)}
      label={`Horizontal bar chart of the ${countWord(data.length)} easiest ${subjectWord(data.length)} by ${measureLower(measure)} CGPA: ${summary}.`}
    />
  );
}

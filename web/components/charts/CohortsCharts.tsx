"use client";

import { useMemo } from "react";
import type { EChartsOption } from "echarts";
import EChart from "@/components/EChart";
import { useTheme } from "@/components/ThemeProvider";
import type { Measure } from "@/lib/measure";
import type { CohortsData } from "@/lib/queries";
import type { CohortStatistic } from "@/lib/types";
import { CHART_FONT_FAMILY, escapeHtml, getChartTheme } from "@/lib/chartTheme";
import { formatDecimal } from "@/lib/format";

export function CohortBarChart({
  rows,
  measure,
}: {
  rows: CohortStatistic[];
  measure: Measure;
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

  const option = useMemo<EChartsOption>(() => {
    const cohorts = rows;
    const axisName = measure === "average" ? "Average CGPA" : "Median CGPA";
    return {
      grid: { left: 14, right: 20, top: 28, bottom: 30, containLabel: true },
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
            item?.dataIndex !== undefined ? cohorts[item.dataIndex] : undefined;
          if (!row) return "";
          if (measure === "average") {
            return `<b>${escapeHtml(row.cohort)}</b><br/>Mean CGPA: <b>${formatDecimal(row.meanCgpa)}</b><br/>Std Dev: ${formatDecimal(row.stdDev)}<br/>Students: ${row.count}`;
          }
          return `<b>${escapeHtml(row.cohort)}</b><br/>Median CGPA: <b>${formatDecimal(row.medianCgpa)}</b><br/>Std Dev: ${formatDecimal(row.stdDev)}<br/>Students: ${row.count}`;
        },
      },
      xAxis: {
        type: "category",
        data: cohorts.map((row) => row.cohort),
        axisLabel: { ...axisLabelBase, fontSize: 12 },
        axisLine: axisLineBase,
        axisTick: { show: false },
      },
      yAxis: {
        type: "value",
        min: 0,
        max: 11,
        interval: 2,
        name: axisName,
        nameTextStyle: { ...axisNameBase, align: "left" },
        nameGap: 14,
        axisLabel: axisLabelBase,
        axisLine: { show: false },
        axisTick: { show: false },
        splitLine: splitLineBase,
      },
      series: [
        {
          type: "bar",
          name: measure === "average" ? "Mean CGPA" : "Median CGPA",
          data: cohorts.map((row) => ({
            value: measure === "average" ? row.meanCgpa : row.medianCgpa,
            itemStyle: {
              color: chartTheme.cohortColor(row.cohort),
              borderRadius: [4, 4, 0, 0],
            },
          })),
          barMaxWidth: 62,
          label: {
            show: true,
            position: "top",
            color: colors.ink,
            fontFamily: CHART_FONT_FAMILY,
            fontSize: 12,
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
    chartTheme,
    colors,
    measure,
    rows,
    splitLineBase,
    tooltipBase,
  ]);

  const measureWord = measure === "average" ? "average" : "median";
  const measureNoun = measure === "average" ? "mean" : "median";
  const summary = rows
    .map(
      (row) =>
        `${row.cohort} ${measureNoun} ${formatDecimal(
          measure === "average" ? row.meanCgpa : row.medianCgpa,
        )} across ${row.count} students`,
    )
    .join(", ");
  const height = Math.max(320, rows.length * 64 + 120);
  return (
    <EChart
      option={option}
      height={height}
      label={`Bar chart comparing ${measureWord} regular CGPA by entry cohort: ${summary}.`}
    />
  );
}

export function HonorsCompareChart({
  data,
  measure,
}: {
  data: CohortsData;
  measure: Measure;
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

  const option = useMemo<EChartsOption>(() => {
    const groups = data.honorsVsRegular;
    const axisName =
      measure === "average" ? "Average Regular CGPA" : "Median Regular CGPA";
    return {
      grid: { left: 14, right: 20, top: 28, bottom: 28, containLabel: true },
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
            item?.dataIndex !== undefined ? groups[item.dataIndex] : undefined;
          if (!row) return "";
          const value =
            measure === "average" ? row.avgRegularCgpa : row.medianRegularCgpa;
          return `<b>${escapeHtml(row.group)}</b><br/>${axisName}: <b>${formatDecimal(value)}</b>`;
        },
      },
      xAxis: {
        type: "category",
        data: groups.map((row) => row.group),
        axisLabel: { ...axisLabelBase, fontSize: 12 },
        axisLine: axisLineBase,
        axisTick: { show: false },
      },
      yAxis: {
        type: "value",
        min: 0,
        max: 11,
        interval: 2,
        name: axisName,
        nameTextStyle: { ...axisNameBase, align: "left" },
        nameGap: 14,
        axisLabel: axisLabelBase,
        axisLine: { show: false },
        axisTick: { show: false },
        splitLine: splitLineBase,
      },
      series: [
        {
          type: "bar",
          name: axisName,
          data: groups.map((row, index) => ({
            value:
              measure === "average"
                ? row.avgRegularCgpa
                : row.medianRegularCgpa,
            itemStyle: {
              color: index === 0 ? colors.primary : colors.stone,
              borderRadius: [4, 4, 0, 0],
            },
          })),
          barMaxWidth: 68,
          label: {
            show: true,
            position: "top",
            color: colors.ink,
            fontFamily: CHART_FONT_FAMILY,
            fontSize: 12,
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
    data.honorsVsRegular,
    measure,
    splitLineBase,
    tooltipBase,
  ]);

  const measureWord = measure === "average" ? "average" : "median";
  const summary = data.honorsVsRegular
    .map(
      (row) =>
        `${row.group} ${formatDecimal(
          measure === "average" ? row.avgRegularCgpa : row.medianRegularCgpa,
        )}`,
    )
    .join(" vs ");
  return (
    <EChart
      option={option}
      height={320}
      label={`Bar chart comparing ${measureWord} regular CGPA: ${summary}.`}
    />
  );
}

function axisRange(
  points: CohortsData["honorsPoints"],
  key: "regularCgpa" | "trackCgpa",
) {
  const values = points.map((point) => point[key]);
  if (values.length === 0) return { min: 0, max: 10 };
  const min = Math.min(...values);
  const max = Math.max(...values);
  return {
    min: Math.max(0, Math.floor((min - 0.3) * 10) / 10),
    max: Math.min(10, Math.ceil((max + 0.3) * 10) / 10),
  };
}

export function CorrelationChart({ data }: { data: CohortsData }) {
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

  const option = useMemo<EChartsOption>(() => {
    const honors = data.honorsPoints;
    const minors = data.minorsPoints;
    const all = [...honors, ...minors];
    const xRange = axisRange(all, "regularCgpa");
    const yRange = axisRange(all, "trackCgpa");
    return {
      grid: { left: 12, right: 22, top: 40, bottom: 36, containLabel: true },
      legend: {
        show: true,
        top: 0,
        right: 0,
        itemWidth: 10,
        itemHeight: 10,
        itemGap: 16,
        textStyle: {
          color: colors.ink2,
          fontFamily: CHART_FONT_FAMILY,
          fontSize: 11.5,
        },
      },
      tooltip: {
        ...tooltipBase,
        trigger: "item",
        formatter: (params: unknown) => {
          const p = params as {
            seriesName?: string;
            data?: { value?: [number, number]; name?: string; ticket?: string };
          };
          const value = p.data?.value;
          if (!value) return "";
          return `<b>${escapeHtml(p.data?.ticket)}</b> · ${escapeHtml(p.data?.name)}<br/>${escapeHtml(p.seriesName ?? "Track")}<br/>Regular CGPA: <b>${formatDecimal(value[0])}</b><br/>Track CGPA: <b>${formatDecimal(value[1])}</b>`;
        },
      },
      xAxis: {
        type: "value",
        name: "Regular CGPA",
        nameLocation: "middle",
        nameGap: 26,
        nameTextStyle: axisNameBase,
        min: xRange.min,
        max: xRange.max,
        axisLabel: axisLabelBase,
        axisLine: axisLineBase,
        axisTick: { show: false },
        splitLine: splitLineBase,
      },
      yAxis: {
        type: "value",
        name: "Track CGPA",
        nameTextStyle: { ...axisNameBase, align: "left" },
        nameGap: 12,
        min: yRange.min,
        max: yRange.max,
        axisLabel: axisLabelBase,
        axisLine: { show: false },
        axisTick: { show: false },
        splitLine: splitLineBase,
      },
      series: [
        {
          type: "scatter",
          name: "Honors",
          symbol: "circle",
          symbolSize: 9,
          itemStyle: { color: colors.primary },
          data: honors.map((point) => ({
            value: [point.regularCgpa, point.trackCgpa],
            name: point.fullName ?? "",
            ticket: point.hallTicket,
            itemStyle: {
              color: colors.primary,
              borderColor: colors.surface,
              borderWidth: 1,
            },
          })),
          emphasis: { scale: 1.5 },
        },
        {
          type: "scatter",
          name: "Minors",
          symbol: "rect",
          symbolSize: 9,
          itemStyle: { color: colors.accentInk },
          data: minors.map((point) => ({
            value: [point.regularCgpa, point.trackCgpa],
            name: point.fullName ?? "",
            ticket: point.hallTicket,
            itemStyle: {
              color: colors.accentInk,
              borderColor: colors.surface,
              borderWidth: 1,
            },
          })),
          emphasis: { scale: 1.5 },
        },
      ],
    };
  }, [
    axisLabelBase,
    axisLineBase,
    axisNameBase,
    colors,
    data.honorsPoints,
    data.minorsPoints,
    splitLineBase,
    tooltipBase,
  ]);

  const honorsSummary = data.honorsPoints
    .map(
      (p) =>
        `${p.hallTicket} regular ${formatDecimal(p.regularCgpa)}, honors ${formatDecimal(p.trackCgpa)}`,
    )
    .join("; ");
  const minorsSummary = data.minorsPoints
    .map(
      (p) =>
        `${p.hallTicket} regular ${formatDecimal(p.regularCgpa)}, minors ${formatDecimal(p.trackCgpa)}`,
    )
    .join("; ");
  return (
    <EChart
      option={option}
      height={320}
      label={`Scatter plot comparing regular CGPA with track CGPA. Honors points: ${honorsSummary}. Minors points: ${minorsSummary}.`}
    />
  );
}

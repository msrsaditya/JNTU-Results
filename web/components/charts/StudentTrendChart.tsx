"use client";

import { useMemo } from "react";
import type { EChartsOption } from "echarts";
import type { LineSeriesOption } from "echarts/charts";
import EChart from "@/components/EChart";
import { useTheme } from "@/components/ThemeProvider";
import type { Measure } from "@/lib/measure";
import type { StudentSemesterRecord } from "@/lib/types";
import { CHART_FONT_FAMILY, escapeHtml, getChartTheme } from "@/lib/chartTheme";
import { formatDecimal } from "@/lib/format";

export default function StudentTrendChart({
  semesters,
  referenceValue,
  measure,
}: {
  semesters: StudentSemesterRecord[];
  referenceValue: number;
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

  const valid = useMemo(
    () => semesters.filter((row) => row.sgpa > 0),
    [semesters],
  );
  const showHonors = valid.some((row) => row.honorsSgpa > 0);
  const showMinors = valid.some((row) => row.minorsSgpa > 0);

  const option = useMemo<EChartsOption>(() => {
    const labels = valid.map((row) => row.semester);
    const referenceLabel = measure === "average" ? "Average" : "Median";
    const regular: LineSeriesOption[] = [
      {
        type: "line",
        name: "Regular",
        data: valid.map((row) => row.sgpa),
        symbol: "circle",
        symbolSize: 6.5,
        lineStyle: { color: colors.primary, width: 2.6 },
        itemStyle: { color: colors.primary },
        markLine: {
          silent: true,
          symbol: "none",
          lineStyle: { color: colors.danger, type: "dotted", width: 1.5 },
          label: {
            formatter: `${referenceLabel}: ${formatDecimal(referenceValue)}`,
            color: colors.danger,
            fontFamily: CHART_FONT_FAMILY,
            fontSize: 11.5,
            fontWeight: 600,
            position: "insideEndTop",
            backgroundColor: colors.labelBg,
            padding: [2, 4],
            borderRadius: 3,
          },
          data: [{ yAxis: referenceValue }],
        },
      },
    ];
    if (showHonors) {
      regular.push({
        type: "line",
        name: "Honors",
        data: valid.map((row) => row.honorsSgpa),
        symbol: "circle",
        symbolSize: 5.5,
        lineStyle: { color: colors.accentInk, width: 2, type: "dashed" },
        itemStyle: { color: colors.accentInk },
      });
    }
    if (showMinors) {
      regular.push({
        type: "line",
        name: "Minors",
        data: valid.map((row) => row.minorsSgpa),
        symbol: "rect",
        symbolSize: 5.5,
        lineStyle: { color: colors.slate, width: 2, type: "dashed" },
        itemStyle: { color: colors.slate },
      });
    }
    return {
      grid: { left: 12, right: 22, top: 36, bottom: 26, containLabel: true },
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
          const list = (Array.isArray(params) ? params : [params]) as Array<{
            axisValue?: string;
            seriesName?: string;
            value?: unknown;
            color?: string;
          }>;
          if (list.length === 0) return "";
          const lines = list.map(
            (item) =>
              `<span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${escapeHtml(item.color ?? colors.primary)};margin-right:6px"></span>${escapeHtml(item.seriesName)}: <b>${formatDecimal(item.value)}</b>`,
          );
          return `<b>${escapeHtml(list[0].axisValue)}</b><br/>${lines.join("<br/>")}`;
        },
      },
      xAxis: {
        type: "category",
        data: labels,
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
        name: "SGPA",
        nameTextStyle: { ...axisNameBase, align: "left" },
        nameGap: 12,
        axisLabel: axisLabelBase,
        axisLine: { show: false },
        axisTick: { show: false },
        splitLine: splitLineBase,
      },
      series: regular,
    };
  }, [
    axisLabelBase,
    axisLineBase,
    axisNameBase,
    colors,
    measure,
    referenceValue,
    showHonors,
    showMinors,
    splitLineBase,
    tooltipBase,
    valid,
  ]);

  const regularSummary = valid
    .map((row) => `${row.semester} ${formatDecimal(row.sgpa)}`)
    .join(", ");
  const honorsSummary = showHonors
    ? ` Honors SGPA: ${valid.map((row) => `${row.semester} ${formatDecimal(row.honorsSgpa)}`).join(", ")}.`
    : "";
  const minorsSummary = showMinors
    ? ` Minors SGPA: ${valid.map((row) => `${row.semester} ${formatDecimal(row.minorsSgpa)}`).join(", ")}.`
    : "";
  const lineWord = measure === "average" ? "average" : "median";

  return (
    <EChart
      option={option}
      height={320}
      label={`Performance trend line chart for valid semesters. Regular SGPA: ${regularSummary}.${honorsSummary}${minorsSummary} Dotted ${lineWord} line at ${formatDecimal(referenceValue)}.`}
    />
  );
}

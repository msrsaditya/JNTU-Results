export type ChartThemeName = "light" | "dark";

export function escapeHtml(value: unknown): string {
  return String(value ?? "").replace(/[&<>"']/g, (character) => {
    switch (character) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      case "'":
        return "&#39;";
      default:
        return character;
    }
  });
}

const LIGHT_COLORS = {
  ink: "#15221e",
  ink2: "#33443d",
  muted: "#53645c",
  grid: "#e4eae5",
  axis: "#c5d0c8",
  surface: "#fbfcfa",
  primary: "#0d5c55",
  primaryHover: "#0a4a44",
  accent: "#b57614",
  accentInk: "#8a5a0c",
  slate: "#3f5f8a",
  danger: "#a83224",
  sage: "#5d7a6c",
  stone: "#7d8d85",
  violet: "#7b5ea7",
  clay: "#8e5d36",
  onSeries: "#ffffff",
  labelBg: "rgba(251, 252, 250, 0.9)",
  tooltipBg: "#11231e",
  tooltipBorder: "#11231e",
  tooltipText: "#f1f5f2",
  tooltipShadow: "0 8px 24px rgba(17, 35, 30, 0.24)",
  pointerShadow: "rgba(13, 92, 85, 0.06)",
  pointerShadowSlate: "rgba(63, 95, 138, 0.08)",
  pointerShadowDanger: "rgba(168, 50, 36, 0.07)",
};

const DARK_COLORS = {
  ink: "#e7efe9",
  ink2: "#c3d1c9",
  muted: "#97aa9f",
  grid: "#24362e",
  axis: "#3d5449",
  surface: "#131f1a",
  primary: "#63c7b8",
  primaryHover: "#86d9cd",
  accent: "#e0a94e",
  accentInk: "#f0bf6a",
  slate: "#8fb2dd",
  danger: "#ef8e7d",
  sage: "#8fb7a1",
  stone: "#8fa39a",
  violet: "#b79be0",
  clay: "#d29b72",
  onSeries: "#ffffff",
  labelBg: "rgba(19, 31, 26, 0.92)",
  tooltipBg: "#22352d",
  tooltipBorder: "#3e5a4d",
  tooltipText: "#f2f7f3",
  tooltipShadow: "0 10px 28px rgba(0, 0, 0, 0.4)",
  pointerShadow: "rgba(125, 208, 195, 0.1)",
  pointerShadowSlate: "rgba(143, 178, 221, 0.12)",
  pointerShadowDanger: "rgba(239, 142, 125, 0.12)",
};

export type ChartColors = typeof LIGHT_COLORS;

const LIGHT_GRADES: Record<string, string> = {
  O: "#08403b",
  "A+": "#08403b",
  A: "#0d5c55",
  "B+": "#2f7269",
  B: "#2f7269",
  C: "#7a5109",
  D: "#7e4a2a",
  E: "#5f554c",
  F: "#a83224",
  AB: "#a83224",
  ABSENT: "#a83224",
  FAIL: "#a83224",
  CMP: "#a8b3ad",
};

const DARK_GRADES: Record<string, string> = {
  O: "#186e66",
  "A+": "#186e66",
  A: "#1f8076",
  "B+": "#37877d",
  B: "#37877d",
  C: "#966714",
  D: "#875431",
  E: "#6a5f56",
  F: "#bd4838",
  AB: "#bd4838",
  ABSENT: "#bd4838",
  FAIL: "#bd4838",
  CMP: "#7f948a",
};

const LIGHT_SEMESTERS = [
  "#0d5c55",
  "#1f7268",
  "#3f5f8a",
  "#8a5a0c",
  "#7b5ea7",
  "#a83224",
  "#5d7a6c",
  "#8e5d36",
];

const DARK_SEMESTERS = [
  "#5cc0b2",
  "#57a99e",
  "#84a9d6",
  "#dfa84e",
  "#b497dd",
  "#e38777",
  "#8fb7a1",
  "#d09a72",
];

export type ChartTheme = {
  name: ChartThemeName;
  colors: ChartColors;
  semesterColors: string[];
  tooltipBase: {
    backgroundColor: string;
    borderColor: string;
    borderWidth: number;
    padding: [number, number];
    textStyle: {
      color: string;
      fontFamily: string;
      fontSize: number;
    };
    extraCssText: string;
    confine: boolean;
  };
  axisLabelBase: {
    color: string;
    fontFamily: string;
    fontSize: number;
  };
  axisNameBase: {
    color: string;
    fontFamily: string;
    fontSize: number;
  };
  splitLineBase: {
    lineStyle: {
      color: string;
      type: "solid";
    };
  };
  axisLineBase: {
    lineStyle: {
      color: string;
    };
  };
  gradeColor: (grade: string | null | undefined) => string;
  classColor: (degreeClass: string | null | undefined) => string;
  cohortColor: (cohort: string | null | undefined) => string;
};

export const CHART_FONT_FAMILY =
  'var(--font-archivo), "Archivo", system-ui, sans-serif';
export const CHART_MONO_FAMILY =
  'var(--font-mono-jb), "JetBrains Mono", ui-monospace, monospace';

function buildChartTheme(
  name: ChartThemeName,
  colors: ChartColors,
  grades: Record<string, string>,
  semesterColors: string[],
): ChartTheme {
  const gradeColor = (grade: string | null | undefined) => {
    const key = String(grade ?? "")
      .trim()
      .toUpperCase();
    return grades[key] ?? colors.stone;
  };
  const classColor = (degreeClass: string | null | undefined) => {
    const upper = String(degreeClass ?? "").toUpperCase();
    if (upper.includes("DISTINCTION")) return colors.primary;
    if (upper.includes("FIRST")) return colors.slate;
    if (upper.includes("SECOND")) return colors.accentInk;
    if (upper.includes("PASS") || upper.includes("THIRD")) return colors.sage;
    return colors.stone;
  };
  const cohortColor = (cohort: string | null | undefined) => {
    const upper = String(cohort ?? "").toUpperCase();
    if (upper.includes("REGULAR")) return colors.primary;
    if (upper.includes("LATERAL")) return colors.slate;
    return colors.stone;
  };

  return {
    name,
    colors,
    semesterColors,
    tooltipBase: {
      backgroundColor: colors.tooltipBg,
      borderColor: colors.tooltipBorder,
      borderWidth: 1,
      padding: [8, 11],
      textStyle: {
        color: colors.tooltipText,
        fontFamily: CHART_FONT_FAMILY,
        fontSize: 12,
      },
      extraCssText: `box-shadow: ${colors.tooltipShadow}; border-radius: 8px;`,
      confine: true,
    },
    axisLabelBase: {
      color: colors.muted,
      fontFamily: CHART_FONT_FAMILY,
      fontSize: 11.5,
    },
    axisNameBase: {
      color: colors.muted,
      fontFamily: CHART_FONT_FAMILY,
      fontSize: 12,
    },
    splitLineBase: {
      lineStyle: {
        color: colors.grid,
        type: "solid",
      },
    },
    axisLineBase: {
      lineStyle: {
        color: colors.axis,
      },
    },
    gradeColor,
    classColor,
    cohortColor,
  };
}

export const LIGHT_CHART_THEME = buildChartTheme(
  "light",
  LIGHT_COLORS,
  LIGHT_GRADES,
  LIGHT_SEMESTERS,
);
export const DARK_CHART_THEME = buildChartTheme(
  "dark",
  DARK_COLORS,
  DARK_GRADES,
  DARK_SEMESTERS,
);

export function getChartTheme(theme: ChartThemeName): ChartTheme {
  return theme === "dark" ? DARK_CHART_THEME : LIGHT_CHART_THEME;
}

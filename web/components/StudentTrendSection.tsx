"use client";

import { useMeasure } from "@/components/MeasureProvider";
import StudentTrendChart from "@/components/charts/StudentTrendChart";
import { InfoTip, StatStrip } from "@/components/ui";
import { computeSgpaTrend, sampleStdDev } from "@/lib/analytics";
import { formatDecimal } from "@/lib/format";
import { measureLower, selectMeasureValue } from "@/lib/measure";
import type { StudentSemesterRecord } from "@/lib/types";

export default function StudentTrendSection({
  semesters,
  averageSgpa,
  medianSgpa,
}: {
  semesters: StudentSemesterRecord[];
  averageSgpa: number;
  medianSgpa: number;
}) {
  const { measure } = useMeasure();
  const selected = selectMeasureValue(averageSgpa, medianSgpa, measure) ?? 0;
  const values = semesters.map((row) => row.sgpa);
  const highSgpa = values.length ? Math.max(...values) : 0;
  const lowSgpa = values.length ? Math.min(...values) : 0;
  const stdSgpa = sampleStdDev(values);
  const trend = computeSgpaTrend(values);
  const trendText = `${trend >= 0 ? "+" : ""}${formatDecimal(trend)}`;

  return (
    <section className="section" aria-labelledby="performance-trend">
      <div className="section-head">
        <div>
          <div className="section-heading">
            <h2 className="section-title" id="performance-trend">
              Performance Trend
            </h2>
            <InfoTip label="About the performance trend">
              Only semesters with an SGPA above zero are shown. The dotted line
              marks the student&apos;s {measureLower(measure)}.
            </InfoTip>
          </div>
        </div>
      </div>
      <StatStrip
        label="Performance trend statistics"
        items={[
          { label: "High", value: formatDecimal(highSgpa) },
          { label: "Low", value: formatDecimal(lowSgpa) },
          {
            label: measure === "average" ? "Average" : "Median",
            value: formatDecimal(selected),
          },
          { label: "Std Dev", value: formatDecimal(stdSgpa) },
          { label: "Trend", value: trendText },
        ]}
      />
      <div className="chart-card chart-card-plain chart-after-stats">
        <StudentTrendChart
          key={semesters[0]?.hallTicket ?? "student"}
          semesters={semesters}
          referenceValue={selected}
          measure={measure}
        />
      </div>
    </section>
  );
}

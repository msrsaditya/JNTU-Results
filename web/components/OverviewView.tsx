"use client";

import OverviewCharts from "@/components/charts/OverviewCharts";
import { useMeasure } from "@/components/MeasureProvider";
import { InfoTip, PageHeader, StatStrip } from "@/components/ui";
import { formatDecimal } from "@/lib/format";
import { measureLabel, selectMeasureValue } from "@/lib/measure";
import type { OverviewData } from "@/lib/queries";

export default function OverviewView({ data }: { data: OverviewData }) {
  const { measure } = useMeasure();
  const selectedCgpa =
    selectMeasureValue(data.averageCgpa, data.medianCgpa, measure) ?? 0;

  return (
    <div className="page">
      <PageHeader
        title="Overview"
        info={
          <InfoTip label="About these figures">
            Active students only. Detained students are excluded from every
            figure on this page.
          </InfoTip>
        }
      />

      <section className="section" aria-labelledby="key-statistics">
        <div className="section-head">
          <h2 className="section-title" id="key-statistics">
            Key statistics
          </h2>
        </div>
        <StatStrip
          label="Key statistics"
          items={[
            { label: "Total Students", value: data.totalStudents },
            { label: "Honors", value: data.honorsCount },
            { label: "Minors", value: data.minorsCount },
            { label: "Highest CGPA", value: formatDecimal(data.highestCgpa) },
            {
              label: `${measureLabel(measure)} CGPA`,
              value: formatDecimal(selectedCgpa),
            },
          ]}
        />
      </section>

      <OverviewCharts data={data} />
    </div>
  );
}

"use client";

import { useId } from "react";
import Disclosure from "@/components/Disclosure";
import { useMeasure } from "@/components/MeasureProvider";
import {
  TableEmptyMessage,
  TableToolbar,
  useTableLimit,
} from "@/components/TableControls";
import {
  CohortBarChart,
  CorrelationChart,
  HonorsCompareChart,
} from "@/components/charts/CohortsCharts";
import { ChartCard, DataTable, StatStrip } from "@/components/ui";
import { formatDecimal } from "@/lib/format";
import type { CohortsData } from "@/lib/queries";

export default function CohortsView({ data }: { data: CohortsData }) {
  const { measure } = useMeasure();
  const cohortLimit = useTableLimit("cohorts-entry", data.cohorts.length);
  const visibleCohorts = data.cohorts.slice(0, cohortLimit.limit);
  const cohortCaptionId = useId();
  const hasTrackChart =
    data.honorsPoints.length > 0 || data.minorsPoints.length > 0;
  const isAverage = measure === "average";
  const measureLowerWord = isAverage ? "average" : "median";

  return (
    <>
      <section className="section" aria-labelledby="entry-cohorts">
        <div className="section-head">
          <div>
            <h2 className="section-title" id="entry-cohorts">
              Entry Cohorts
            </h2>
            <p className="section-desc">
              Regular CGPA is summarized by student entry type.
            </p>
          </div>
          <TableToolbar
            tableName="Entry Cohorts"
            caption={cohortLimit.caption}
            captionId={cohortCaptionId}
            disabled={cohortLimit.disabled}
            draft={cohortLimit.draft}
            onDraftChange={cohortLimit.setDraft}
            onCommit={cohortLimit.commit}
            onShowAll={cohortLimit.showAll}
          />
        </div>
        {visibleCohorts.length === 0 ? (
          <TableEmptyMessage />
        ) : (
          <DataTable label="Cohort statistics table">
            <thead>
              <tr>
                <th scope="col">Cohort</th>
                <th scope="col" className="num">
                  Mean CGPA
                </th>
                <th scope="col" className="num">
                  Median CGPA
                </th>
                <th scope="col" className="num">
                  Std Dev
                </th>
                <th scope="col" className="num">
                  Count
                </th>
              </tr>
            </thead>
            <tbody>
              {visibleCohorts.map((row) => (
                <tr key={row.cohort}>
                  <td
                    data-label="Cohort"
                    className="strong"
                    data-primary="true"
                  >
                    {row.cohort}
                  </td>
                  <td data-label="Mean CGPA" className="num strong tnum">
                    {formatDecimal(row.meanCgpa)}
                  </td>
                  <td data-label="Median CGPA" className="num tnum">
                    {formatDecimal(row.medianCgpa)}
                  </td>
                  <td data-label="Std Dev" className="num tnum">
                    {formatDecimal(row.stdDev)}
                  </td>
                  <td data-label="Count" className="num tnum">
                    {row.count}
                  </td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        )}
        <Disclosure
          label={isAverage ? "Show mean CGPA chart" : "Show median CGPA chart"}
          openLabel={
            isAverage ? "Hide mean CGPA chart" : "Hide median CGPA chart"
          }
        >
          <div className="chart-card chart-card-plain">
            {visibleCohorts.length === 0 ? (
              <TableEmptyMessage />
            ) : (
              <CohortBarChart rows={visibleCohorts} measure={measure} />
            )}
          </div>
        </Disclosure>
      </section>

      <section className="section" aria-labelledby="honors-minors">
        <div className="section-head">
          <div>
            <h2 className="section-title" id="honors-minors">
              Honors &amp; Minors
            </h2>
            <p className="section-desc">
              Track enrollment and {measureLowerWord} track CGPA are shown for
              active students.
            </p>
          </div>
        </div>

        <StatStrip
          label="Honors and Minors statistics"
          items={[
            { label: "Honors Enrolled", value: data.honorsCount },
            {
              label: isAverage ? "Honors Avg CGPA" : "Honors Median CGPA",
              value:
                data.honorsCount > 0
                  ? formatDecimal(
                      isAverage ? data.honorsAvgCgpa : data.honorsMedianCgpa,
                    )
                  : "0.00",
            },
            { label: "Minors Enrolled", value: data.minorsCount },
            {
              label: isAverage ? "Minors Avg CGPA" : "Minors Median CGPA",
              value:
                data.minorsCount > 0
                  ? formatDecimal(
                      isAverage ? data.minorsAvgCgpa : data.minorsMedianCgpa,
                    )
                  : "0.00",
            },
          ]}
        />

        <div className="grid-2 section-split">
          <ChartCard
            title="Honors vs Regular"
            description={
              isAverage
                ? "Average regular CGPA is compared between Honors students and students not enrolled in Honors."
                : "Median regular CGPA is compared between Honors students and students not enrolled in Honors."
            }
          >
            {data.honorsCount > 0 && data.honorsVsRegular.length > 0 ? (
              <HonorsCompareChart data={data} measure={measure} />
            ) : (
              <div className="empty-state">
                <h3>No Honors enrollment recorded</h3>
                <p>
                  This comparison appears once at least one active student has
                  an Honors CGPA above zero.
                </p>
              </div>
            )}
          </ChartCard>

          <ChartCard
            title="CGPA Correlation"
            description="Each point marks a student's regular CGPA against their Honors or Minors CGPA."
          >
            {hasTrackChart ? (
              <CorrelationChart data={data} />
            ) : (
              <div className="empty-state">
                <h3>No track CGPA data recorded</h3>
                <p>
                  Scatter points appear once active students have an Honors or
                  Minors CGPA above zero.
                </p>
              </div>
            )}
          </ChartCard>
        </div>
      </section>
    </>
  );
}

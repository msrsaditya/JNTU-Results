"use client";

import { useId, useMemo } from "react";
import Disclosure from "@/components/Disclosure";
import { useMeasure } from "@/components/MeasureProvider";
import {
  TableEmptyMessage,
  TableToolbar,
  useTableLimit,
} from "@/components/TableControls";
import {
  EasySubjectsChart,
  HardSubjectsChart,
} from "@/components/charts/SubjectCharts";
import { DataTable, InfoTip } from "@/components/ui";
import { sortEasySubjects, sortHardSubjects } from "@/lib/analytics";
import { formatDecimal } from "@/lib/format";
import { measureLower, selectMeasureValue } from "@/lib/measure";
import type { SubjectsData } from "@/lib/queries";

function measureColumnLabel(measure: "average" | "median"): string {
  return measure === "average" ? "Avg CGPA" : "Median CGPA";
}

export default function SubjectsView({ data }: { data: SubjectsData }) {
  const { measure } = useMeasure();
  const hard = useMemo(() => sortHardSubjects(data.hard), [data.hard]);
  const easy = useMemo(
    () => sortEasySubjects(data.easy, measure),
    [data.easy, measure],
  );
  const hardLimit = useTableLimit("subjects-hardest", hard.length);
  const easyLimit = useTableLimit("subjects-easiest", easy.length);
  const hardCaptionId = useId();
  const easyCaptionId = useId();
  const hardRows = hard.slice(0, hardLimit.limit);
  const easyRows = easy.slice(0, easyLimit.limit);
  const cgpaLabel = measureColumnLabel(measure);

  return (
    <>
      <section className="section" aria-labelledby="hardest-subjects">
        <div className="section-head">
          <div>
            <div className="section-heading">
              <h2 className="section-title" id="hardest-subjects">
                Hardest Subjects
              </h2>
              <InfoTip label="About failure scores">
                Failure Score = Σ k(k+1)/2 ÷ T. T is the number of students with
                a recorded attempt and k is that student&apos;s failed attempts
                (F, AB, ABSENT, or zero grade points) before the first pass.
                Never-cleared students count all failures; attempts after a pass
                and CMP marks are excluded. Failed Students counts students with
                at least one failed attempt before clearing.
              </InfoTip>
            </div>
            <p className="section-desc">
              Subjects are ordered by Failure Score, where repeated failures
              before a first pass carry more weight than a single failure.
            </p>
          </div>
          <TableToolbar
            tableName="Hardest subjects"
            caption={hardLimit.caption}
            captionId={hardCaptionId}
            disabled={hardLimit.disabled}
            draft={hardLimit.draft}
            onDraftChange={hardLimit.setDraft}
            onCommit={hardLimit.commit}
            onShowAll={hardLimit.showAll}
          />
        </div>

        {hardRows.length === 0 ? (
          <TableEmptyMessage />
        ) : (
          <DataTable label="Hardest subjects table">
            <thead>
              <tr>
                <th scope="col" className="idx">
                  S.No.
                </th>
                <th scope="col">Subject</th>
                <th scope="col">Type</th>
                <th scope="col" className="num">
                  Students
                </th>
                <th scope="col" className="num">
                  Failed Students
                </th>
                <th scope="col" className="num">
                  Failure Score
                </th>
                <th scope="col" className="num">
                  {cgpaLabel}
                </th>
              </tr>
            </thead>
            <tbody>
              {hardRows.map((row, index) => (
                <tr key={`${row.subject}-${row.type}`}>
                  <td className="idx">{index + 1}</td>
                  <td
                    data-label="Subject"
                    className="strong wrap-cell"
                    data-primary="true"
                  >
                    {row.subject}
                  </td>
                  <td data-label="Type">
                    <span className="badge badge-neutral">{row.type}</span>
                  </td>
                  <td data-label="Students" className="num tnum">
                    {row.students}
                  </td>
                  <td data-label="Failed Students" className="num tnum">
                    {row.failedStudents} ({formatDecimal(row.failedShare)}%)
                  </td>
                  <td
                    data-label="Failure Score"
                    className="num strong tnum"
                    style={{
                      color:
                        row.failureScore > 0 ? "var(--danger)" : "var(--ink-2)",
                    }}
                  >
                    {formatDecimal(row.failureScore)}
                  </td>
                  <td data-label={cgpaLabel} className="num strong tnum">
                    {formatDecimal(
                      selectMeasureValue(
                        row.avgCgpa,
                        row.medianCgpa,
                        measure,
                      ) ?? 0,
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        )}

        <Disclosure
          label="Show failure detail (F, R, M, U)"
          openLabel="Hide failure detail (F, R, M, U)"
        >
          <div className="attempt-detail">
            <dl className="attempt-key">
              <div>
                <dt>F</dt>
                <dd>Failed attempts before the first pass.</dd>
              </div>
              <div>
                <dt>R</dt>
                <dd>Students with two or more failed attempts.</dd>
              </div>
              <div>
                <dt>M</dt>
                <dd>Most failed attempts by one student.</dd>
              </div>
              <div>
                <dt>U</dt>
                <dd>Students who never cleared the subject.</dd>
              </div>
            </dl>
            {hardRows.length === 0 ? (
              <TableEmptyMessage />
            ) : (
              <ul
                className="attempt-list"
                aria-label="Failure detail for displayed hardest subjects"
              >
                {hardRows.map((row) => (
                  <li
                    className="attempt-item"
                    key={`${row.subject}-${row.type}`}
                  >
                    <div className="attempt-subject">
                      {row.subject}{" "}
                      <span className="badge badge-neutral">{row.type}</span>
                    </div>
                    <div className="attempt-metrics">
                      <span>
                        F <b>{row.failedAttempts}</b>
                      </span>
                      <span>
                        R <b>{row.repeatFailedStudents}</b>
                      </span>
                      <span>
                        M <b>{row.maxFailedAttempts}</b>
                      </span>
                      <span>
                        U <b>{row.neverCleared}</b>
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Disclosure>

        <Disclosure
          label="Show failure score chart"
          openLabel="Hide failure score chart"
        >
          <div className="chart-card chart-card-plain">
            {hardRows.length === 0 ? (
              <TableEmptyMessage />
            ) : (
              <HardSubjectsChart data={hardRows} measure={measure} />
            )}
          </div>
        </Disclosure>
      </section>

      <section className="section" aria-labelledby="easiest-subjects">
        <div className="section-head">
          <div>
            <h2 className="section-title" id="easiest-subjects">
              Easiest Subjects
            </h2>
            <p className="section-desc">
              Subjects are ordered by{" "}
              {measure === "average" ? "mean" : "median"} grade points across
              each student&apos;s best recorded attempt.
            </p>
          </div>
          <TableToolbar
            tableName="Easiest subjects"
            caption={easyLimit.caption}
            captionId={easyCaptionId}
            disabled={easyLimit.disabled}
            draft={easyLimit.draft}
            onDraftChange={easyLimit.setDraft}
            onCommit={easyLimit.commit}
            onShowAll={easyLimit.showAll}
          />
        </div>

        {easyRows.length === 0 ? (
          <TableEmptyMessage />
        ) : (
          <DataTable label="Easiest subjects table">
            <thead>
              <tr>
                <th scope="col" className="idx">
                  S.No.
                </th>
                <th scope="col">Subject</th>
                <th scope="col">Type</th>
                <th scope="col" className="num">
                  {cgpaLabel}
                </th>
                <th scope="col" className="num">
                  Students
                </th>
              </tr>
            </thead>
            <tbody>
              {easyRows.map((row, index) => (
                <tr key={`${row.subject}-${row.type}`}>
                  <td className="idx">{index + 1}</td>
                  <td
                    data-label="Subject"
                    className="strong wrap-cell"
                    data-primary="true"
                  >
                    {row.subject}
                  </td>
                  <td data-label="Type">
                    <span className="badge badge-neutral">{row.type}</span>
                  </td>
                  <td data-label={cgpaLabel} className="num strong tnum">
                    {formatDecimal(
                      selectMeasureValue(
                        row.avgCgpa,
                        row.medianCgpa,
                        measure,
                      ) ?? 0,
                    )}
                  </td>
                  <td data-label="Students" className="num tnum">
                    {row.students}
                  </td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        )}

        <Disclosure
          label={`Show ${measureLower(measure)} CGPA chart`}
          openLabel={`Hide ${measureLower(measure)} CGPA chart`}
        >
          <div className="chart-card chart-card-plain">
            {easyRows.length === 0 ? (
              <TableEmptyMessage />
            ) : (
              <EasySubjectsChart data={easyRows} measure={measure} />
            )}
          </div>
        </Disclosure>
      </section>
    </>
  );
}

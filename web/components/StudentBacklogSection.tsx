"use client";

import { useId } from "react";
import { CheckCircle2 } from "lucide-react";
import Disclosure from "@/components/Disclosure";
import {
  TableEmptyMessage,
  TableToolbar,
  useTableLimit,
} from "@/components/TableControls";
import { DataTable, InfoTip } from "@/components/ui";
import { displayValue } from "@/lib/format";
import type { BacklogRow } from "@/lib/types";

export default function StudentBacklogSection({
  rows,
  hallTicket,
  totalFailedAttempts,
  activeBacklogs,
}: {
  rows: BacklogRow[];
  hallTicket: string;
  totalFailedAttempts: number;
  activeBacklogs: number;
}) {
  const limit = useTableLimit(`student-${hallTicket}-backlogs`, rows.length);
  const captionId = useId();
  const visibleRows = rows.slice(0, limit.limit);

  return (
    <section className="section" aria-labelledby="backlog-history">
      <div className="section-head">
        <div>
          <div className="section-heading">
            <h2 className="section-title" id="backlog-history">
              Backlog History
            </h2>
            <InfoTip label="About backlog calculations">
              Failed attempts are grades F, AB, ABSENT, or zero grade points
              across every recorded exam. A subject is active when no attempt
              has cleared it.
            </InfoTip>
          </div>
        </div>
        <TableToolbar
          tableName="Backlog History"
          caption={limit.caption}
          captionId={captionId}
          disabled={limit.disabled}
          draft={limit.draft}
          onDraftChange={limit.setDraft}
          onCommit={limit.commit}
          onShowAll={limit.showAll}
        />
      </div>

      {rows.length === 0 ? (
        <>
          <div className="notice notice-success">
            <CheckCircle2 size={18} strokeWidth={2} aria-hidden="true" />
            <div>
              <div className="notice-title">No Backlogs</div>
              <p>
                No failed attempts are recorded for this student in exam
                history.
              </p>
            </div>
          </div>
          <TableEmptyMessage />
        </>
      ) : (
        <>
          <div
            className={`backlog-summary ${activeBacklogs > 0 ? "has-active" : ""}`}
          >
            <span>
              Total Failed Attempts: <strong>{totalFailedAttempts}</strong>
            </span>
            <span>
              Active Backlogs: <strong>{activeBacklogs}</strong>
            </span>
          </div>
          <Disclosure
            label={`Show failed attempts (${rows.length})`}
            openLabel="Hide failed attempts"
          >
            {visibleRows.length === 0 ? (
              <TableEmptyMessage />
            ) : (
              <DataTable label="Backlog history table">
                <thead>
                  <tr>
                    <th scope="col" className="idx">
                      S.No.
                    </th>
                    <th scope="col">Semester</th>
                    <th scope="col">Type</th>
                    <th scope="col">Subject</th>
                    <th scope="col" className="center">
                      Grade
                    </th>
                    <th scope="col">Category</th>
                    <th scope="col">Code</th>
                    <th scope="col">State</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleRows.map((row, index) => (
                    <tr
                      key={row.id}
                      className={row.active ? "row-active" : undefined}
                    >
                      <td className="idx">{index + 1}</td>
                      <td
                        data-label="Semester"
                        className="strong nowrap"
                        data-primary="true"
                      >
                        {displayValue(row.semester)}
                      </td>
                      <td data-label="Type" className="nowrap">
                        {displayValue(row.examType)}
                      </td>
                      <td data-label="Subject" className="strong wrap-cell">
                        {displayValue(row.subjectName)}
                      </td>
                      <td
                        data-label="Grade"
                        className="center strong"
                        style={{ color: "var(--danger)" }}
                      >
                        {displayValue(row.grade)}
                      </td>
                      <td data-label="Category">
                        {displayValue(row.subjectType)}
                      </td>
                      <td data-label="Code" className="mono nowrap">
                        {displayValue(row.subjectCode)}
                      </td>
                      <td data-label="State">
                        <span
                          className={`badge ${row.active ? "badge-danger" : "badge-pass"}`}
                        >
                          {row.active ? "ACTIVE" : "CLEARED"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </DataTable>
            )}
          </Disclosure>
        </>
      )}
    </section>
  );
}

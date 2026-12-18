import type { Metadata } from "next";
import DataUnavailable from "@/components/DataUnavailable";
import SubjectsView from "@/components/SubjectsView";
import { EmptyState, InfoTip, PageHeader } from "@/components/ui";
import { getSubjectsData } from "@/lib/queries";
import { safeLoad } from "@/lib/safe";

export const metadata: Metadata = { title: "Subjects" };
export const dynamic = "force-dynamic";

export default function SubjectsPage() {
  const result = safeLoad(getSubjectsData);
  if (!result.ok) return <DataUnavailable />;
  const { hard, easy, validCount } = result.data;
  const hasData = hard.length > 0 && easy.length > 0;

  return (
    <div className="page">
      <PageHeader
        title="Subjects"
        info={
          <InfoTip label="About subject scope">
            {validCount} subjects qualify. Only pure theory subjects with at
            least five active students are included. Laboratory, project,
            internship, seminar, workshop, mini, term paper, and comprehensive
            subjects are excluded. Each student&apos;s best recorded attempt is
            used for CGPA, and CMP marks are ignored.
          </InfoTip>
        }
      />

      {hasData ? (
        <SubjectsView data={result.data} />
      ) : (
        <section className="section">
          <EmptyState title="Not enough student data for subject statistics">
            Subjects qualify once at least five active students have a recorded
            best attempt.
          </EmptyState>
        </section>
      )}
    </div>
  );
}

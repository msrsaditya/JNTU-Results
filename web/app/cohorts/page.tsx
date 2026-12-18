import type { Metadata } from "next";
import DataUnavailable from "@/components/DataUnavailable";
import CohortsView from "@/components/CohortsView";
import { InfoTip, PageHeader } from "@/components/ui";
import { getCohortsData } from "@/lib/queries";
import { safeLoad } from "@/lib/safe";

export const metadata: Metadata = { title: "Cohorts" };
export const dynamic = "force-dynamic";

export default function CohortsPage() {
  const result = safeLoad(getCohortsData);
  if (!result.ok) return <DataUnavailable />;

  return (
    <div className="page">
      <PageHeader
        title="Cohorts"
        info={
          <InfoTip label="About cohort figures">
            Active students only. Entry cohort statistics use regular CGPA.
          </InfoTip>
        }
      />
      <CohortsView data={result.data} />
    </div>
  );
}

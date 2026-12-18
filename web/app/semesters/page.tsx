import type { Metadata } from "next";
import DataUnavailable from "@/components/DataUnavailable";
import SemestersView from "@/components/charts/SemestersView";
import { PageHeader } from "@/components/ui";
import { getSemestersData } from "@/lib/queries";
import { safeLoad } from "@/lib/safe";

export const metadata: Metadata = { title: "Semesters" };
export const dynamic = "force-dynamic";

export default function SemestersPage() {
  const result = safeLoad(getSemestersData);
  if (!result.ok) return <DataUnavailable />;
  const data = result.data;

  return (
    <div className="page">
      <PageHeader title="Semesters" />
      <SemestersView data={data} />
    </div>
  );
}

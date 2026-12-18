import type { Metadata } from "next";
import DataUnavailable from "@/components/DataUnavailable";
import ToppersView from "@/components/charts/ToppersView";
import { PageHeader } from "@/components/ui";
import { getToppersData } from "@/lib/queries";
import { safeLoad } from "@/lib/safe";

export const metadata: Metadata = { title: "Toppers" };
export const dynamic = "force-dynamic";

export default function ToppersPage() {
  const result = safeLoad(getToppersData);
  if (!result.ok) return <DataUnavailable />;
  const data = result.data;

  return (
    <div className="page">
      <PageHeader title="Toppers" />
      <ToppersView data={data} />
    </div>
  );
}

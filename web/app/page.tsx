import type { Metadata } from "next";
import DataUnavailable from "@/components/DataUnavailable";
import OverviewView from "@/components/OverviewView";
import { getOverviewData } from "@/lib/queries";
import { safeLoad } from "@/lib/safe";

export const metadata: Metadata = {
  title: { absolute: "Overview · JNTU Dashboard" },
};
export const dynamic = "force-dynamic";

export default function OverviewPage() {
  const result = safeLoad(getOverviewData);
  if (!result.ok) return <DataUnavailable />;
  return <OverviewView data={result.data} />;
}

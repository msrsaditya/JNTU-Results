import type { Metadata } from "next";
import { redirect } from "next/navigation";
import DataUnavailable from "@/components/DataUnavailable";
import { EmptyState, PageHeader } from "@/components/ui";
import { getActiveStudentsLite } from "@/lib/queries";
import { safeLoad } from "@/lib/safe";

export const metadata: Metadata = { title: "Student Record" };
export const dynamic = "force-dynamic";

export default function StudentsIndexPage() {
  const result = safeLoad(getActiveStudentsLite);
  if (!result.ok) return <DataUnavailable />;
  const students = result.data;
  if (students.length === 0) {
    return (
      <div className="page">
        <PageHeader title="Student Record" />
        <section className="section">
          <EmptyState title="No active student records">
            Student records will appear here when they are available.
          </EmptyState>
        </section>
      </div>
    );
  }
  redirect(`/students/${encodeURIComponent(students[0].hallTicket)}`);
}

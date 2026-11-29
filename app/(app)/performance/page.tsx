import type { Metadata } from "next";
import { Suspense } from "react";
import { PerformanceSkeleton } from "@/components/dashboard/performance-skeleton";
import { PerformanceSection } from "@/components/dashboard/performance-section";
import { SectionHeading } from "@/components/ui/section";

export const metadata: Metadata = { title: "Performance", description: "Track your practice and mock examination accuracy, subject performance and progress." };

export default async function Page(props: PageProps<"/performance">) {
  const { exam } = await props.searchParams;
  return <div className="page-wide flex flex-col gap-6">
    <SectionHeading title="Your performance" description="Statistics and learning insights from your completed practice and mock examination attempts." />
    <Suspense fallback={<PerformanceSkeleton />}>
      <PerformanceSection exam={Array.isArray(exam) ? exam[0] : exam} />
    </Suspense>
  </div>;
}

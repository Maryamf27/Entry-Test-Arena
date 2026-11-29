import type { Metadata } from "next";
import { Suspense } from "react";
import { ExamTracksSection, ExamTracksSkeleton } from "@/components/exams/exam-tracks-section";

export const metadata: Metadata = {
  title: "Examinations",
  description: "Choose MDCAT, UET ECAT Pre-Engineering, or NTS NAT-IE to access practice and mock tests.",
};

export default function ExamsPage() {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8">
      <header>
        <p className="text-caption">MDCAT Arena</p>
        <h1 className="mt-2 text-display">Examination tracks</h1>
        <p className="mt-2 max-w-2xl text-muted">
          Choose your examination to see its subjects, practice sessions and timed mock tests. Availability reflects the
          live question bank and published mocks.
        </p>
      </header>
      <Suspense fallback={<ExamTracksSkeleton />}>
        <ExamTracksSection />
      </Suspense>
    </div>
  );
}

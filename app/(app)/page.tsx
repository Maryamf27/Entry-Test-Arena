import { Suspense } from "react";
import { PerformanceSection } from "@/components/dashboard/performance-section";
import { PracticeEntry } from "@/components/dashboard/practice-entry";
import { WelcomeSection } from "@/components/dashboard/welcome-section";
import { SubjectsSection, SubjectsSkeleton } from "@/components/subjects/subjects-section";
import { ExamTracksSection, ExamTracksSkeleton } from "@/components/exams/exam-tracks-section";
import { SectionHeading } from "@/components/ui/section";
import { PerformanceSkeleton } from "@/components/dashboard/performance-skeleton";

export default function Home() {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-10">
      <WelcomeSection />

      <section id="performance" className="scroll-mt-24">
        <SectionHeading
          title="Your performance"
          description="Your analytics and progress from completed practice attempts."
        />
        <Suspense fallback={<PerformanceSkeleton />}>
          <PerformanceSection />
        </Suspense>
      </section>

      <section id="exams" className="scroll-mt-24">
        <SectionHeading
          title="Your examination"
          description="Open MDCAT, UET ECAT Pre-Engineering or NTS NAT-IE to see its subjects and mock examinations."
        />
        <Suspense fallback={<ExamTracksSkeleton />}>
          <ExamTracksSection />
        </Suspense>
      </section>

      <section id="subjects" className="scroll-mt-24">
        <SectionHeading
          title="Exams and subjects"
          description="Choose MDCAT, UET ECAT Pre-Engineering, or NTS NAT-IE, then practice one of its subjects."
        />
        <Suspense fallback={<SubjectsSkeleton />}>
          <SubjectsSection />
        </Suspense>
      </section>

      <section>
        <SectionHeading title="Continue practicing" />
        <PracticeEntry />
      </section>
    </div>
  );
}

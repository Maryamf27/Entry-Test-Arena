import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import Link from "next/link";
import { ArrowRight, BookOpenCheck, Clock3, FileCheck2 } from "lucide-react";
import { EXAM_TRACKS, getExamTrack } from "@/lib/exam-tracks";
import { SUBJECT_META } from "@/lib/subjects";
import { SubjectsSection, SubjectsSkeleton } from "@/components/subjects/subjects-section";
import { Badge } from "@/components/ui/badge";
import { ExamMockSection } from "@/components/mock-tests/exam-mock-section";

type Params = { exam: string };

export function generateStaticParams() {
  return EXAM_TRACKS.map((track) => ({ exam: track.key }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { exam } = await params;
  const track = getExamTrack(exam);
  if (!track) return { title: "Examination" };
  return { title: track.label, description: track.description };
}

export default async function ExamDashboardPage({ params }: { params: Promise<Params> }) {
  const { exam } = await params;
  const track = getExamTrack(exam);
  if (!track) notFound();

  const subjects = SUBJECT_META.filter(
    (s) => s.examKey === track.key && (track.categoryKey === null || s.categoryKey === track.categoryKey)
  );

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-10">
      {/* Hero header */}
      <header className="rounded-[14px] bg-primary p-6 text-white md:p-10">
        <p className="text-caption text-mint">{track.label}</p>
        <h1 className="mt-2 max-w-2xl font-heading text-3xl font-extrabold leading-tight text-white md:text-4xl">
          {track.label}
        </h1>
        <p className="mt-4 max-w-2xl text-base text-white/85">{track.description}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          {track.practiceAvailable ? (
            <Link href="/practice" className="btn btn-accent btn-lg">
              Practice subjects
              <ArrowRight size={18} aria-hidden />
            </Link>
          ) : null}
          {track.mockAvailable ? (
            <a href="#mock-tests" className="btn btn-lg border-white/60 text-white hover:bg-white/10">
              <FileCheck2 size={18} aria-hidden />
              Mock tests
            </a>
          ) : null}
        </div>
      </header>

      {/* Subjects for this exam */}
      <section>
        <div className="mb-4">
          <h2 className="text-title">Subjects</h2>
          <p className="text-small text-muted">
            {subjects.length} subjects available for {track.label}.
          </p>
        </div>
        <Suspense fallback={<SubjectsSkeleton />}>
          <SubjectsSection filterExamKey={track.key} />
        </Suspense>
      </section>

      {/* Mock tests section */}
      <section id="mock-tests" className="scroll-mt-24">
        <div className="mb-4">
          <h2 className="text-title">Mock examinations</h2>
          <p className="text-small text-muted">
            {track.mockAvailable
              ? `Timed assessments following the official ${track.label} blueprint.`
              : track.comingSoonNote ?? "Mock examinations are not yet available for this track."}
          </p>
        </div>
        {track.mockAvailable ? (
          <Suspense
            fallback={
              <div className="card p-6 text-muted" role="status">
                Loading available examinations…
              </div>
            }
          >
            <ExamMockSection examKey={track.key} />
          </Suspense>
        ) : (
          <div className="state-box">
            <div className="state-icon">
              <BookOpenCheck size={24} aria-hidden />
            </div>
            <h3 className="text-heading">
              {track.practiceAvailable ? "Mock tests coming soon" : "Question bank in progress"}
            </h3>
            <p className="max-w-xl text-small text-muted">
              {track.comingSoonNote ??
                `The ${track.label} question bank is being developed. Mock examinations will be available once the content is ready.`}
            </p>
          </div>
        )}
      </section>
    </div>
  );
}

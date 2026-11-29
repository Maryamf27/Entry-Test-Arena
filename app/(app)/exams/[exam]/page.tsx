import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowRight, FileCheck2, Hourglass } from "lucide-react";
import { EXAM_TRACKS, getExamTrack, getTrackSubjects, type ExamTrack } from "@/lib/exam-tracks";
import { getSubjects } from "@/lib/subjects-data";
import { SubjectCard } from "@/components/subjects/subject-card";
import { SubjectsSkeleton } from "@/components/subjects/subjects-section";
import { ExamMockSection } from "@/components/mock-tests/exam-mock-section";

type Params = { exam: string };

export function generateStaticParams() {
  return EXAM_TRACKS.map((track) => ({ exam: track.key }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { exam } = await params;
  const track = getExamTrack(exam);
  if (!track) return { title: "Examination" };
  return { title: track.categoryLabel ? `${track.label} ${track.categoryLabel}` : track.label, description: track.description };
}

export default async function ExamDashboardPage({ params }: { params: Promise<Params> }) {
  const { exam } = await params;
  const track = getExamTrack(exam);
  if (!track) notFound();

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-10">
      <Suspense fallback={<ExamBodySkeleton track={track} />}>
        <ExamBody track={track} />
      </Suspense>
    </div>
  );
}

function ExamBodySkeleton({ track }: { track: ExamTrack }) {
  return (
    <>
      <header className="rounded-[14px] bg-primary p-6 text-white md:p-10" aria-busy="true">
        <p className="text-caption text-mint">{track.categoryLabel ?? "Examination track"}</p>
        <h1 className="mt-2 font-heading text-3xl font-extrabold leading-tight text-white md:text-4xl">{track.label}</h1>
      </header>
      <SubjectsSkeleton />
    </>
  );
}

/** Server component: all counts are read live from Supabase via getSubjects(). */
async function ExamBody({ track }: { track: ExamTrack }) {
  const result = await getSubjects();
  const keys = new Set<string>(getTrackSubjects(track).map((s) => s.key));
  const subjects = result.subjects.filter((s) => keys.has(s.meta.key));
  const known = subjects.map((s) => s.questionCount).filter((n): n is number => n !== null);
  const countsComplete = known.length === subjects.length;
  const activeQuestions = known.reduce((sum, n) => sum + n, 0);
  const awaiting = countsComplete && activeQuestions === 0;

  return (
    <>
      <header className="rounded-[14px] bg-primary p-6 text-white md:p-10">
        <p className="text-caption text-mint">{track.categoryLabel ?? "Examination track"}</p>
        <h1 className="mt-2 max-w-2xl font-heading text-3xl font-extrabold leading-tight text-white md:text-4xl">
          {track.label}{track.categoryLabel ? ` ${track.categoryLabel}` : ""}
        </h1>
        <p className="mt-4 max-w-2xl text-base text-white/85">{track.description}</p>
        {!awaiting ? (
          <div className="mt-6 flex flex-wrap gap-3">
            <a href="#subjects" className="btn btn-accent btn-lg">Practice subjects<ArrowRight size={18} aria-hidden /></a>
            <a href="#mock-tests" className="btn btn-lg border-white/60 text-white hover:bg-white/10"><FileCheck2 size={18} aria-hidden />Mock examinations</a>
          </div>
        ) : null}
      </header>

      <section aria-labelledby="overview-heading">
        <h2 id="overview-heading" className="sr-only">Overview</h2>
        <dl className="card grid grid-cols-2 divide-x divide-line sm:grid-cols-3">
          <div className="p-5"><dt className="text-xs text-muted">Category</dt><dd className="mt-1 font-heading text-lg font-bold text-ink">{track.categoryLabel ?? "General"}</dd></div>
          <div className="p-5"><dt className="text-xs text-muted">Subjects</dt><dd className="mt-1 font-heading text-lg font-bold text-ink">{subjects.length}</dd></div>
          <div className="col-span-2 border-t border-line p-5 sm:col-span-1 sm:border-t-0"><dt className="text-xs text-muted">Active questions</dt><dd className="mt-1 font-heading text-lg font-bold text-ink">{countsComplete ? activeQuestions : "Unavailable"}</dd></div>
        </dl>
        {result.availabilityMessage ? <p role="status" className="mt-3 text-small text-muted">{result.availabilityMessage}</p> : null}
      </section>

      <section id="subjects" className="scroll-mt-24" aria-labelledby="subjects-heading">
        <div className="mb-4">
          <h2 id="subjects-heading" className="text-title">Subjects</h2>
          <p className="text-small text-muted">Practice by subject. Counts show active questions currently in the question bank.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {subjects.map((subject) => <SubjectCard key={subject.meta.key} subject={subject} />)}
        </div>
      </section>

      <section id="mock-tests" className="scroll-mt-24" aria-labelledby="mocks-heading">
        <div className="mb-4">
          <h2 id="mocks-heading" className="text-title">Mock examinations</h2>
          <p className="text-small text-muted">Timed assessments published for {track.shortLabel}. Duration, structure and marking come from the stored configuration.</p>
        </div>
        {awaiting ? (
          <div className="state-box">
            <div className="state-icon"><Hourglass size={24} aria-hidden /></div>
            <h3 className="text-heading">Awaiting question-bank content</h3>
            <p className="max-w-xl text-small text-muted">
              No active {track.shortLabel} questions have been published yet, so there are no mock examinations to take. This page
              will list them once the question bank is populated and a mock is published.
            </p>
          </div>
        ) : (
          <ExamMockSection examKey={track.key} />
        )}
      </section>
    </>
  );
}

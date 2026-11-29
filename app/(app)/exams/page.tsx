import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpenCheck, FileCheck2, GraduationCap, PencilLine } from "lucide-react";
import { EXAM_TRACKS } from "@/lib/exam-tracks";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = {
  title: "Examinations",
  description: "Choose MDCAT, UET ECAT Pre-Engineering, or NTS NAT-IE to access practice and mock tests.",
};

const EXAM_ICONS: Record<string, typeof GraduationCap> = {
  mdcat: GraduationCap,
  ecat: FileCheck2,
  nts_nat: BookOpenCheck,
};

export default function ExamsPage() {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8">
      <header>
        <p className="text-caption">MDCAT Arena</p>
        <h1 className="mt-2 text-display">Examination tracks</h1>
        <p className="mt-2 max-w-2xl text-muted">
          Choose your examination to access its practice sessions, subjects, and timed mock tests.
        </p>
      </header>

      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {EXAM_TRACKS.map((track) => {
          const Icon = EXAM_ICONS[track.key] ?? GraduationCap;
          return (
            <article key={track.key} className="card card-interactive flex flex-col gap-5 p-6">
              <div className="flex items-start justify-between gap-3">
                <span className="grid h-12 w-12 place-items-center rounded-xl bg-mint text-primary">
                  <Icon size={24} aria-hidden />
                </span>
                <div className="flex flex-wrap justify-end gap-2">
                  {track.mockAvailable ? (
                    <Badge tone="success">Mock available</Badge>
                  ) : track.practiceAvailable ? (
                    <Badge tone="default">Practice only</Badge>
                  ) : (
                    <Badge tone="warning">Coming soon</Badge>
                  )}
                </div>
              </div>

              <div className="flex-1">
                <h2 className="text-heading">{track.label}</h2>
                {track.categoryLabel ? (
                  <p className="mt-0.5 text-small font-semibold text-primary">{track.categoryLabel}</p>
                ) : null}
                <p className="mt-2 text-small text-muted">{track.description}</p>
              </div>

              {track.comingSoonNote && !track.mockAvailable && !track.practiceAvailable ? (
                <p className="rounded-[10px] border border-line bg-canvas px-3 py-2 text-xs text-muted">
                  {track.comingSoonNote}
                </p>
              ) : null}

              <div className="flex flex-wrap gap-2">
                {track.practiceAvailable ? (
                  <Link
                    href={`/exams/${track.key}`}
                    className="btn btn-primary flex-1"
                    aria-label={`Open ${track.label}`}
                  >
                    Open
                    <ArrowRight size={16} aria-hidden />
                  </Link>
                ) : (
                  <span className="btn btn-ghost flex-1 opacity-50" aria-disabled="true">
                    <PencilLine size={16} aria-hidden />
                    Coming soon
                  </span>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

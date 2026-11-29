"use client";

import Link from "next/link";
import { ArrowRight, BookOpenCheck, FileCheck2, GraduationCap, Hourglass } from "lucide-react";
import { getExamTrack } from "@/lib/exam-tracks";
import { deriveTrackAvailability } from "@/lib/exam-availability";
import type { ExamKey } from "@/lib/subjects";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/states";
import { usePublishedMocks } from "@/components/mock-tests/use-published-mocks";

/** Serializable per-track data computed on the server from live subject counts. */
export type TrackSummary = {
  key: ExamKey;
  subjects: { key: string; label: string; questionCount: number | null }[];
};

const ICONS: Record<ExamKey, typeof GraduationCap> = { mdcat: GraduationCap, ecat: FileCheck2, nts_nat: BookOpenCheck };

export function ExamTrackGrid({ tracks }: { tracks: TrackSummary[] }) {
  const { tests, loading, error } = usePublishedMocks();

  return (
    <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
      {tracks.map((summary) => {
        const track = getExamTrack(summary.key);
        if (!track) return null;
        const Icon = ICONS[track.key];
        const mockCount = error ? null : loading ? null : tests.filter((t) => t.exam_key === track.key).length;
        const availability = deriveTrackAvailability({
          subjectQuestionCounts: summary.subjects.map((s) => s.questionCount),
          publishedMockCount: mockCount,
        });
        const awaiting = availability.status === "awaiting_content";

        return (
          <article key={track.key} className={`card flex flex-col gap-5 p-6 ${awaiting ? "" : "card-interactive"}`}>
            <div className="flex items-start justify-between gap-3">
              <span className="grid h-12 w-12 place-items-center rounded-xl bg-mint text-primary"><Icon size={24} aria-hidden /></span>
              <div className="flex flex-wrap justify-end gap-2">
                {loading ? <Skeleton className="h-6 w-28" /> : (
                  <>
                    {availability.status === "ready" ? <Badge tone="success">Mock published</Badge> : null}
                    {availability.status === "practice_only" ? <Badge>Practice available</Badge> : null}
                    {awaiting ? <Badge tone="warning">Awaiting question bank</Badge> : null}
                    {availability.status === "unknown" ? <Badge tone="neutral">Availability unknown</Badge> : null}
                  </>
                )}
              </div>
            </div>

            <div>
              <h3 className="text-heading">{track.label}</h3>
              {track.categoryLabel ? <p className="mt-0.5 text-small font-semibold text-primary">{track.categoryLabel}</p> : null}
              <p className="mt-2 text-small text-muted">{track.description}</p>
            </div>

            <div>
              <p className="text-caption">Subjects</p>
              <p className="mt-1 text-small text-ink">{summary.subjects.map((s) => s.label).join(" · ")}</p>
            </div>

            {awaiting ? (
              <p className="flex items-start gap-2 rounded-control border border-line bg-canvas px-3 py-2 text-xs text-muted">
                <Hourglass size={14} className="mt-0.5 shrink-0" aria-hidden />
                No active questions have been published for {track.shortLabel} yet. Practice and mock examinations open once the question bank is populated.
              </p>
            ) : null}
            {availability.status === "unknown" && !loading ? (
              <p className="rounded-control border border-line bg-canvas px-3 py-2 text-xs text-muted">
                Current availability could not be checked. Open the track to see what is available.
              </p>
            ) : null}

            <Link href={`/exams/${track.key}`} className={`btn mt-auto w-full ${awaiting ? "btn-secondary" : "btn-primary"}`} aria-label={`${awaiting ? "View" : "Open"} ${track.label}${track.categoryLabel ? ` ${track.categoryLabel}` : ""}`}>
              {awaiting ? "View track" : "Open track"}
              <ArrowRight size={16} aria-hidden />
            </Link>
          </article>
        );
      })}
    </div>
  );
}

"use client";

import { BookOpenCheck, RotateCw } from "lucide-react";
import { getExamTrack } from "@/lib/exam-tracks";
import type { ExamKey } from "@/lib/subjects";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { MockTestCard } from "./mock-test-card";
import { usePublishedMocks } from "./use-published-mocks";

/** Published mocks for one exam track, filtered from the existing /api/mock-tests response. */
export function ExamMockSection({ examKey }: { examKey: ExamKey }) {
  const { tests, loading, error, retry } = usePublishedMocks();
  const track = getExamTrack(examKey);
  const trackTests = tests.filter(
    (test) => test.exam_key === examKey && (track?.categoryKey == null || test.category_key === track.categoryKey),
  );

  if (loading) {
    return (
      <div className="grid gap-4 md:grid-cols-2" role="status" aria-busy="true" aria-label="Loading mock examinations">
        <div className="card flex flex-col gap-4 p-6"><Skeleton className="h-5 w-1/3" /><Skeleton className="h-7 w-2/3" /><Skeleton className="h-16 w-full" /><Skeleton className="h-10 w-40" /></div>
      </div>
    );
  }
  if (error) {
    return (
      <ErrorState
        title="Mock examinations could not be loaded"
        description={error}
        action={<button type="button" className="btn btn-secondary" onClick={retry}><RotateCw size={16} aria-hidden />Try again</button>}
      />
    );
  }
  if (!trackTests.length) {
    return (
      <EmptyState
        icon={BookOpenCheck}
        title="No mock examination published"
        description={`No ${track?.shortLabel ?? "mock"} mock examination is published at the moment. Nothing is shown until an administrator publishes one.`}
      />
    );
  }
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {trackTests.map((test) => <MockTestCard key={test.id} test={test} showExam={false} />)}
    </div>
  );
}

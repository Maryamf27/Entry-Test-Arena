import { EXAM_TRACKS, getTrackSubjects } from "@/lib/exam-tracks";
import { getSubjects } from "@/lib/subjects-data";
import { Skeleton } from "@/components/ui/states";
import { ExamTrackGrid, type TrackSummary } from "./exam-track-grid";

export function ExamTracksSkeleton() {
  return (
    <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3" aria-busy="true" aria-label="Loading examinations">
      {EXAM_TRACKS.map((t) => (
        <div key={t.key} className="card flex flex-col gap-4 p-6"><Skeleton className="h-12 w-12" /><Skeleton className="h-6 w-1/2" /><Skeleton className="h-4 w-full" /><Skeleton className="h-10 w-full" /></div>
      ))}
    </div>
  );
}

/** Server component: live subject question counts from Supabase, handed to the client grid. */
export async function ExamTracksSection() {
  const result = await getSubjects();
  const tracks: TrackSummary[] = EXAM_TRACKS.map((track) => ({
    key: track.key,
    subjects: getTrackSubjects(track).map((meta) => {
      const record = result.subjects.find((s) => s.meta.key === meta.key);
      return { key: meta.key, label: meta.label, questionCount: record?.questionCount ?? null };
    }),
  }));
  return (
    <div className="flex flex-col gap-4">
      {result.availabilityMessage ? (
        <p role="status" className="rounded-control border border-line bg-white px-4 py-3 text-small text-muted">{result.availabilityMessage}</p>
      ) : null}
      <ExamTrackGrid tracks={tracks} />
    </div>
  );
}

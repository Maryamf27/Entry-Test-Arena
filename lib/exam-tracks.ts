/**
 * Static presentation metadata for each exam track.
 *
 * Availability (practice questions, published mocks) is deliberately NOT stored
 * here: it is derived at runtime from the backend. See lib/exam-availability.ts.
 * Subject-level metadata remains in SUBJECT_META (lib/subjects.ts).
 */
import { SUBJECT_META, type ExamKey, type SubjectMeta } from "@/lib/subjects";

export type ExamTrack = {
  key: ExamKey;
  label: string;
  shortLabel: string;
  categoryKey: string | null;
  categoryLabel: string | null;
  description: string;
};

export const EXAM_TRACKS: readonly ExamTrack[] = [
  {
    key: "mdcat",
    label: "MDCAT",
    shortLabel: "MDCAT",
    categoryKey: null,
    categoryLabel: null,
    description: "Medical and dental college admission test.",
  },
  {
    key: "ecat",
    label: "UET ECAT",
    shortLabel: "ECAT",
    categoryKey: "pre_engineering",
    categoryLabel: "Pre-Engineering",
    description: "UET engineering college admission test.",
  },
  {
    key: "nts_nat",
    label: "NTS NAT",
    shortLabel: "NAT-IE",
    categoryKey: "nat_ie",
    categoryLabel: "NAT-IE",
    description: "National Testing Service aptitude test for intelligence and engineering.",
  },
] as const;

export function getExamTrack(examKey: string): ExamTrack | undefined {
  return EXAM_TRACKS.find((track) => track.key === examKey);
}

/** Full display name, e.g. "UET ECAT · Pre-Engineering". */
export function getExamLabel(examKey: string): string {
  const track = getExamTrack(examKey);
  if (!track) return examKey;
  return track.categoryLabel ? `${track.label} · ${track.categoryLabel}` : track.label;
}

/** Subjects that belong to a track, in registry order. */
export function getTrackSubjects(track: ExamTrack): SubjectMeta[] {
  return SUBJECT_META.filter(
    (subject) => subject.examKey === track.key && (track.categoryKey === null || subject.categoryKey === track.categoryKey),
  );
}

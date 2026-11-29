/**
 * Exam-track metadata used by the frontend.
 * The source of truth for subject-level data remains SUBJECT_META and the backend.
 */
import type { ExamKey } from "@/lib/subjects";

export type ExamTrack = {
  key: ExamKey;
  label: string;
  shortLabel: string;
  categoryKey: string | null;
  categoryLabel: string | null;
  description: string;
  /** Set to true when mock tests have published questions and are available. */
  mockAvailable: boolean;
  /** Set to true when practice questions exist for at least one subject. */
  practiceAvailable: boolean;
  /** Additional note shown when mocks are not yet available. */
  comingSoonNote: string | null;
};

export const EXAM_TRACKS: readonly ExamTrack[] = [
  {
    key: "mdcat",
    label: "MDCAT",
    shortLabel: "MDCAT",
    categoryKey: null,
    categoryLabel: null,
    description: "Medical and dental college admission test. Biology, Chemistry, Physics, English, and Logical Reasoning.",
    mockAvailable: false,
    practiceAvailable: true,
    comingSoonNote: "MDCAT mock examinations are being prepared.",
  },
  {
    key: "ecat",
    label: "UET ECAT Pre-Engineering",
    shortLabel: "ECAT",
    categoryKey: "pre_engineering",
    categoryLabel: "Pre-Engineering",
    description: "UET engineering college admission test. Mathematics, Physics, Chemistry, and English.",
    mockAvailable: true,
    practiceAvailable: true,
    comingSoonNote: null,
  },
  {
    key: "nts_nat",
    label: "NTS NAT-IE",
    shortLabel: "NAT-IE",
    categoryKey: "nat_ie",
    categoryLabel: "NAT-IE",
    description: "National testing service intelligence and engineering. English, Analytical, Quantitative, Physics, Chemistry, and Mathematics.",
    mockAvailable: false,
    practiceAvailable: false,
    comingSoonNote: "NAT-IE question bank is being developed. Practice and mock tests will be available once questions are imported and reviewed.",
  },
] as const;

export function getExamTrack(examKey: string): ExamTrack | undefined {
  return EXAM_TRACKS.find((track) => track.key === examKey);
}

export function getExamLabel(examKey: string): string {
  return getExamTrack(examKey)?.label ?? examKey;
}

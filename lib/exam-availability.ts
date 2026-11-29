/**
 * Pure availability derivation for an exam track. Inputs come from the backend
 * (active question counts per subject, published mock tests); nothing here is
 * configured by hand, so an empty question bank can never be shown as available.
 */
export type TrackAvailabilityInput = {
  /** Active question count per subject; null when the count could not be read. */
  subjectQuestionCounts: readonly (number | null)[];
  /** Number of published mocks for the track; null when the list could not be loaded. */
  publishedMockCount: number | null;
};

export type TrackAvailability = {
  status: "ready" | "practice_only" | "awaiting_content" | "unknown";
  /** Sum of the counts that are known. Exact only when `countsComplete` is true. */
  activeQuestions: number;
  countsComplete: boolean;
  hasPractice: boolean;
  /** true / false when known, null when the mock list could not be loaded. */
  hasMock: boolean | null;
};

export function deriveTrackAvailability(input: TrackAvailabilityInput): TrackAvailability {
  const known = input.subjectQuestionCounts.filter((count): count is number => count !== null);
  const activeQuestions = known.reduce((sum, count) => sum + count, 0);
  const countsComplete = known.length === input.subjectQuestionCounts.length;
  const hasPractice = activeQuestions > 0;
  const hasMock = input.publishedMockCount === null ? null : input.publishedMockCount > 0;

  let status: TrackAvailability["status"];
  if (hasMock === true) status = "ready";
  else if (hasPractice) status = "practice_only";
  // Only claim "awaiting content" when every count is known to be zero and no mock exists.
  else if (countsComplete && hasMock === false) status = "awaiting_content";
  else status = "unknown";

  return { status, activeQuestions, countsComplete, hasPractice, hasMock };
}

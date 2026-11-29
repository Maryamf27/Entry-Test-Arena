export type TrackAvailabilityInput = {
 
  subjectQuestionCounts: readonly (number | null)[];
  
  publishedMockCount: number | null;
};

export type TrackAvailability = {
  status: "ready" | "practice_only" | "awaiting_content" | "unknown";
 
  activeQuestions: number;
  countsComplete: boolean;
  hasPractice: boolean;
  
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

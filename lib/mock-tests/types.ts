/** Shape returned by GET /api/mock-tests (list) and GET /api/mock-tests/[id] (detail). */
export type MockTestSummary = {
  id: string;
  title: string;
  description: string | null;
  duration_seconds: number;
  question_distribution: Record<string, number>;
  marks_per_correct: number;
  negative_marking: boolean;
  marks_deducted: number;
  is_provisional: boolean;
  exam_key: string;
  category_key: string | null;
  blueprint_source_name: string | null;
  blueprint_source_url: string | null;
  blueprint_verification_status: string;
  blueprint_verification_note: string | null;
};

export function totalQuestions(test: Pick<MockTestSummary, "question_distribution">): number {
  return Object.values(test.question_distribution).reduce((sum, n) => sum + Number(n), 0);
}

export function totalMarks(test: Pick<MockTestSummary, "question_distribution" | "marks_per_correct">): number {
  return totalQuestions(test) * Number(test.marks_per_correct);
}

export function durationMinutes(test: Pick<MockTestSummary, "duration_seconds">): number {
  return Math.round(test.duration_seconds / 60);
}

export function formatMarks(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/\.?0+$/, "");
}

export function markingRule(test: Pick<MockTestSummary, "marks_per_correct" | "negative_marking" | "marks_deducted">): string {
  const correct = `${formatMarks(test.marks_per_correct)} ${test.marks_per_correct === 1 ? "mark" : "marks"} per correct answer`;
  return test.negative_marking ? `${correct}, −${formatMarks(test.marks_deducted)} per incorrect` : `${correct}, no negative marking`;
}

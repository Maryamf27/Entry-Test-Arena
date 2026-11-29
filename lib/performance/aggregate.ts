/**
 * Pure, database-free aggregation for the student Performance dashboard.
 *
 * Inputs are rows that were already persisted by the practice and mock engines.
 * Nothing here re-scores an attempt:
 *   - question-level correctness comes from attempt_answers.is_correct (written at submit);
 *   - mock marks come from attempts.score / attempts.total_points (negative marking already applied);
 *   - percentages are always score / total_points of the SAME attempt, never raw marks summed across tests.
 */
import { SUBJECT_META, type ExamKey, type SubjectKey } from "@/lib/subjects";
import { getExamLabel } from "@/lib/exam-tracks";

export type AttemptKind = "practice" | "mock";

export type PerfAttempt = {
  id: string;
  kind: AttemptKind;
  status: string;
  title: string;
  /** Exam the attempt belongs to: practice -> its subject's exam, mock -> mock_test_configs.exam_key. */
  examKey: ExamKey;
  /** Practice only: subject resolved from the practice test title. */
  practiceSubjectKey?: SubjectKey | null;
  startedAt: string;
  submittedAt: string | null;
  score: number | null;
  totalPoints: number | null;
};

export type PerfAnswer = { attemptId: string; questionId: string; selectedIndex: number | null; isCorrect: boolean | null };
export type PerfQuestion = { id: string; subjectId: string | null; topicId: string | null };
export type PerfSubject = { id: string; subjectKey: string | null; examKey: string | null };
export type PerfAssociation = { questionId: string; subjectId: string };

type Counter = { attempted: number; correct: number };
const zero = (): Counter => ({ attempted: 0, correct: 0 });
const round1 = (value: number) => Math.round(value * 10) / 10;
const pct = (correct: number, attempted: number) => (attempted ? round1((correct / attempted) * 100) : 0);

/** Percentage of an attempt's own maximum. Null when the attempt has no maximum. */
export function attemptPercentage(score: number | null, totalPoints: number | null): number | null {
  const total = Number(totalPoints ?? 0);
  return total > 0 ? round1((Number(score ?? 0) / total) * 100) : null;
}

/** Only attempts the engines marked as submitted are results. in_progress / expired-without-submit never are. */
export function isCompleted(attempt: Pick<PerfAttempt, "status" | "submittedAt">): boolean {
  return attempt.status === "submitted" && Boolean(attempt.submittedAt);
}

/**
 * Which exam subject a mock answer belongs to. A question keeps its ORIGINAL subject_id even when it is
 * shared into another exam through question_subject_associations (e.g. MDCAT English reused by ECAT English),
 * so the mock's exam decides the subject. Returns null when it cannot be attributed to this exam; such answers
 * still count in the exam's overall totals but never in another exam's subjects.
 */
export function resolveMockSubjectKey(
  questionId: string,
  examKey: ExamKey,
  questions: Map<string, PerfQuestion>,
  subjectsById: Map<string, PerfSubject>,
  associationsByQuestion: Map<string, string[]>,
): string | null {
  const own = subjectsById.get(questions.get(questionId)?.subjectId ?? "");
  if (own?.examKey === examKey && own.subjectKey) return own.subjectKey;
  for (const subjectId of associationsByQuestion.get(questionId) ?? []) {
    const shared = subjectsById.get(subjectId);
    if (shared?.examKey === examKey && shared.subjectKey) return shared.subjectKey;
  }
  return null;
}

export function examsWithData(attempts: PerfAttempt[]): ExamKey[] {
  const keys = new Set(attempts.filter(isCompleted).map((attempt) => attempt.examKey));
  return (["mdcat", "ecat", "nts_nat"] as const).filter((key) => keys.has(key));
}

export type ActivityItem = {
  id: string;
  type: AttemptKind;
  title: string;
  examKey: ExamKey;
  examLabel: string;
  date: string;
  score: number;
  totalPoints: number;
  /** "questions" for practice (1 point each), "marks" for mock. Never combined with a percentage field. */
  unit: "questions" | "marks";
  percentage: number | null;
  status: "submitted";
  href: string;
};

export type MockTrendPoint = { attemptId: string; title: string; date: string; score: number; totalPoints: number; percentage: number };

export function buildPerformance(input: {
  examKey: ExamKey;
  attempts: PerfAttempt[];
  answers: PerfAnswer[];
  questions: PerfQuestion[];
  subjects: PerfSubject[];
  associations: PerfAssociation[];
}) {
  const { examKey } = input;
  const attempts = input.attempts.filter((attempt) => attempt.examKey === examKey && isCompleted(attempt));
  const attemptsById = new Map(attempts.map((attempt) => [attempt.id, attempt]));
  const questions = new Map(input.questions.map((question) => [question.id, question]));
  const subjectsById = new Map(input.subjects.map((subject) => [subject.id, subject]));
  const associationsByQuestion = new Map<string, string[]>();
  for (const link of input.associations) {
    associationsByQuestion.set(link.questionId, [...(associationsByQuestion.get(link.questionId) ?? []), link.subjectId]);
  }

  // One answer per (attempt, question): a question can never be counted twice inside the same attempt.
  const unique = new Map<string, PerfAnswer>();
  for (const answer of input.answers) {
    if (attemptsById.has(answer.attemptId)) unique.set(`${answer.attemptId}:${answer.questionId}`, answer);
  }

  const overallPractice = zero();
  const overallMock = zero();
  const bySubject = new Map<string, { practice: Counter; mock: Counter }>();
  const topics = new Map<string, { total: number; incorrect: number }>();
  let unassignedMock = 0;

  for (const answer of unique.values()) {
    const attempt = attemptsById.get(answer.attemptId)!;
    // Unanswered (null selection) is never attempted and never correct.
    if (answer.selectedIndex === null || answer.selectedIndex === undefined) continue;
    const correct = answer.isCorrect === true;
    const bucket = attempt.kind === "practice" ? overallPractice : overallMock;
    bucket.attempted += 1;
    if (correct) bucket.correct += 1;

    const subjectKey = attempt.kind === "practice"
      ? attempt.practiceSubjectKey ?? null
      : resolveMockSubjectKey(answer.questionId, examKey, questions, subjectsById, associationsByQuestion);
    if (subjectKey) {
      const entry = bySubject.get(subjectKey) ?? { practice: zero(), mock: zero() };
      const target = attempt.kind === "practice" ? entry.practice : entry.mock;
      target.attempted += 1;
      if (correct) target.correct += 1;
      bySubject.set(subjectKey, entry);
    } else if (attempt.kind === "mock") {
      unassignedMock += 1;
    }

    const topicId = questions.get(answer.questionId)?.topicId;
    if (topicId) {
      const topic = topics.get(topicId) ?? { total: 0, incorrect: 0 };
      topic.total += 1;
      if (!correct) topic.incorrect += 1;
      topics.set(topicId, topic);
    }
  }

  const practiceAttempts = attempts.filter((attempt) => attempt.kind === "practice");
  const mockAttempts = attempts.filter((attempt) => attempt.kind === "mock");
  const byRecency = (a: PerfAttempt, b: PerfAttempt) => new Date(b.submittedAt!).getTime() - new Date(a.submittedAt!).getTime();

  const attempted = overallPractice.attempted + overallMock.attempted;
  const correct = overallPractice.correct + overallMock.correct;
  const mockScored = mockAttempts.filter((attempt) => attemptPercentage(attempt.score, attempt.totalPoints) !== null).sort(byRecency);
  const mockPercents = mockScored.map((attempt) => attemptPercentage(attempt.score, attempt.totalPoints)!);
  const toPoint = (attempt: PerfAttempt) => ({ attemptId: attempt.id, title: attempt.title, date: attempt.submittedAt!, score: Number(attempt.score ?? 0), totalPoints: Number(attempt.totalPoints ?? 0), percentage: attemptPercentage(attempt.score, attempt.totalPoints)! });
  const highest = mockScored.reduce<PerfAttempt | null>((best, attempt) => !best || attemptPercentage(attempt.score, attempt.totalPoints)! > attemptPercentage(best.score, best.totalPoints)! ? attempt : best, null);

  const subjects = SUBJECT_META.filter((meta) => meta.examKey === examKey && bySubject.has(meta.key)).map((meta) => {
    const entry = bySubject.get(meta.key)!;
    const subjectAttempted = entry.practice.attempted + entry.mock.attempted;
    const subjectCorrect = entry.practice.correct + entry.mock.correct;
    return {
      key: meta.key, label: meta.label,
      attempted: subjectAttempted, correct: subjectCorrect, incorrect: subjectAttempted - subjectCorrect, accuracy: pct(subjectCorrect, subjectAttempted),
      practice: { ...entry.practice, incorrect: entry.practice.attempted - entry.practice.correct, accuracy: pct(entry.practice.correct, entry.practice.attempted) },
      mock: { ...entry.mock, incorrect: entry.mock.attempted - entry.mock.correct, accuracy: pct(entry.mock.correct, entry.mock.attempted) },
    };
  });

  const activity: ActivityItem[] = [...attempts].sort(byRecency).slice(0, 8).map((attempt) => ({
    id: attempt.id, type: attempt.kind, title: attempt.title, examKey, examLabel: getExamLabel(examKey),
    date: attempt.submittedAt!, score: Number(attempt.score ?? 0), totalPoints: Number(attempt.totalPoints ?? 0),
    unit: attempt.kind === "mock" ? "marks" : "questions", percentage: attemptPercentage(attempt.score, attempt.totalPoints), status: "submitted",
    href: attempt.kind === "mock" ? `/mock-tests/results/${attempt.id}` : `/practice/history/${attempt.id}`,
  }));

  return {
    examKey,
    examLabel: getExamLabel(examKey),
    overall: {
      attempted, correct, incorrect: attempted - correct, accuracy: pct(correct, attempted),
      completedMocks: mockAttempts.length, completedPractice: practiceAttempts.length,
      averageMockScore: mockPercents.length ? round1(mockPercents.reduce((sum, value) => sum + value, 0) / mockPercents.length) : null,
      practice: { ...overallPractice, incorrect: overallPractice.attempted - overallPractice.correct },
      mock: { ...overallMock, incorrect: overallMock.attempted - overallMock.correct },
      unassignedMockAnswers: unassignedMock,
    },
    subjects,
    mock: {
      completed: mockAttempts.length,
      averageScore: mockPercents.length ? round1(mockPercents.reduce((sum, value) => sum + value, 0) / mockPercents.length) : null,
      highest: highest ? toPoint(highest) : null,
      latest: mockScored[0] ? toPoint(mockScored[0]) : null,
      trend: mockScored.slice(0, 12).reverse().map(toPoint),
    },
    practiceProgress: [...practiceAttempts].sort(byRecency).slice(0, 12).reverse().flatMap((attempt) => {
      const percentage = attemptPercentage(attempt.score, attempt.totalPoints);
      return percentage === null ? [] : [{ date: attempt.submittedAt!, percentage, title: attempt.title }];
    }),
    recentActivity: activity,
    weakTopicStats: [...topics.entries()].filter(([, value]) => value.total > 0)
      .sort((a, b) => b[1].incorrect / b[1].total - a[1].incorrect / a[1].total).slice(0, 5)
      .map(([topicId, value]) => ({ topicId, incorrect: value.incorrect, total: value.total })),
  };
}

export type PerformanceAnalytics = ReturnType<typeof buildPerformance>;

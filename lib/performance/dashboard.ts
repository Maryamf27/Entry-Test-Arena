import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { ApiError } from "@/lib/practice/errors";
import { EXAM_TRACKS } from "@/lib/exam-tracks";
import { SUBJECT_META, type ExamKey } from "@/lib/subjects";
import {
  buildPerformance, examsWithData,
  type PerformanceAnalytics, type PerfAnswer, type PerfAssociation, type PerfAttempt, type PerfQuestion, type PerfSubject,
} from "./aggregate";

const PAGE = 1000; // PostgREST returns at most 1000 rows per request; page explicitly.
const practiceBySubjectTitle = new Map<string, (typeof SUBJECT_META)[number]>(SUBJECT_META.map((s) => [s.practiceTitle, s]));
const isExamKey = (value: unknown): value is ExamKey => EXAM_TRACKS.some((track) => track.key === value);

function fail(context: string, error: { message: string }): never {
  console.error(`[performance] ${context}: ${error.message}`);
  throw new ApiError(502, "database_error", "Performance data is temporarily unavailable");
}

type AttemptRow = { id: string; test_id: string; status: string; started_at: string; submitted_at: string | null; score: number | null; total_points: number | null };

export type PerformanceDashboard = {
  exams: { key: ExamKey; label: string }[];
  selectedExam: ExamKey | null;
  analytics: (PerformanceAnalytics & { weakTopics: { name: string; incorrect: number; total: number }[] }) | null;
};

/**
 * Practice + mock performance for one exam. Reads only what the existing engines already persisted
 * (attempts, attempt_answers, questions, question_subject_associations, mock_test_configs); no schema changes.
 * Exams are never merged, so ECAT results cannot appear in MDCAT statistics.
 */
export async function getPerformanceDashboard(userId: string, requestedExam?: string | null): Promise<PerformanceDashboard> {
  const db = createAdminClient();
  const { data: tests, error: testError } = await db.from("tests").select("id,title,test_type").in("test_type", ["practice", "mock"]);
  if (testError) fail("load tests", testError);
  const testRows = (tests ?? []) as { id: string; title: string; test_type: string }[];
  const mockIds = testRows.filter((test) => test.test_type === "mock").map((test) => test.id);
  const mockExam = new Map<string, ExamKey>();
  if (mockIds.length) {
    const { data, error } = await db.from("mock_test_configs").select("test_id,exam_key").in("test_id", mockIds);
    if (error) fail("load mock configs", error);
    for (const row of (data ?? []) as { test_id: string; exam_key: string }[]) if (isExamKey(row.exam_key)) mockExam.set(row.test_id, row.exam_key);
  }

  const testMeta = new Map<string, Pick<PerfAttempt, "kind" | "title" | "examKey" | "practiceSubjectKey">>();
  for (const test of testRows) {
    if (test.test_type === "practice") {
      const subject = practiceBySubjectTitle.get(test.title);
      if (subject) testMeta.set(test.id, { kind: "practice", title: subject.label, examKey: subject.examKey, practiceSubjectKey: subject.key });
    } else if (mockExam.has(test.id)) {
      testMeta.set(test.id, { kind: "mock", title: test.title, examKey: mockExam.get(test.id)! });
    }
  }
  const testIds = [...testMeta.keys()];
  const empty: PerformanceDashboard = { exams: [], selectedExam: null, analytics: null };
  if (!testIds.length) return empty;

  // Only submitted attempts are results; in-progress and unsubmitted attempts are excluded in the query itself.
  const attemptRows: AttemptRow[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db.from("attempts").select("id,test_id,status,started_at,submitted_at,score,total_points")
      .eq("user_id", userId).eq("status", "submitted").in("test_id", testIds).order("submitted_at", { ascending: false }).range(from, from + PAGE - 1);
    if (error) fail("load attempts", error);
    attemptRows.push(...((data ?? []) as AttemptRow[]));
    if ((data ?? []).length < PAGE) break;
  }
  const attempts: PerfAttempt[] = attemptRows.flatMap((row) => {
    const meta = testMeta.get(row.test_id);
    return meta ? [{ id: row.id, status: row.status, startedAt: row.started_at, submittedAt: row.submitted_at, score: row.score, totalPoints: row.total_points, ...meta }] : [];
  });

  const exams = examsWithData(attempts).map((key) => ({ key, label: EXAM_TRACKS.find((track) => track.key === key)!.shortLabel }));
  if (!exams.length) return empty;
  const selectedExam = (isExamKey(requestedExam) && exams.some((exam) => exam.key === requestedExam) ? requestedExam
    : exams.some((exam) => exam.key === "mdcat") ? "mdcat" : exams[0].key) as ExamKey;
  const scoped = attempts.filter((attempt) => attempt.examKey === selectedExam);

  const answers: PerfAnswer[] = [];
  for (let offset = 0; offset < scoped.length; offset += 50) {
    const ids = scoped.slice(offset, offset + 50).map((attempt) => attempt.id);
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await db.from("attempt_answers").select("attempt_id,question_id,selected_option_index,is_correct")
        .in("attempt_id", ids).order("attempt_id").order("question_id").range(from, from + PAGE - 1);
      if (error) fail("load answers", error);
      for (const row of (data ?? []) as { attempt_id: string; question_id: string; selected_option_index: number | null; is_correct: boolean | null }[]) {
        answers.push({ attemptId: row.attempt_id, questionId: row.question_id, selectedIndex: row.selected_option_index, isCorrect: row.is_correct });
      }
      if ((data ?? []).length < PAGE) break;
    }
  }

  const questionIds = [...new Set(answers.map((answer) => answer.questionId))];
  const questions: PerfQuestion[] = [];
  const associations: PerfAssociation[] = [];
  const hasMock = scoped.some((attempt) => attempt.kind === "mock");
  for (let offset = 0; offset < questionIds.length; offset += 200) {
    const batch = questionIds.slice(offset, offset + 200);
    const { data, error } = await db.from("questions").select("id,subject_id,topic_id").in("id", batch);
    if (error) fail("load questions", error);
    for (const row of (data ?? []) as { id: string; subject_id: string | null; topic_id: string | null }[]) questions.push({ id: row.id, subjectId: row.subject_id, topicId: row.topic_id });
    if (hasMock) {
      const { data: links, error: linkError } = await db.from("question_subject_associations").select("question_id,subject_id").in("question_id", batch);
      if (linkError) fail("load shared question associations", linkError);
      for (const row of (links ?? []) as { question_id: string; subject_id: string }[]) associations.push({ questionId: row.question_id, subjectId: row.subject_id });
    }
  }
  const { data: subjectRows, error: subjectError } = await db.from("subjects").select("id,subject_key,exam_key");
  if (subjectError) fail("load subjects", subjectError);
  const subjects: PerfSubject[] = ((subjectRows ?? []) as { id: string; subject_key: string | null; exam_key: string | null }[])
    .map((row) => ({ id: row.id, subjectKey: row.subject_key, examKey: row.exam_key }));

  const analytics = buildPerformance({ examKey: selectedExam, attempts: scoped, answers, questions, subjects, associations });
  const topicIds = analytics.weakTopicStats.map((topic) => topic.topicId);
  const names = new Map<string, string>();
  if (topicIds.length) {
    const { data, error } = await db.from("syllabus_nodes").select("id,title").in("id", topicIds);
    if (error) fail("load topic names", error);
    for (const row of (data ?? []) as { id: string; title: string }[]) names.set(row.id, row.title);
  }
  return { exams, selectedExam, analytics: { ...analytics, weakTopics: analytics.weakTopicStats.map((topic) => ({ name: names.get(topic.topicId) ?? "Topic", incorrect: topic.incorrect, total: topic.total })) } };
}

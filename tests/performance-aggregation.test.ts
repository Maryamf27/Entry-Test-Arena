// Unit tests for the Performance dashboard aggregation (practice + mock, MDCAT and ECAT).
// Run: npm run test:unit
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  attemptPercentage, buildPerformance, examsWithData, resolveMockSubjectKey,
  type PerfAnswer, type PerfAssociation, type PerfAttempt, type PerfQuestion, type PerfSubject,
} from "@/lib/performance/aggregate";

const SUBJECTS: PerfSubject[] = [
  { id: "s-bio", subjectKey: "biology", examKey: "mdcat" },
  { id: "s-eng", subjectKey: "english", examKey: "mdcat" },
  { id: "s-phy", subjectKey: "physics", examKey: "mdcat" },
  { id: "s-emath", subjectKey: "ecat_mathematics", examKey: "ecat" },
  { id: "s-eeng", subjectKey: "ecat_english", examKey: "ecat" },
];
const Q: PerfQuestion[] = [
  { id: "bio1", subjectId: "s-bio", topicId: "t-cell" },
  { id: "bio2", subjectId: "s-bio", topicId: "t-cell" },
  { id: "bio3", subjectId: "s-bio", topicId: null },
  { id: "phy1", subjectId: "s-phy", topicId: null },
  { id: "eng-shared", subjectId: "s-eng", topicId: null }, // MDCAT English question shared into ECAT English
  { id: "eng-own", subjectId: "s-eng", topicId: null },
  { id: "math1", subjectId: "s-emath", topicId: null },
  { id: "math2", subjectId: "s-emath", topicId: null },
];
const ASSOC: PerfAssociation[] = [{ questionId: "eng-shared", subjectId: "s-eeng" }];

const attempt = (over: Partial<PerfAttempt> & Pick<PerfAttempt, "id" | "kind" | "examKey">): PerfAttempt => ({
  status: "submitted", title: over.kind === "mock" ? "Mock" : "Practice", startedAt: "2026-11-01T08:00:00Z",
  submittedAt: "2026-11-01T09:00:00Z", score: 0, totalPoints: 0, ...over,
});
const ans = (attemptId: string, questionId: string, selectedIndex: number | null, isCorrect: boolean | null): PerfAnswer =>
  ({ attemptId, questionId, selectedIndex, isCorrect });
const run = (examKey: "mdcat" | "ecat" | "nts_nat", attempts: PerfAttempt[], answers: PerfAnswer[]) =>
  buildPerformance({ examKey, attempts, answers, questions: Q, subjects: SUBJECTS, associations: ASSOC });

describe("MDCAT performance: practice + mock", () => {
  const attempts = [
    attempt({ id: "p1", kind: "practice", examKey: "mdcat", practiceSubjectKey: "biology", score: 2, totalPoints: 3, submittedAt: "2026-11-02T09:00:00Z" }),
    // 4-mark mock with negative marking already applied by the engine: 2 correct, 1 wrong => 2*4 - 1*1 = 7 of 12
    attempt({ id: "m1", kind: "mock", examKey: "mdcat", title: "MDCAT Full Mock", score: 7, totalPoints: 12, submittedAt: "2026-11-03T09:00:00Z" }),
  ];
  const answers = [
    ans("p1", "bio1", 0, true), ans("p1", "bio2", 1, true), ans("p1", "bio3", 2, false),
    ans("m1", "bio1", 0, true), ans("m1", "phy1", 1, true), ans("m1", "bio2", 3, false), ans("m1", "eng-own", null, null),
  ];
  const result = run("mdcat", attempts, answers);

  it("combines practice and mock question results in the overall block", () => {
    assert.equal(result.overall.attempted, 6);
    assert.equal(result.overall.correct, 4);
    assert.equal(result.overall.incorrect, 2);
    assert.equal(result.overall.accuracy, 66.7);
    assert.deepEqual([result.overall.practice.attempted, result.overall.mock.attempted], [3, 3]);
  });

  it("does not treat unanswered questions as attempted or correct", () => {
    const english = result.subjects.find((s) => s.key === "english");
    assert.equal(english, undefined); // the only English row was unanswered
    assert.equal(result.overall.attempted, 6);
  });

  it("splits subjects into practice and mock contributions", () => {
    const bio = result.subjects.find((s) => s.key === "biology")!;
    assert.deepEqual([bio.attempted, bio.correct, bio.incorrect], [5, 3, 2]);
    assert.deepEqual([bio.practice.attempted, bio.practice.correct], [3, 2]);
    assert.deepEqual([bio.mock.attempted, bio.mock.correct], [2, 1]);
    const phy = result.subjects.find((s) => s.key === "physics")!;
    assert.deepEqual([phy.practice.attempted, phy.mock.attempted, phy.accuracy], [0, 1, 100]);
  });

  it("reports mock score as a percentage of the attempt's own marks (negative marking respected, not recomputed)", () => {
    assert.equal(result.mock.completed, 1);
    assert.equal(result.mock.averageScore, 58.3);
    assert.deepEqual([result.mock.latest?.score, result.mock.latest?.totalPoints, result.mock.latest?.percentage], [7, 12, 58.3]);
    assert.equal(result.mock.highest?.attemptId, "m1");
  });

  it("only counts submitted attempts; in-progress / unsubmitted never count as completed results", () => {
    const withLive = run("mdcat", [...attempts, attempt({ id: "m2", kind: "mock", examKey: "mdcat", status: "in_progress", submittedAt: null, score: null, totalPoints: null })],
      [...answers, ans("m2", "bio3", 0, true)]);
    assert.equal(withLive.overall.completedMocks, 1);
    assert.equal(withLive.overall.attempted, 6);
    assert.equal(withLive.recentActivity.some((item) => item.id === "m2"), false);
    const noTimestamp = run("mdcat", [attempt({ id: "m3", kind: "mock", examKey: "mdcat", status: "submitted", submittedAt: null })], [ans("m3", "bio1", 0, true)]);
    assert.equal(noTimestamp.overall.completedMocks, 0);
  });

  it("never counts the same question twice within one attempt", () => {
    const dup = run("mdcat", attempts, [...answers, ans("m1", "bio1", 0, true), ans("p1", "bio1", 0, true)]);
    assert.equal(dup.overall.attempted, 6);
    assert.equal(dup.overall.correct, 4);
  });

  it("allows the same question in different attempts (separate results)", () => {
    const bio = result.subjects.find((s) => s.key === "biology")!;
    assert.equal(bio.attempted, 5); // bio1 + bio2 appear in both the practice and the mock attempt
  });

  it("merges recent activity, links mock entries to existing result pages and keeps units apart", () => {
    assert.deepEqual(result.recentActivity.map((item) => [item.type, item.href, item.unit]), [
      ["mock", "/mock-tests/results/m1", "marks"],
      ["practice", "/practice/history/p1", "questions"],
    ]);
    assert.equal(result.recentActivity[0].percentage, 58.3);
    assert.equal(result.recentActivity[0].status, "submitted");
    assert.equal(result.recentActivity[0].examLabel, "MDCAT");
  });

  it("builds a weak-topic list from answered questions of both attempt kinds", () => {
    assert.deepEqual(result.weakTopicStats, [{ topicId: "t-cell", incorrect: 1, total: 4 }]);
  });
});

describe("mock averages and trends never mix raw marks with percentages", () => {
  it("averages percentages of different-sized mocks, not raw marks", () => {
    const r = run("mdcat", [
      attempt({ id: "a", kind: "mock", examKey: "mdcat", score: 50, totalPoints: 100, submittedAt: "2026-11-01T00:00:00Z" }),
      attempt({ id: "b", kind: "mock", examKey: "mdcat", score: 30, totalPoints: 30, submittedAt: "2026-11-02T00:00:00Z" }),
    ], []);
    assert.equal(r.mock.averageScore, 75); // (50% + 100%) / 2, not 80/130
    assert.equal(r.mock.highest?.attemptId, "b");
    assert.equal(r.mock.latest?.attemptId, "b");
    assert.deepEqual(r.mock.trend.map((t) => t.attemptId), ["a", "b"]);
  });

  it("keeps a negative persisted score negative instead of flooring or inventing marks", () => {
    assert.equal(attemptPercentage(-2, 40), -5);
  });

  it("ignores attempts with no maximum when averaging and returns nulls with no mocks", () => {
    assert.equal(attemptPercentage(0, 0), null);
    const none = run("mdcat", [attempt({ id: "p", kind: "practice", examKey: "mdcat", practiceSubjectKey: "biology", score: 1, totalPoints: 1 })], []);
    assert.deepEqual([none.overall.completedMocks, none.overall.averageMockScore, none.mock.latest, none.mock.highest], [0, null, null, null]);
  });
});

describe("ECAT performance is isolated from MDCAT", () => {
  const attempts = [
    attempt({ id: "pm", kind: "practice", examKey: "mdcat", practiceSubjectKey: "biology", score: 1, totalPoints: 1 }),
    attempt({ id: "mm", kind: "mock", examKey: "mdcat", score: 1, totalPoints: 1 }),
    attempt({ id: "pe", kind: "practice", examKey: "ecat", practiceSubjectKey: "ecat_mathematics", score: 1, totalPoints: 2 }),
    attempt({ id: "me", kind: "mock", examKey: "ecat", title: "UET ECAT Pre-Engineering", score: 8, totalPoints: 16 }),
  ];
  const answers = [
    ans("pm", "bio1", 0, true), ans("mm", "bio2", 0, true),
    ans("pe", "math1", 0, true), ans("pe", "math2", 1, false),
    ans("me", "math1", 0, true), ans("me", "eng-shared", 2, true), ans("me", "eng-own", 1, false),
  ];

  it("excludes ECAT attempts and answers from MDCAT statistics", () => {
    const mdcat = run("mdcat", attempts, answers);
    assert.equal(mdcat.overall.attempted, 2);
    assert.equal(mdcat.overall.completedMocks, 1);
    assert.deepEqual(mdcat.subjects.map((s) => s.key), ["biology"]);
    assert.equal(mdcat.recentActivity.every((item) => item.examKey === "mdcat"), true);
  });

  it("excludes MDCAT attempts from ECAT statistics and uses ECAT subjects only", () => {
    const ecat = run("ecat", attempts, answers);
    assert.equal(ecat.overall.completedMocks, 1);
    assert.equal(ecat.overall.attempted, 5);
    assert.equal(ecat.examLabel, "UET ECAT · Pre-Engineering");
    assert.deepEqual(ecat.subjects.map((s) => s.key).sort(), ["ecat_english", "ecat_mathematics"]);
    assert.equal(ecat.mock.latest?.percentage, 50);
  });

  it("attributes a shared MDCAT English question inside an ECAT mock to ECAT English, never MDCAT English", () => {
    const ecat = run("ecat", attempts, answers);
    const english = ecat.subjects.find((s) => s.key === "ecat_english")!;
    assert.deepEqual([english.mock.attempted, english.mock.correct], [1, 1]); // eng-shared via association
    assert.equal(ecat.overall.unassignedMockAnswers, 1); // eng-own has no ECAT association: overall only
    const mdcat = run("mdcat", attempts, answers);
    assert.equal(mdcat.subjects.some((s) => s.key === "english"), false);
  });

  it("resolves mock subjects by the mock's exam", () => {
    const questions = new Map(Q.map((q) => [q.id, q]));
    const subjects = new Map(SUBJECTS.map((s) => [s.id, s]));
    const links = new Map([["eng-shared", ["s-eeng"]]]);
    assert.equal(resolveMockSubjectKey("eng-shared", "ecat", questions, subjects, links), "ecat_english");
    assert.equal(resolveMockSubjectKey("eng-shared", "mdcat", questions, subjects, links), "english");
    assert.equal(resolveMockSubjectKey("bio1", "ecat", questions, subjects, links), null);
  });

  it("lists only exams that have completed attempts", () => {
    assert.deepEqual(examsWithData(attempts), ["mdcat", "ecat"]);
    assert.deepEqual(examsWithData([attempt({ id: "x", kind: "mock", examKey: "ecat", status: "in_progress" })]), []);
    const nts = run("nts_nat", attempts, answers);
    assert.deepEqual([nts.overall.attempted, nts.subjects.length, nts.recentActivity.length], [0, 0, 0]);
  });
});

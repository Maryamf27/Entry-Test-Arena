// Unit tests for multi-exam foundation: track metadata, availability derivation,
// mock-summary helpers and navigation. Run: npm run test:unit
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { EXAM_TRACKS, getExamLabel, getExamTrack, getTrackSubjects } from "@/lib/exam-tracks";
import { deriveTrackAvailability } from "@/lib/exam-availability";
import { EXAM_BLUEPRINTS } from "@/lib/exam-blueprints";
import { durationMinutes, markingRule, totalMarks, totalQuestions } from "@/lib/mock-tests/types";
import { NAV_ITEMS, getActiveHref, isActive } from "@/components/layout/nav-items";

describe("exam tracks", () => {
  it("exposes MDCAT, ECAT Pre-Engineering and NTS NAT-IE", () => {
    assert.deepEqual(EXAM_TRACKS.map((t) => t.key), ["mdcat", "ecat", "nts_nat"]);
    assert.equal(getExamTrack("ecat")?.categoryLabel, "Pre-Engineering");
    assert.equal(getExamTrack("nts_nat")?.categoryLabel, "NAT-IE");
    assert.equal(getExamTrack("mdcat")?.categoryKey, null);
    assert.equal(getExamLabel("ecat"), "UET ECAT · Pre-Engineering");
    assert.equal(getExamLabel("mdcat"), "MDCAT");
  });

  it("derives subjects per track from SUBJECT_META without leaking across tracks", () => {
    const labels = (key: string) => getTrackSubjects(getExamTrack(key)!).map((s) => s.label);
    assert.deepEqual(labels("mdcat"), ["Biology", "Chemistry", "Physics", "English", "Logical Reasoning"]);
    assert.deepEqual(labels("ecat"), ["Mathematics", "Physics", "Chemistry", "English"]);
    assert.equal(labels("nts_nat").length, 6);
    assert.ok(getTrackSubjects(getExamTrack("ecat")!).every((s) => s.examKey === "ecat"));
  });

  it("every blueprint subject belongs to its track", () => {
    for (const bp of EXAM_BLUEPRINTS) {
      const keys = new Set(getTrackSubjects(getExamTrack(bp.examKey)!).map((s) => s.key as string));
      for (const subject of Object.keys(bp.distribution)) assert.ok(keys.has(subject), `${bp.key}: ${subject}`);
    }
  });
});

describe("track availability", () => {
  it("NAT-IE with an empty question bank is awaiting content, not available", () => {
    const a = deriveTrackAvailability({ subjectQuestionCounts: [0, 0, 0, 0, 0, 0], publishedMockCount: 0 });
    assert.equal(a.status, "awaiting_content");
    assert.equal(a.hasPractice, false);
    assert.equal(a.hasMock, false);
  });

  it("a published mock marks the track ready", () => {
    assert.equal(deriveTrackAvailability({ subjectQuestionCounts: [120, 90, 80, 40], publishedMockCount: 1 }).status, "ready");
  });

  it("questions without a published mock is practice only", () => {
    assert.equal(deriveTrackAvailability({ subjectQuestionCounts: [10, 0], publishedMockCount: 0 }).status, "practice_only");
  });

  it("never claims awaiting content when counts or mocks are unknown", () => {
    assert.equal(deriveTrackAvailability({ subjectQuestionCounts: [0, null], publishedMockCount: 0 }).status, "unknown");
    assert.equal(deriveTrackAvailability({ subjectQuestionCounts: [0, 0], publishedMockCount: null }).status, "unknown");
  });

  it("sums only known counts and flags incomplete data", () => {
    const a = deriveTrackAvailability({ subjectQuestionCounts: [5, null, 7], publishedMockCount: 0 });
    assert.equal(a.activeQuestions, 12);
    assert.equal(a.countsComplete, false);
  });
});

describe("mock summary helpers (ECAT Pre-Engineering configuration)", () => {
  const ecat = {
    question_distribution: { ecat_mathematics: 30, ecat_physics: 30, ecat_chemistry: 30, ecat_english: 10 },
    duration_seconds: 6000, marks_per_correct: 4, negative_marking: false, marks_deducted: 0,
  };
  it("computes 100 questions, 100 minutes and 400 marks from the stored config", () => {
    assert.equal(totalQuestions(ecat), 100);
    assert.equal(durationMinutes(ecat), 100);
    assert.equal(totalMarks(ecat), 400);
  });
  it("describes marking rules", () => {
    assert.equal(markingRule(ecat), "4 marks per correct answer, no negative marking");
    assert.equal(markingRule({ marks_per_correct: 1, negative_marking: true, marks_deducted: 0.25 }), "1 mark per correct answer, −0.25 per incorrect");
  });
});

describe("navigation", () => {
  const labels = (p: string) => NAV_ITEMS.filter((i) => isActive(i, p)).map((i) => i.label);
  it("includes an Exams entry that owns /exams and its children", () => {
    assert.ok(NAV_ITEMS.some((i) => i.href === "/exams"));
    assert.deepEqual(labels("/exams"), ["Exams"]);
    assert.deepEqual(labels("/exams/ecat"), ["Exams"]);
  });
  it("mock instruction pages belong to Mock Tests; MDCAT routes are unchanged", () => {
    assert.deepEqual(labels("/mock-tests/3b241101-e2bb-4255-8caf-4136c566a962"), ["Mock Tests"]);
    assert.equal(getActiveHref("/practice/biology"), "/practice");
    assert.equal(getActiveHref("/"), "/");
    assert.equal(getActiveHref("/mock-tests/history"), "/mock-tests/history");
  });
});

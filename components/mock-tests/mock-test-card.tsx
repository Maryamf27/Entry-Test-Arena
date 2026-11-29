import Link from "next/link";
import { ArrowRight, Clock3, ListChecks, Target } from "lucide-react";
import { getExamLabel } from "@/lib/exam-tracks";
import { SUBJECT_META } from "@/lib/subjects";
import { durationMinutes, markingRule, totalMarks, totalQuestions, type MockTestSummary } from "@/lib/mock-tests/types";
import { Badge } from "@/components/ui/badge";

const SUBJECT_LABELS: Record<string, string> = Object.fromEntries(SUBJECT_META.map((s) => [s.key, s.label]));

/** Published mock summary. All figures come from the backend mock configuration. */
export function MockTestCard({ test, showExam = true }: { test: MockTestSummary; showExam?: boolean }) {
  const verified = test.blueprint_verification_status === "verified";
  return (
    <article className="card flex flex-col gap-5 p-6">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          {showExam ? <Badge>{getExamLabel(test.exam_key)}</Badge> : null}
          <Badge tone={verified ? "success" : "warning"}>{verified ? "Verified blueprint" : `${test.blueprint_verification_status} blueprint`}</Badge>
          {test.is_provisional ? <Badge tone="warning">Provisional rules</Badge> : null}
        </div>
        <h3 className="mt-3 text-title">{test.title}</h3>
        {test.description ? <p className="mt-2 text-small text-muted">{test.description}</p> : null}
      </div>

      <dl className="grid grid-cols-3 gap-3 border-y border-line py-4 text-center">
        <div>
          <dt className="flex items-center justify-center gap-1.5 text-xs text-muted"><Clock3 size={14} aria-hidden />Duration</dt>
          <dd className="mt-1 font-heading text-lg font-bold text-ink">{durationMinutes(test)} min</dd>
        </div>
        <div>
          <dt className="flex items-center justify-center gap-1.5 text-xs text-muted"><ListChecks size={14} aria-hidden />Questions</dt>
          <dd className="mt-1 font-heading text-lg font-bold text-ink">{totalQuestions(test)}</dd>
        </div>
        <div>
          <dt className="flex items-center justify-center gap-1.5 text-xs text-muted"><Target size={14} aria-hidden />Total marks</dt>
          <dd className="mt-1 font-heading text-lg font-bold text-ink">{totalMarks(test)}</dd>
        </div>
      </dl>

      <div className="text-small text-muted">
        <p>{Object.entries(test.question_distribution).map(([key, n]) => `${SUBJECT_LABELS[key] ?? key} ${n}`).join(" · ")}</p>
        <p className="mt-1">{markingRule(test)}</p>
      </div>

      <Link href={`/mock-tests/${test.id}`} className="btn btn-primary mt-auto self-start" aria-label={`Review instructions for ${test.title}`}>
        Review instructions
        <ArrowRight size={16} aria-hidden />
      </Link>
    </article>
  );
}

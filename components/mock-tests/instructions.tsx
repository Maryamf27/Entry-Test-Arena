"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Clock3, ListChecks, RotateCw, ShieldAlert, Target } from "lucide-react";
import { getExamLabel } from "@/lib/exam-tracks";
import { SUBJECT_META } from "@/lib/subjects";
import { durationMinutes, formatMarks, markingRule, totalMarks, totalQuestions, type MockTestSummary } from "@/lib/mock-tests/types";
import { Badge } from "@/components/ui/badge";
import { ErrorState, Skeleton } from "@/components/ui/states";

const SUBJECT_LABELS: Record<string, string> = Object.fromEntries(SUBJECT_META.map((s) => [s.key, s.label]));
type Detail = MockTestSummary & { questionCount: number };
type LoadState = { kind: "loading" } | { kind: "error"; message: string; notFound: boolean } | { kind: "ready"; test: Detail };

export function MockInstructions({ testId }: { testId: string }) {
  const router = useRouter();
  const [state, setState] = useState<LoadState>({ kind: "loading" });
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState("");
  const [reloads, setReloads] = useState(0);

  useEffect(() => {
    let active = true;
    fetch(`/api/mock-tests/${testId}`, { cache: "no-store" })
      .then(async (response) => {
        const body = await response.json().catch(() => null);
        if (!response.ok) {
          if (active) setState({ kind: "error", message: body?.error?.message ?? "Examination details could not be loaded", notFound: response.status === 404 || response.status === 400 });
          return;
        }
        if (active) setState({ kind: "ready", test: body.data as Detail });
      })
      .catch(() => { if (active) setState({ kind: "error", message: "Examination details could not be loaded", notFound: false }); });
    return () => { active = false; };
  }, [testId, reloads]);

  const reload = useCallback(() => { setState({ kind: "loading" }); setReloads((n) => n + 1); }, []);

  async function start() {
    if (starting) return;
    setStarting(true);
    setStartError("");
    try {
      const response = await fetch(`/api/mock-tests/${testId}/start`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message ?? "The examination could not be started");
      router.push(`/mock-tests/attempt/${body.data.attemptId}`);
    } catch (e) {
      setStartError(e instanceof Error ? e.message : "The examination could not be started");
      setStarting(false);
    }
  }

  const back = (
    <Link href="/mock-tests" className="inline-flex items-center gap-1.5 text-small font-semibold text-primary no-underline hover:underline">
      <ArrowLeft size={16} aria-hidden />All mock examinations
    </Link>
  );

  if (state.kind === "loading") {
    return (
      <div className="mx-auto flex max-w-3xl flex-col gap-6" role="status" aria-busy="true" aria-label="Loading examination instructions">
        <Skeleton className="h-4 w-48" /><Skeleton className="h-10 w-3/4" /><Skeleton className="h-24 w-full" /><Skeleton className="h-48 w-full" />
      </div>
    );
  }
  if (state.kind === "error") {
    return (
      <div className="mx-auto flex max-w-3xl flex-col gap-6">
        {back}
        <ErrorState
          title={state.notFound ? "Examination not available" : "Instructions could not be loaded"}
          description={state.notFound ? "This examination is not published or does not exist." : state.message}
          action={state.notFound ? undefined : <button type="button" className="btn btn-secondary" onClick={reload}><RotateCw size={16} aria-hidden />Try again</button>}
        />
      </div>
    );
  }

  const test = state.test;
  const rows = Object.entries(test.question_distribution);
  const verified = test.blueprint_verification_status === "verified";

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8">
      {back}

      <header>
        <div className="flex flex-wrap items-center gap-2">
          <Badge>{getExamLabel(test.exam_key)}</Badge>
          <Badge tone={verified ? "success" : "warning"}>{verified ? "Verified blueprint" : `${test.blueprint_verification_status} blueprint`}</Badge>
          {test.is_provisional ? <Badge tone="warning">Provisional rules</Badge> : null}
        </div>
        <p className="text-caption mt-4">Before you begin</p>
        <h1 className="mt-1 text-display">{test.title}</h1>
        {test.description ? <p className="mt-2 max-w-2xl text-muted">{test.description}</p> : null}
      </header>

      <dl className="card grid grid-cols-1 divide-y divide-line sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="p-5"><dt className="flex items-center gap-2 text-xs text-muted"><Clock3 size={14} aria-hidden />Duration</dt><dd className="mt-1 font-heading text-2xl font-extrabold text-ink">{durationMinutes(test)} <span className="text-base font-semibold text-muted">min</span></dd></div>
        <div className="p-5"><dt className="flex items-center gap-2 text-xs text-muted"><ListChecks size={14} aria-hidden />Questions</dt><dd className="mt-1 font-heading text-2xl font-extrabold text-ink">{totalQuestions(test)}</dd></div>
        <div className="p-5"><dt className="flex items-center gap-2 text-xs text-muted"><Target size={14} aria-hidden />Total marks</dt><dd className="mt-1 font-heading text-2xl font-extrabold text-ink">{formatMarks(totalMarks(test))}</dd></div>
      </dl>

      <section aria-labelledby="structure-heading">
        <h2 id="structure-heading" className="text-title">Paper structure</h2>
        <div className="card mt-3 overflow-x-auto">
          <table className="w-full text-left text-small">
            <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
              <tr><th scope="col" className="px-5 py-3 font-semibold">Section</th><th scope="col" className="px-5 py-3 text-right font-semibold">Questions</th><th scope="col" className="px-5 py-3 text-right font-semibold">Marks</th></tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map(([key, count]) => (
                <tr key={key}>
                  <th scope="row" className="px-5 py-3 font-semibold text-ink">{SUBJECT_LABELS[key] ?? key}</th>
                  <td className="px-5 py-3 text-right tabular-nums">{count}</td>
                  <td className="px-5 py-3 text-right tabular-nums">{formatMarks(count * test.marks_per_correct)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-small text-muted">Marking: {markingRule(test)}.</p>
      </section>

      <section aria-labelledby="rules-heading">
        <h2 id="rules-heading" className="text-title">Instructions</h2>
        <ul className="mt-3 flex list-disc flex-col gap-2 pl-5 text-small text-muted">
          <li>You have {durationMinutes(test)} minutes. The deadline is enforced from the server session start time.</li>
          <li>Choose one option per question. Answers are saved to your account as you work.</li>
          <li>Use the question palette to move between questions and to mark questions for review.</li>
          <li>Final submission is scored on the server and cannot be changed afterwards.</li>
          <li>The examination submits automatically when the deadline passes.</li>
          <li>If you already have an unfinished attempt of this examination, starting resumes it.</li>
        </ul>
      </section>

      {test.blueprint_verification_note || test.blueprint_source_url ? (
        <aside className="flex items-start gap-3 rounded-card border border-line bg-white p-4 text-small text-muted">
          <ShieldAlert size={18} className={`mt-0.5 shrink-0 ${verified ? "text-primary" : "text-warning"}`} aria-hidden />
          <div>
            {test.blueprint_verification_note ? <p>{test.blueprint_verification_note}</p> : null}
            {test.blueprint_source_url ? <a className="mt-1 inline-block text-primary underline" href={test.blueprint_source_url} target="_blank" rel="noreferrer">{test.blueprint_source_name ?? "Official source"}</a> : null}
          </div>
        </aside>
      ) : null}

      {startError ? <p role="alert" className="rounded-card border border-[#efc4c2] bg-[#fdf5f4] p-4 text-small text-error">{startError}</p> : null}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-6">
        <Link href="/mock-tests" className="btn btn-ghost" aria-disabled={starting} tabIndex={starting ? -1 : undefined}>Cancel</Link>
        <button type="button" className="btn btn-primary btn-lg" onClick={start} disabled={starting} aria-busy={starting}>
          {starting ? "Starting…" : <>Start examination<ArrowRight size={18} aria-hidden /></>}
        </button>
      </div>
    </div>
  );
}

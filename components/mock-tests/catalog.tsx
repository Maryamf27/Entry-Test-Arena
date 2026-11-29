"use client";

import Link from "next/link";
import { BookOpenCheck, History, RotateCw, ShieldAlert } from "lucide-react";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { MockTestCard } from "./mock-test-card";
import { usePublishedMocks } from "./use-published-mocks";

export function MockTestCatalog() {
  const { tests, loading, error, retry } = usePublishedMocks();

  return (
    <div className="page-wide flex flex-col gap-8">
      <header className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-caption">MDCAT Arena · Assessments</p>
          <h1 className="mt-2 text-display">Mock examinations</h1>
          <p className="mt-2 max-w-2xl text-muted">Timed assessments grouped by examination track.</p>
        </div>
        <Link className="btn btn-secondary" href="/mock-tests/history"><History aria-hidden="true" />Your history</Link>
      </header>

      <div className="rounded-card border border-[#ead9ad] bg-[#fff8e8] p-4 text-sm text-ink">
        <div className="flex items-start gap-3">
          <ShieldAlert className="mt-0.5 shrink-0 text-warning" aria-hidden="true" />
          <p><strong>Blueprint status is shown per examination.</strong> Verified blueprints follow the official published pattern; provisional rules are marked on each card.</p>
        </div>
      </div>

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2" role="status" aria-busy="true" aria-label="Loading available examinations">
          {[0, 1].map((i) => (
            <div key={i} className="card flex flex-col gap-4 p-6"><Skeleton className="h-5 w-1/3" /><Skeleton className="h-7 w-2/3" /><Skeleton className="h-16 w-full" /><Skeleton className="h-10 w-40" /></div>
          ))}
        </div>
      ) : error ? (
        <ErrorState
          title="Examinations could not be loaded"
          description={error}
          action={<button type="button" className="btn btn-secondary" onClick={retry}><RotateCw size={16} aria-hidden />Try again</button>}
        />
      ) : tests.length ? (
        <div className="grid gap-4 md:grid-cols-2 min-[120rem]:grid-cols-3">{tests.map((test) => <MockTestCard key={test.id} test={test} />)}</div>
      ) : (
        <EmptyState
          icon={BookOpenCheck}
          title="No mock exams published yet"
          description="Your question bank and student practice are available, but an administrator must configure and publish a mock examination. No sample exam or fabricated questions are shown here."
        />
      )}
    </div>
  );
}

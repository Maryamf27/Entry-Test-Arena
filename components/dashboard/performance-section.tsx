import Link from "next/link";
import { ArrowRight, ChartNoAxesColumn, Target } from "lucide-react";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { getAuthenticatedUser } from "@/lib/auth/user";
import { getPerformanceDashboard, type PerformanceDashboard } from "@/lib/performance/dashboard";

type Analytics = NonNullable<PerformanceDashboard["analytics"]>;
const fmt = (value: number) => (Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/\.?0+$/, ""));
const percent = (value: number | null) => (value === null ? "—" : `${value}%`);

export async function PerformanceSection({ exam }: { exam?: string }) {
  const user = await getAuthenticatedUser();
  if (!user) return <EmptyState icon={ChartNoAxesColumn} title="Sign in to see your progress" description="Your practice and mock examination statistics are private to your account." action={<Link href={`/login?next=${encodeURIComponent("/")}`} className="btn btn-primary">Sign in</Link>} />;

  let data: PerformanceDashboard;
  try {
    data = await getPerformanceDashboard(user.id, exam);
  } catch {
    return <ErrorState title="Performance unavailable" description="We couldn't load your saved statistics right now. Please try again later." />;
  }
  const { analytics, exams, selectedExam } = data;
  if (!analytics) return <EmptyState icon={ChartNoAxesColumn} title="No performance data yet" description="Your accuracy, attempts and subject-wise progress will appear here after you complete practice sessions or mock examinations." action={<div className="flex flex-wrap justify-center gap-3"><Link href="/practice" className="btn btn-primary">Start practicing</Link><Link href="/mock-tests" className="btn btn-ghost">Take a mock test</Link></div>} />;

  const { overall, subjects, mock, practiceProgress, recentActivity, weakTopics } = analytics;
  return <div className="flex flex-col gap-6">
    <nav aria-label="Examination" className="flex flex-wrap items-center gap-2">
      <span className="text-small text-muted">Showing</span>
      {exams.map((item) => item.key === selectedExam
        ? <span key={item.key} aria-current="page" className="badge">{item.label}</span>
        : <Link key={item.key} href={`/performance?exam=${item.key}`} className="badge badge-neutral hover:underline">{item.label}</Link>)}
      <span className="text-caption">Each examination is reported separately.</span>
    </nav>

    <section className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6" aria-label="Overall performance">
      <Stat label="Questions attempted" value={overall.attempted} hint={`${overall.practice.attempted} practice · ${overall.mock.attempted} mock`} />
      <Stat label="Correct answers" value={overall.correct} />
      <Stat label="Incorrect answers" value={overall.incorrect} />
      <Stat label="Accuracy" value={`${overall.accuracy}%`} hint="of attempted questions" />
      <Stat label="Completed mocks" value={overall.completedMocks} />
      <Stat label="Average mock score" value={percent(overall.averageMockScore)} hint={overall.completedMocks ? "of marks available" : "No mock completed yet"} />
    </section>

    <div className="grid gap-6 lg:grid-cols-2">
      <section className="card p-5" aria-labelledby="subject-performance-title">
        <h3 id="subject-performance-title" className="text-heading">Subject performance</h3>
        <p className="mt-1 text-small text-muted">Practice and mock questions combined. Unanswered questions are not counted.</p>
        {subjects.length ? <ul className="mt-4 flex flex-col gap-4">{subjects.map((subject) => <li key={subject.key}>
          <div className="mb-1 flex items-baseline justify-between gap-3"><span className="font-bold">{subject.label}</span><span className="text-small text-muted">{subject.accuracy}% · {subject.correct} correct · {subject.incorrect} incorrect · {subject.attempted} attempted</span></div>
          <div className="h-2 overflow-hidden rounded-full bg-line" role="img" aria-label={`${subject.label}: ${subject.accuracy}% accuracy`}><div className="h-full bg-primary" style={{ width: `${Math.min(Math.max(subject.accuracy, 0), 100)}%` }} /></div>
          <p className="mt-1 text-caption">Practice {subject.practice.correct}/{subject.practice.attempted}{subject.practice.attempted ? ` (${subject.practice.accuracy}%)` : ""} · Mock {subject.mock.correct}/{subject.mock.attempted}{subject.mock.attempted ? ` (${subject.mock.accuracy}%)` : ""}</p>
        </li>)}</ul> : <p className="mt-3 text-small text-muted">Subject data will appear after you complete a practice session or mock examination.</p>}
        {overall.unassignedMockAnswers ? <p className="mt-3 text-caption">{overall.unassignedMockAnswers} mock answers could not be matched to a subject and are included in the overall totals only.</p> : null}
      </section>

      <section className="card p-5" aria-labelledby="mock-performance-title">
        <div className="flex items-center justify-between gap-3"><h3 id="mock-performance-title" className="text-heading">Mock test performance</h3><Link href="/mock-tests/history" className="inline-flex items-center gap-1 text-small font-bold text-primary hover:underline">Mock history <ArrowRight size={14} aria-hidden /></Link></div>
        {mock.completed ? <>
          <dl className="mt-4 grid grid-cols-2 gap-3 text-small">
            <Metric label="Completed mocks" value={mock.completed} />
            <Metric label="Average score" value={percent(mock.averageScore)} />
            <Metric label="Highest score" value={mock.highest ? `${mock.highest.percentage}%` : "—"} hint={mock.highest ? `${fmt(mock.highest.score)}/${fmt(mock.highest.totalPoints)} marks` : undefined} />
            <Metric label="Latest score" value={mock.latest ? `${mock.latest.percentage}%` : "—"} hint={mock.latest ? `${fmt(mock.latest.score)}/${fmt(mock.latest.totalPoints)} marks` : undefined} />
          </dl>
          <MockTrend trend={mock.trend} />
        </> : <p className="mt-3 text-small text-muted">Complete a mock examination to see your scores and trend. <Link href="/mock-tests" className="font-bold text-primary hover:underline">Browse mock tests</Link></p>}
      </section>
    </div>

    <div className="grid gap-6 lg:grid-cols-2">
      <section className="card p-5" aria-labelledby="recent-activity-title">
        <div className="flex items-center justify-between gap-3"><h3 id="recent-activity-title" className="text-heading">Recent activity</h3><Link href="/practice/history" className="inline-flex items-center gap-1 text-small font-bold text-primary hover:underline">Practice history <ArrowRight size={14} aria-hidden /></Link></div>
        <ul className="mt-3 divide-y divide-line">{recentActivity.map((item) => <li key={`${item.type}-${item.id}`} className="flex flex-wrap items-center justify-between gap-3 py-3">
          <div className="min-w-0"><p className="flex flex-wrap items-center gap-2 font-bold"><span className={item.type === "mock" ? "badge" : "badge badge-neutral"}>{item.type === "mock" ? "Mock" : "Practice"}</span><span className="truncate">{item.title}</span></p><p className="text-small text-muted">{item.examLabel} · {new Date(item.date).toLocaleDateString()} · Submitted</p></div>
          <div className="flex items-center gap-3"><span className="text-small font-bold">{fmt(item.score)}/{fmt(item.totalPoints)} {item.unit}{item.percentage !== null ? ` · ${item.percentage}%` : ""}</span><Link className="text-small font-bold text-primary hover:underline" href={item.href}>Results</Link></div>
        </li>)}</ul>
      </section>

      <section className="card p-5" aria-labelledby="progress-title">
        <h3 id="progress-title" className="text-heading">Practice progress over time</h3>
        {practiceProgress.length > 1 ? <div className="mt-4 flex h-44 items-stretch gap-2 border-b border-line pb-2" role="img" aria-label="Recent practice attempt percentages over time">
          {practiceProgress.map((item, index) => <BarColumn key={`${item.date}-${index}`} percentage={item.percentage} date={item.date} title={`${item.title}: ${item.percentage}% · ${new Date(item.date).toLocaleDateString()}`} />)}
        </div> : <p className="mt-3 text-small text-muted">Complete another practice attempt to see a meaningful progress trend.</p>}
      </section>
    </div>

    <section className="card p-5" aria-labelledby="weak-topics-title">
      <h3 id="weak-topics-title" className="flex items-center gap-2 text-heading"><Target size={18} aria-hidden /> Topics to revisit</h3>
      {weakTopics.length ? <ul className="mt-3 flex flex-col gap-3">{weakTopics.map((topic) => <li key={topic.name} className="flex items-center justify-between gap-3 border-b border-line pb-3 last:border-0"><span className="font-bold">{topic.name}</span><span className="badge badge-warning">{topic.incorrect}/{topic.total} incorrect</span></li>)}</ul> : <p className="mt-3 text-small text-muted">Topic insights will appear when saved question data includes syllabus topics.</p>}
    </section>
    <p className="text-caption">Statistics come from your submitted attempts only. In-progress attempts are not counted. Mock scores are percentages of each test&apos;s own marks, after any negative marking.</p>
  </div>;
}

function MockTrend({ trend }: { trend: Analytics["mock"]["trend"] }) {
  if (trend.length < 2) return <p className="mt-4 text-small text-muted">Complete another mock examination to see your score trend.</p>;
  return <div className="mt-4 flex h-44 items-stretch gap-2 border-b border-line pb-2" role="img" aria-label="Mock score percentage over time">
    {trend.map((item) => <BarColumn key={item.attemptId} percentage={item.percentage} date={item.date} title={`${item.title}: ${item.percentage}% (${fmt(item.score)}/${fmt(item.totalPoints)} marks) · ${new Date(item.date).toLocaleDateString()}`} />)}
  </div>;
}

/** One chart column. The bar area has a real height (flex-1), so the percentage height of the bar resolves. */
function BarColumn({ percentage, date, title }: { percentage: number; date: string; title: string }) {
  return <div className="flex h-full min-w-0 flex-1 flex-col items-center gap-1" title={title}>
    <div className="flex min-h-0 w-full flex-1 items-end justify-center">
      <div className="w-full max-w-8 rounded-t bg-primary" style={{ height: `${Math.min(Math.max(percentage, 3), 100)}%` }} />
    </div>
    <span className="text-[10px] font-bold text-primary">{percentage}%</span>
    <span className="w-full truncate text-center text-[10px] text-muted">{new Date(date).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span>
  </div>;
}

function Metric({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return <div><dt className="text-caption">{label}</dt><dd className="font-heading text-xl font-extrabold text-primary">{value}</dd>{hint ? <p className="text-caption">{hint}</p> : null}</div>;
}

function Stat({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return <article className="card p-4"><p className="text-caption">{label}</p><p className="mt-2 font-heading text-2xl font-extrabold text-primary">{value}</p>{hint ? <p className="mt-1 text-small text-muted">{hint}</p> : null}</article>;
}

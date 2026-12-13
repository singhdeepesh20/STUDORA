import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { addDays, addMonths, endOfMonth, format, parseISO, startOfMonth, subMonths } from 'date-fns';
import { BookHeart, ChevronLeft, ChevronRight, Lock, Pencil, Trash2 } from 'lucide-react';
import type { GoalReview } from '@/lib/types';
import { useData } from '@/store/data';
import { usePrefs } from '@/store/prefs';
import { confirm, toast } from '@/store/ui';
import { REVIEW_PROMPTS, isActiveGoal, monthKey, periodFacts, weekStart } from '@/lib/vision';
import { cn, fmtMinutes, fromDateStr, toDateStr, uid } from '@/lib/utils';
import { Button, Card, Empty, Segmented, Textarea } from '@/components/ui';
import { VisionHeader } from '@/components/vision/parts';

type Kind = 'weekly' | 'monthly';
const range = (kind: Kind, period: string) => {
  if (kind === 'weekly') { const s = fromDateStr(period); return { from: period, to: toDateStr(addDays(s, 6)), label: `${format(s, 'd MMM')} – ${format(addDays(s, 6), 'd MMM yyyy')}` }; }
  const s = parseISO(`${period}-01`);
  return { from: toDateStr(startOfMonth(s)), to: toDateStr(endOfMonth(s)), label: format(s, 'MMMM yyyy') };
};

export default function VisionReflections() {
  const reviews = useData((s) => s.reviews);
  const goals = useData((s) => s.goals);
  const tasks = useData((s) => s.tasks);
  const sessions = useData((s) => s.sessions);
  const add = useData((s) => s.add);
  const update = useData((s) => s.update);
  const remove = useData((s) => s.remove);
  const weekStartsOn = usePrefs((s) => (s.weekStartsOn === 0 ? 0 : 1)) as 0 | 1;
  const [kind, setKind] = useState<Kind>('weekly');
  const current = kind === 'weekly' ? weekStart(new Date(), weekStartsOn) : monthKey();
  const [period, setPeriod] = useState(current);
  useEffect(() => setPeriod(current), [kind]); // eslint-disable-line react-hooks/exhaustive-deps
  const existing = reviews.find((r) => r.kind === kind && r.period === period);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  useEffect(() => setAnswers(existing?.answers ?? {}), [existing?.id, period, kind]); // eslint-disable-line react-hooks/exhaustive-deps

  const r = range(kind, period);
  const facts = useMemo(() => periodFacts(goals, tasks, sessions, r.from, r.to), [goals, tasks, sessions, r.from, r.to]);
  const attention = goals.filter((g) => isActiveGoal(g) && g.milestones.some((m) => !m.done && m.date && m.date < r.to)).slice(0, 5);
  const prompts = REVIEW_PROMPTS[kind];
  const dirty = prompts.some((p) => (answers[p.key] ?? '') !== (existing?.answers[p.key] ?? ''));
  const shift = (d: -1 | 1) => setPeriod((p) => (kind === 'weekly' ? toDateStr(addDays(fromDateStr(p), 7 * d)) : format((d > 0 ? addMonths : subMonths)(parseISO(`${p}-01`), 1), 'yyyy-MM')));

  const save = () => {
    const clean = Object.fromEntries(Object.entries(answers).map(([k, v]) => [k, v.trim()]).filter(([, v]) => v));
    const t = new Date().toISOString();
    if (existing) update('reviews', existing.id, { answers: clean, updatedAt: t });
    else add('reviews', { id: uid(), kind, period, answers: clean, createdAt: t, updatedAt: t } as GoalReview);
    toast('Reflection saved', { tone: 'success' });
  };
  const past = reviews.filter((x) => x.kind === kind).sort((a, b) => b.period.localeCompare(a.period));
  const goalRefl = goals.filter((g) => g.reflection.updatedAt).sort((a, b) => b.reflection.updatedAt!.localeCompare(a.reflection.updatedAt!)).slice(0, 6);

  return (
    <div>
      <VisionHeader title="Reflections" subtitle="Look back, learn, and choose what comes next." />
      <div className="flex flex-wrap items-center gap-3 mb-5">
        <Segmented value={kind} onChange={setKind} options={[{ value: 'weekly', label: 'Weekly review' }, { value: 'monthly', label: 'Monthly reflection' }]} />
        <p className="text-xs text-muted inline-flex items-center gap-1.5"><Lock size={12} />Private — stored only on this device</p>
      </div>

      <div className="grid lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] gap-6 items-start">
        <Card title={
          <span className="flex items-center gap-1">
            <Button size="icon-sm" variant="ghost" icon={ChevronLeft} aria-label="Previous period" onClick={() => shift(-1)} />
            <span className="min-w-[150px] text-center">{r.label}</span>
            <Button size="icon-sm" variant="ghost" icon={ChevronRight} aria-label="Next period" disabled={period >= current} onClick={() => shift(1)} />
          </span>
        } action={existing ? <span className="text-xs text-muted">Saved {format(parseISO(existing.updatedAt), 'd MMM, HH:mm')}</span> : null}>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-5">
            {[
              ['Milestones', facts.milestones.length], ['Goals completed', facts.completedGoals.length], ['Goal tasks done', facts.tasksDone], ['Focus on goals', fmtMinutes(facts.focusMin)],
            ].map(([l, v]) => <div key={l as string} className="rounded-lg bg-sunken/60 p-3"><p className="text-[18px] font-semibold num leading-none">{v}</p><p className="text-[11.5px] text-muted mt-1">{l}</p></div>)}
          </div>
          {facts.milestones.length > 0 && (
            <p className="text-xs text-muted mb-4">Completed: {facts.milestones.map(({ m }) => m.title).join(' · ')}</p>
          )}
          <div className="space-y-4">
            {prompts.map((p) => (
              <label key={p.key} className="block">
                <span className="text-[13px] font-medium">{p.label}</span>
                <Textarea rows={2} value={answers[p.key] ?? ''} onChange={(e) => setAnswers({ ...answers, [p.key]: e.target.value })} className="mt-1 text-[13.5px]" />
              </label>
            ))}
          </div>
          <div className="flex justify-end gap-2 mt-4">
            {dirty && <Button size="sm" variant="ghost" onClick={() => setAnswers(existing?.answers ?? {})}>Discard</Button>}
            <Button size="sm" variant="primary" disabled={!dirty} onClick={save}>{existing ? 'Save changes' : 'Save reflection'}</Button>
          </div>
        </Card>

        <div className="space-y-6 min-w-0">
          {attention.length > 0 && (
            <Card title="Goals that may need attention">
              <ul className="space-y-2">{attention.map((g) => <li key={g.id}><Link to={`/vision/goals/${g.id}`} className="text-[13px] hover:underline">{g.title}</Link><p className="text-xs text-muted">Has milestones past their planned date</p></li>)}</ul>
            </Card>
          )}
          <Card title={kind === 'weekly' ? 'Past weekly reviews' : 'Past monthly reflections'}>
            {past.length === 0 ? <Empty compact icon={BookHeart} title="Nothing saved yet" body="Your reflections will collect here." /> : (
              <ul className="divide-y divide-line -my-2">
                {past.map((x) => (
                  <li key={x.id} className="py-2.5 flex items-start gap-2">
                    <button type="button" onClick={() => setPeriod(x.period)} className={cn('flex-1 min-w-0 text-left', x.period === period && 'text-primary')}>
                      <p className="text-[13.5px] font-medium">{range(kind, x.period).label}</p>
                      <p className="text-xs text-muted line-clamp-2">{Object.values(x.answers).filter(Boolean)[0] ?? 'No answers'}</p>
                    </button>
                    <Button size="icon-sm" variant="ghost" icon={Pencil} aria-label="Open reflection" onClick={() => setPeriod(x.period)} />
                    <Button size="icon-sm" variant="ghost" icon={Trash2} aria-label="Delete reflection" onClick={async () => { if (await confirm({ title: 'Delete this reflection?', body: range(kind, x.period).label, confirmLabel: 'Delete', danger: true })) { remove('reviews', x.id); toast('Reflection deleted'); } }} />
                  </li>
                ))}
              </ul>
            )}
          </Card>
          {goalRefl.length > 0 && (
            <Card title="Goal reflections">
              <ul className="space-y-3">
                {goalRefl.map((g) => (
                  <li key={g.id}>
                    <Link to={`/vision/goals/${g.id}`} className="text-[13px] font-medium hover:underline">{g.title}</Link>
                    <p className="text-xs text-muted line-clamp-2">{g.reflection.next ? `Next: ${g.reflection.next}` : g.reflection.working || g.reflection.difficult}</p>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}


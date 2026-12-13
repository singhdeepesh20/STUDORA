import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { format, subDays } from 'date-fns';
import { ArrowRight, Compass, DatabaseBackup, Flag, LayoutGrid, MoreHorizontal, Plus, Sparkles } from 'lucide-react';
import { useData } from '@/store/data';
import { allCategories, goalLinks, goalProgressInfo, isActiveGoal, milestoneOverdue, needsAttention, tokenColor } from '@/lib/vision';
import { isCounted } from '@/lib/metrics';
import { cn, fmtMinutes, fromDateStr, relDay, toDateStr, todayStr } from '@/lib/utils';
import { Button, Card, Empty, Menu } from '@/components/ui';
import { BoardCard, DaysLeft, GoalCard, NextSteps } from '@/components/vision/cards';
import { GoalEditor } from '@/components/vision/GoalEditor';
import { VisionHeader, VisionImage, goalColor, GoalProgress } from '@/components/vision/parts';
import { VisionDataModal } from '@/components/vision/VisionData';
import { BoardEditor } from '@/components/vision/BoardEditor';

export default function VisionHome() {
  const goals = useData((s) => s.goals);
  const boards = useData((s) => s.boards);
  const tasks = useData((s) => s.tasks);
  const habits = useData((s) => s.habits);
  const sessions = useData((s) => s.sessions);
  const nav = useNavigate();
  const [editor, setEditor] = useState(false);
  const [boardEditor, setBoardEditor] = useState(false);
  const [dataModal, setDataModal] = useState(false);

  const view = useMemo(() => {
    const active = goals.filter(isActiveGoal);
    const withInfo = goals.map((g) => ({ g, info: goalProgressInfo(g, goalLinks(g, tasks, habits, sessions)) }));
    const today = todayStr();
    const horizon = toDateStr(subDays(new Date(), -30));
    const upcoming = goals.filter((g) => g.status !== 'archived' && g.status !== 'completed')
      .flatMap((g) => g.milestones.filter((m) => !m.done && m.date && m.date <= horizon).map((m) => ({ g, m })))
      .sort((a, b) => a.m.date!.localeCompare(b.m.date!)).slice(0, 6);
    const goalTaskIds = new Set(tasks.filter((t) => t.goalId).map((t) => t.id));
    const since = toDateStr(subDays(new Date(), 29));
    const focusMin = sessions.filter((s) => s.taskId && goalTaskIds.has(s.taskId) && isCounted(s) && s.day >= since).reduce((a, s) => a + s.minutes, 0);
    const byCat = allCategories(goals).map((c) => ({ c, n: goals.filter((g) => g.category === c.id && g.status !== 'archived').length })).filter((x) => x.n > 0);
    return {
      active, upcoming, focusMin, byCat,
      completed: goals.filter((g) => g.status === 'completed').length,
      attention: withInfo.filter(({ g, info }) => needsAttention(g, info)).slice(0, 4),
      recent: [...goals].filter((g) => g.status !== 'archived').sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 4),
      deadlines: active.filter((g) => g.deadline && g.deadline >= today).sort((a, b) => a.deadline!.localeCompare(b.deadline!)).slice(0, 4),
      // 1 wide + 2 tiles fill a 4-column row exactly; a single goal spans the row.
      featured: [...active].sort((a, b) => (a.deadline ?? '9999').localeCompare(b.deadline ?? '9999')).slice(0, 3),
    };
  }, [goals, tasks, habits, sessions]);
  const maxCat = Math.max(1, ...view.byCat.map((x) => x.n));

  const actions = (
    <>
      <Menu trigger={(p) => <Button variant="ghost" size="icon" icon={MoreHorizontal} aria-label="Vision data options" {...p} />}
        items={[{ label: 'Export, import & storage', icon: DatabaseBackup, onClick: () => setDataModal(true) }]} />
      <Button icon={LayoutGrid} onClick={() => setBoardEditor(true)}>New board</Button>
      <Button variant="primary" icon={Plus} onClick={() => setEditor(true)}>New goal</Button>
    </>
  );

  return (
    <div>
      <VisionHeader title="Dream it. Plan it. Become it." subtitle="Turn what you want into milestones, habits and today’s next step." actions={actions} />

      {goals.length === 0 && boards.length === 0 ? (
        <div className="card overflow-hidden grid md:grid-cols-[1.1fr_1fr]">
          <div className="p-8 md:p-10 flex flex-col justify-center">
            <p className="eyebrow text-primary">Start here</p>
            <h2 className="text-[26px] leading-tight font-semibold tracking-[-0.02em] mt-2">What do you want your life to look like?</h2>
            <p className="text-[14px] text-muted mt-3 leading-relaxed max-w-md">Create a vision board for the big picture, then turn each dream into a goal with milestones — and connect it to the tasks and habits you already have.</p>
            <div className="flex flex-wrap gap-2 mt-6">
              <Button variant="primary" icon={Sparkles} onClick={() => setEditor(true)}>Create your first goal</Button>
              <Button icon={LayoutGrid} onClick={() => setBoardEditor(true)}>Start a vision board</Button>
            </div>
          </div>
          <div className="grid grid-cols-3 grid-rows-2 gap-1 h-64 md:h-auto min-h-[260px]">
            {['summit', 'sunrise', 'library', 'ocean', 'bloom', 'city'].map((a, i) => <VisionImage key={a} image={{ kind: 'art', ref: a, alt: '', x: 50, y: 50 }} rounded={false} className={cn(i === 0 && 'row-span-2')} />)}
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Ambitions */}
          {view.featured.length > 0 && (
            <section aria-label="Your ambitions" className={cn('grid gap-3', view.featured.length === 1 ? 'grid-cols-1' : view.featured.length === 2 ? 'grid-cols-2' : 'grid-cols-2 lg:grid-cols-4')}>
              {view.featured.map((g, i) => {
                const info = goalProgressInfo(g, goalLinks(g, tasks, habits, sessions));
                return (
                  <Link key={g.id} to={`/vision/goals/${g.id}`} className={cn('group relative rounded-2xl overflow-hidden min-h-[170px] lg:min-h-[200px] flex flex-col justify-end text-white', i === 0 && view.featured.length === 3 && 'col-span-2')}>
                    <VisionImage image={g.cover} className="absolute inset-0 transition-transform duration-reveal ease-out group-hover:scale-[1.04]" rounded={false} />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
                    <div className="relative p-4">
                      <p className="text-[11px] uppercase tracking-[0.14em] text-white/80">{relDayOr(g.deadline)}</p>
                      <h3 className={cn('font-semibold leading-snug mt-1 [text-shadow:0_1px_8px_rgb(0_0_0/.35)]', i === 0 ? 'text-[20px]' : 'text-[15px] line-clamp-2')} style={{ fontFamily: 'var(--font-display)' }}>{g.title}</h3>
                      <div className="flex items-center gap-2 mt-2.5">
                        <div className="h-1 flex-1 rounded-full bg-white/25 overflow-hidden"><div className="h-full rounded-full bg-white" style={{ width: `${info.empty ? 0 : info.value}%` }} /></div>
                        <span className="text-xs num font-medium">{info.empty ? '—' : `${info.value}%`}</span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </section>
          )}

          <p className="text-[13px] text-muted flex flex-wrap gap-x-4 gap-y-1">
            <span><b className="text-ink font-semibold num">{view.active.length}</b> active</span>
            <span><b className="text-ink font-semibold num">{view.completed}</b> completed</span>
            <span><b className="text-ink font-semibold num">{view.upcoming.length}</b> milestones in the next 30 days</span>
            <span><b className="text-ink font-semibold num">{fmtMinutes(view.focusMin)}</b> focused on goal tasks · 30 days</span>
          </p>

          <div className="grid lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] gap-6 items-start">
            <div className="space-y-6 min-w-0">
              <Card title="Your next step">
                <NextSteps goals={goals} limit={5} empty={<Empty compact icon={Compass} title="Nothing to suggest yet" body="Link tasks or add milestones to an active goal and your next step will appear here." />} />
              </Card>
              <Card title="Upcoming milestones" action={<Link to="/vision/milestones" className="text-xs text-muted hover:text-ink inline-flex items-center gap-1">All milestones<ArrowRight size={12} /></Link>}>
                {view.upcoming.length === 0 ? <p className="text-[13px] text-muted">No dated milestones in the next 30 days.</p> : (
                  <ul className="space-y-2.5">
                    {view.upcoming.map(({ g, m }) => (
                      <li key={m.id} className="flex items-center gap-3">
                        <Flag size={14} style={{ color: tokenColor(goalColor(g)) }} className="shrink-0" />
                        <div className="min-w-0 flex-1">
                          <p className="text-[13.5px] truncate">{m.title}</p>
                          <Link to={`/vision/goals/${g.id}`} className="text-xs text-muted hover:underline truncate block">{g.title}</Link>
                        </div>
                        <span className={cn('text-xs whitespace-nowrap', milestoneOverdue(m) ? 'text-warn' : 'text-muted')}>{milestoneOverdue(m) ? 'Past due · ' : ''}{format(fromDateStr(m.date!), 'd MMM')}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>
            <div className="space-y-6 min-w-0">
              {view.attention.length > 0 && (
                <Card title="Needs attention">
                  <ul className="space-y-3">
                    {view.attention.map(({ g, info }) => (
                      <li key={g.id}>
                        <Link to={`/vision/goals/${g.id}`} className="text-[13.5px] font-medium hover:underline">{g.title}</Link>
                        <p className="text-xs text-muted mt-0.5 mb-1.5">{attentionReason(g, info.value)}</p>
                        <GoalProgress info={info} color={goalColor(g)} compact />
                      </li>
                    ))}
                  </ul>
                </Card>
              )}
              <Card title="Important deadlines">
                {view.deadlines.length === 0 ? <p className="text-[13px] text-muted">No upcoming target dates.</p> : (
                  <ul className="space-y-2">
                    {view.deadlines.map((g) => (
                      <li key={g.id} className="flex items-center justify-between gap-3 text-[13px]">
                        <Link to={`/vision/goals/${g.id}`} className="truncate hover:underline">{g.title}</Link>
                        <DaysLeft date={g.deadline} className="text-xs whitespace-nowrap" />
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
              {view.byCat.length > 0 && (
                <Card title="Goals by category">
                  <ul className="space-y-2">
                    {view.byCat.map(({ c, n }) => (
                      <li key={c.id}>
                        <Link to={`/vision/goals?category=${encodeURIComponent(c.id)}`} className="flex items-center gap-3 text-[13px] group">
                          <span className="w-32 truncate text-muted group-hover:text-ink">{c.label}</span>
                          <span className="flex-1 h-1.5 rounded-full bg-sunken overflow-hidden"><span className="block h-full rounded-full" style={{ width: `${(n / maxCat) * 100}%`, background: tokenColor(c.color) }} /></span>
                          <span className="num w-5 text-right">{n}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </Card>
              )}
            </div>
          </div>

          {view.recent.length > 0 && (
            <section>
              <div className="flex items-center justify-between mb-3"><h2 className="text-[15px] font-semibold">Recently updated</h2><Link to="/vision/goals" className="text-xs text-muted hover:text-ink inline-flex items-center gap-1">All goals<ArrowRight size={12} /></Link></div>
              <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">{view.recent.map((g) => <GoalCard key={g.id} g={g} />)}</div>
            </section>
          )}
          {boards.some((b) => !b.archived) && (
            <section>
              <div className="flex items-center justify-between mb-3"><h2 className="text-[15px] font-semibold">Vision boards</h2><Link to="/vision/boards" className="text-xs text-muted hover:text-ink inline-flex items-center gap-1">All boards<ArrowRight size={12} /></Link></div>
              <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">{boards.filter((b) => !b.archived).slice(0, 3).map((b) => <BoardCard key={b.id} b={b} />)}</div>
            </section>
          )}
        </div>
      )}
      <GoalEditor open={editor} onClose={() => setEditor(false)} onSaved={(g) => nav(`/vision/goals/${g.id}`)} />
      <BoardEditor open={boardEditor} onClose={() => setBoardEditor(false)} onSaved={(b) => nav(`/vision/boards/${b.id}`)} />
      <VisionDataModal open={dataModal} onClose={() => setDataModal(false)} />
    </div>
  );
}

const relDayOr = (d: string | null) => (d ? `Target · ${relDay(d)}` : 'Open-ended');
function attentionReason(g: import('@/lib/types').Goal, value: number) {
  const od = g.milestones.filter(milestoneOverdue).length;
  if (od) return `${od} milestone${od === 1 ? ' is' : 's are'} past its date — adjust the date or plan a step`;
  if (g.deadline && g.deadline < todayStr()) return 'The target date has passed — extend it or mark the goal complete';
  if (g.deadline && value < 50) return `Target date ${relDay(g.deadline)}, ${value}% so far`;
  return 'No updates in three weeks';
}

import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, Search, Target } from 'lucide-react';
import type { Goal } from '@/lib/types';
import { useData } from '@/store/data';
import { allCategories, isActiveGoal, priorityRank } from '@/lib/vision';
import { todayStr } from '@/lib/utils';
import { Button, Empty, Segmented, Select } from '@/components/ui';
import { GoalCard } from '@/components/vision/cards';
import { GoalEditor } from '@/components/vision/GoalEditor';
import { VisionHeader } from '@/components/vision/parts';

type Filter = 'all' | 'active' | 'upcoming' | 'completed' | 'archived';
const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' }, { value: 'active', label: 'Active' }, { value: 'upcoming', label: 'Upcoming' },
  { value: 'completed', label: 'Completed' }, { value: 'archived', label: 'Archived' },
];
type Sort = 'target' | 'priority' | 'updated' | 'created';

export default function VisionGoals() {
  const goals = useData((s) => s.goals);
  const boards = useData((s) => s.boards);
  const [params, setParams] = useSearchParams();
  const filter = (params.get('filter') as Filter) || 'all';
  const category = params.get('category') ?? '';
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<Sort>('target');
  const [editor, setEditor] = useState(false);
  const nav = useNavigate();
  const setParam = (k: string, v: string) => { const p = new URLSearchParams(params); if (v && v !== 'all') p.set(k, v); else p.delete(k); setParams(p, { replace: true }); };
  const cats = useMemo(() => allCategories(goals, boards), [goals, boards]);

  const list = useMemo(() => {
    const today = todayStr();
    const ql = q.trim().toLowerCase();
    const keep = (g: Goal) => {
      if (category && g.category !== category) return false;
      if (ql && ![g.title, g.motivation, g.successCriteria, g.notes].some((x) => x.toLowerCase().includes(ql))) return false;
      switch (filter) {
        case 'active': return isActiveGoal(g);
        // Not started yet, or starting in the future.
        case 'upcoming': return g.status === 'not_started' || (!!g.startDate && g.startDate > today && g.status !== 'completed' && g.status !== 'archived');
        case 'completed': return g.status === 'completed';
        case 'archived': return g.status === 'archived';
        default: return g.status !== 'archived';
      }
    };
    const by: Record<Sort, (a: Goal, b: Goal) => number> = {
      target: (a, b) => (a.deadline ?? '9999').localeCompare(b.deadline ?? '9999'),
      priority: (a, b) => priorityRank[a.priority] - priorityRank[b.priority],
      updated: (a, b) => b.updatedAt.localeCompare(a.updatedAt),
      created: (a, b) => b.createdAt.localeCompare(a.createdAt),
    };
    return goals.filter(keep).sort((a, b) => Number(a.status === 'completed') - Number(b.status === 'completed') || by[sort](a, b));
  }, [goals, filter, category, q, sort]);

  const counts = { active: goals.filter(isActiveGoal).length, completed: goals.filter((g) => g.status === 'completed').length };
  return (
    <div>
      <VisionHeader title="My Goals" subtitle={goals.length ? `${counts.active} active · ${counts.completed} completed` : 'Your long-term ambitions, broken into steps'}
        actions={<Button variant="primary" icon={Plus} onClick={() => setEditor(true)}>New goal</Button>} />
      {goals.length === 0 ? (
        <div className="card"><Empty icon={Target} title="No goals yet" body="Start with a template — career, academic, fitness or personal — and make it yours." action={<Button variant="primary" icon={Plus} onClick={() => setEditor(true)}>Create a goal</Button>} /></div>
      ) : (
        <>
          <div className="flex flex-col lg:flex-row lg:items-center gap-2 mb-5">
            <Segmented size="sm" value={filter} onChange={(v) => setParam('filter', v)} options={FILTERS} className="max-w-full overflow-x-auto" />
            <div className="flex gap-2 lg:ml-auto">
              <Select className="h-8 w-auto text-[13px]" value={category} onChange={(e) => setParam('category', e.target.value)} aria-label="Filter by category">
                <option value="">All categories</option>
                {cats.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </Select>
              <Select className="h-8 w-auto text-[13px]" value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort goals">
                <option value="target">Target date</option><option value="priority">Priority</option><option value="updated">Recently updated</option><option value="created">Newest</option>
              </Select>
              <div className="relative flex-1 lg:w-52 lg:flex-none">
                <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
                <input className="input h-8 pl-8 text-[13px]" placeholder="Search goals" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search goals" />
              </div>
            </div>
          </div>
          {list.length === 0 ? <div className="card"><Empty compact icon={Target} title="No goals match" body="Try another filter or category." /></div> : (
            <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">{list.map((g) => <GoalCard key={g.id} g={g} />)}</div>
          )}
        </>
      )}
      <GoalEditor open={editor} onClose={() => setEditor(false)} defaults={{ category: category || undefined }} onSaved={(g) => nav(`/vision/goals/${g.id}`)} />
    </div>
  );
}

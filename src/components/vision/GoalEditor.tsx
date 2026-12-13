import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowUp, ArrowDown, ImagePlus, Lightbulb, Plus, Sparkles, X } from 'lucide-react';
import type { Goal, ImageRef, Priority, ProgressMode } from '@/lib/types';
import { useData } from '@/store/data';
import { toast } from '@/store/ui';
import { createGoalTask, updateGoal } from '@/store/vision';
import {
  GOAL_TEMPLATES, PLANNING_PROMPTS, PROGRESS_MODES, VISION_CATEGORIES, allCategories, areaFor, artRef, categoryMeta, goalHints,
  newGoal, newMilestone, tokenColor, type GoalTemplate,
} from '@/lib/vision';
import { cn, todayStr } from '@/lib/utils';
import { Button, Field, Input, Modal, Select, Textarea } from '../ui';
import { ImagePicker, VisionImage } from './parts';

interface MsDraft { id: string; title: string; date: string }
interface Draft {
  title: string; category: string; customCategory: string; motivation: string; successCriteria: string; description: string;
  startDate: string; deadline: string; priority: Priority; progressMode: ProgressMode; cover: ImageRef | null; boardId: string;
  milestones: MsDraft[]; firstStep: string; addFirstStep: boolean;
}
const blank = (category = 'career', boardId = ''): Draft => ({
  title: '', category, customCategory: '', motivation: '', successCriteria: '', description: '', startDate: todayStr(), deadline: '',
  priority: 'medium', progressMode: 'milestones', cover: null, boardId, milestones: [], firstStep: '', addFirstStep: false,
});
const ms = (title = '', date = ''): MsDraft => ({ id: Math.random().toString(36).slice(2), title, date });

export function GoalEditor({ open, onClose, goal, defaults, onSaved }: {
  open: boolean; onClose: () => void; goal?: Goal; defaults?: { category?: string; boardId?: string }; onSaved?: (g: Goal) => void;
}) {
  const goals = useData((s) => s.goals);
  const boards = useData((s) => s.boards);
  const add = useData((s) => s.add);
  const [step, setStep] = useState<'template' | 'form'>('template');
  const [d, setD] = useState<Draft>(blank());
  const [err, setErr] = useState('');
  const [picker, setPicker] = useState(false);
  const [tplCat, setTplCat] = useState('all');
  const cats = useMemo(() => allCategories(goals, boards), [goals, boards]);

  useEffect(() => {
    if (!open) return;
    setErr('');
    if (goal) {
      const preset = VISION_CATEGORIES.some((c) => c.id === goal.category);
      setD({
        ...blank(), title: goal.title, category: preset ? goal.category : '__custom', customCategory: preset ? '' : goal.category, motivation: goal.motivation,
        successCriteria: goal.successCriteria, description: goal.description, startDate: goal.startDate ?? '', deadline: goal.deadline ?? '', priority: goal.priority,
        progressMode: goal.progressMode, cover: goal.cover, boardId: goal.boardId ?? '',
      });
      setStep('form');
    } else {
      setD(blank(defaults?.category ?? 'career', defaults?.boardId ?? ''));
      setStep('template');
    }
  }, [open, goal]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (p: Partial<Draft>) => { setD((x) => ({ ...x, ...p })); setErr(''); };
  const useTemplate = (t: GoalTemplate | null) => {
    if (t) set({ title: t.title, category: t.category, motivation: t.motivation, successCriteria: t.success, progressMode: t.mode, milestones: t.milestones.map((m) => ms(m)) });
    setStep('form');
  };
  const category = d.category === '__custom' ? d.customCategory.trim() : d.category;
  const hints = goalHints({ title: d.title, successCriteria: d.successCriteria, deadline: d.deadline, milestones: d.milestones.map((m) => m.title) });

  const save = () => {
    if (!d.title.trim()) return setErr('Name your goal.');
    if (!category) return setErr('Choose or type a category.');
    if (d.deadline && d.startDate && d.deadline < d.startDate) return setErr('The target date is before the start date.');
    const base = {
      title: d.title.trim().slice(0, 200), category: category.slice(0, 40), area: areaFor(category), motivation: d.motivation.trim(), successCriteria: d.successCriteria.trim(),
      description: d.description.trim(), startDate: d.startDate || null, deadline: d.deadline || null, priority: d.priority, progressMode: d.progressMode, cover: d.cover,
      boardId: d.boardId || null,
    };
    if (goal) {
      updateGoal(goal.id, base, { kind: 'edit', text: 'Goal details updated' });
      onSaved?.({ ...goal, ...base });
      toast('Goal updated', { tone: 'success' });
    } else {
      const g = newGoal({
        ...base, cover: d.cover ?? artRef(categoryMeta(category).art, categoryMeta(category).label),
        milestones: d.milestones.filter((m) => m.title.trim()).map((m) => newMilestone({ title: m.title.trim().slice(0, 200), date: m.date || null })),
      });
      add('goals', g);
      if (d.addFirstStep && d.firstStep.trim()) createGoalTask(g.id, d.firstStep, { milestoneId: g.milestones[0]?.id ?? null, myDay: todayStr() });
      toast(d.addFirstStep && d.firstStep.trim() ? 'Goal created — first step added to today' : 'Goal created', { tone: 'success' });
      onSaved?.(g);
    }
    onClose();
  };

  const tpls = GOAL_TEMPLATES.filter((t) => tplCat === 'all' || t.category === tplCat);
  return (
    <>
      <Modal open={open} onClose={onClose} size="lg"
        title={goal ? 'Edit goal' : step === 'template' ? 'New goal' : 'Plan your goal'}
        description={!goal && step === 'template' ? 'Start from a template you can change, or from a blank page.' : undefined}
        footer={step === 'form' ? <>
          {!goal && <Button variant="ghost" icon={ArrowLeft} className="mr-auto" onClick={() => setStep('template')}>Templates</Button>}
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={save}>{goal ? 'Save changes' : 'Create goal'}</Button>
        </> : <Button onClick={onClose}>Cancel</Button>}>
        {step === 'template' ? (
          <div className="space-y-4">
            <button type="button" onClick={() => useTemplate(null)}
              className="w-full flex items-center gap-3 p-4 rounded-xl border border-dashed border-line hover:border-primary/50 hover:bg-hover-surface text-left transition-colors">
              <span className="h-9 w-9 rounded-lg bg-soft text-primary flex items-center justify-center"><Plus size={18} /></span>
              <span><span className="block text-[14px] font-medium">Start from scratch</span><span className="text-xs text-muted">Guided questions help you shape it.</span></span>
            </button>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Template categories">
              {[{ id: 'all', label: 'All' }, ...VISION_CATEGORIES.filter((c) => GOAL_TEMPLATES.some((t) => t.category === c.id))].map((c) => (
                <button key={c.id} type="button" onClick={() => setTplCat(c.id)} aria-pressed={tplCat === c.id}
                  className={cn('h-7 px-2.5 rounded-full text-xs border transition-colors', tplCat === c.id ? 'bg-soft border-primary/40 text-primary font-medium' : 'border-line text-muted hover:text-ink')}>{c.label}</button>
              ))}
            </div>
            <div className="grid sm:grid-cols-2 gap-2">
              {tpls.map((t) => (
                <button key={t.id} type="button" onClick={() => useTemplate(t)}
                  className="group flex gap-3 p-3 rounded-xl border border-line hover:border-primary/40 hover:-translate-y-px hover:shadow-card text-left transition-[transform,border-color,box-shadow] duration-btn">
                  <div className="h-12 w-14 rounded-lg overflow-hidden shrink-0"><VisionImage image={artRef(categoryMeta(t.category).art)} className="h-full w-full" /></div>
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-medium">{t.title}</p>
                    <p className="text-xs text-muted mt-0.5">{categoryMeta(t.category).label} · {t.milestones.length} milestones</p>
                  </div>
                </button>
              ))}
            </div>
            <p className="text-xs text-muted">Templates only fill in the form. Nothing is added to your planner unless you choose to.</p>
          </div>
        ) : (
          <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); save(); }}>
            <div className="flex gap-4 items-start">
              <button type="button" onClick={() => setPicker(true)} aria-label="Choose cover image"
                className="group relative h-[86px] w-[110px] rounded-xl overflow-hidden border border-line shrink-0">
                <VisionImage image={d.cover ?? artRef(categoryMeta(category).art)} className="h-full w-full" />
                <span className="absolute inset-0 flex items-center justify-center bg-black/0 group-hover:bg-black/35 transition-colors">
                  <ImagePlus size={18} className="text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                </span>
              </button>
              <div className="flex-1 min-w-0">
                <Field label={PLANNING_PROMPTS[0].q} error={err}>
                  {(id) => <Input id={id} data-autofocus value={d.title} maxLength={200} onChange={(e) => set({ title: e.target.value })} placeholder="e.g. Become an AI engineer" />}
                </Field>
              </div>
            </div>
            <div className="grid sm:grid-cols-3 gap-3">
              <Field label="Category">{(id) => (
                <Select id={id} value={d.category} onChange={(e) => set({ category: e.target.value })}>
                  {cats.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                  <option value="__custom">Custom…</option>
                </Select>
              )}</Field>
              {d.category === '__custom'
                ? <Field label="Custom category">{(id) => <Input id={id} value={d.customCategory} maxLength={40} onChange={(e) => set({ customCategory: e.target.value })} placeholder="e.g. Music" />}</Field>
                : <Field label="Priority">{(id) => <Select id={id} value={d.priority} onChange={(e) => set({ priority: e.target.value as Priority })}>{(['low', 'medium', 'high', 'urgent'] as const).map((p) => <option key={p} value={p}>{p[0].toUpperCase() + p.slice(1)}</option>)}</Select>}</Field>}
              <Field label="Vision board">{(id) => (
                <Select id={id} value={d.boardId} onChange={(e) => set({ boardId: e.target.value })}>
                  <option value="">None</option>
                  {boards.filter((b) => !b.archived).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </Select>
              )}</Field>
            </div>
            <Field label={PLANNING_PROMPTS[1].q}>{(id) => <Textarea id={id} rows={2} value={d.motivation} onChange={(e) => set({ motivation: e.target.value })} placeholder="The reason you’ll come back to on hard days" />}</Field>
            <Field label={PLANNING_PROMPTS[2].q}>{(id) => <Textarea id={id} rows={2} value={d.successCriteria} onChange={(e) => set({ successCriteria: e.target.value })} placeholder="Something you could check off — e.g. “An offer letter for a role I want”" />}</Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Start date">{(id) => <Input id={id} type="date" value={d.startDate} onChange={(e) => set({ startDate: e.target.value })} />}</Field>
              <Field label={PLANNING_PROMPTS[3].q.replace('When do I want to achieve it?', 'Target date')}>{(id) => <Input id={id} type="date" value={d.deadline} min={d.startDate || undefined} onChange={(e) => set({ deadline: e.target.value })} />}</Field>
            </div>

            {!goal && (
              <div>
                <p className="text-[13px] font-medium mb-1.5">{PLANNING_PROMPTS[4].q}</p>
                <ol className="space-y-1.5">
                  {d.milestones.map((m, i) => (
                    <li key={m.id} className="flex items-center gap-1.5">
                      <span className="w-5 text-xs text-muted num text-right shrink-0">{i + 1}</span>
                      <Input value={m.title} aria-label={`Milestone ${i + 1}`} maxLength={200} className="h-8 text-[13px]" onChange={(e) => set({ milestones: d.milestones.map((x) => (x.id === m.id ? { ...x, title: e.target.value } : x)) })} />
                      <Input type="date" value={m.date} aria-label={`Milestone ${i + 1} due date`} className="h-8 text-[13px] w-[138px] shrink-0" onChange={(e) => set({ milestones: d.milestones.map((x) => (x.id === m.id ? { ...x, date: e.target.value } : x)) })} />
                      <Button type="button" size="icon-sm" variant="ghost" icon={ArrowUp} aria-label="Move up" disabled={i === 0} onClick={() => { const l = [...d.milestones]; [l[i - 1], l[i]] = [l[i], l[i - 1]]; set({ milestones: l }); }} />
                      <Button type="button" size="icon-sm" variant="ghost" icon={ArrowDown} aria-label="Move down" disabled={i === d.milestones.length - 1} onClick={() => { const l = [...d.milestones]; [l[i + 1], l[i]] = [l[i], l[i + 1]]; set({ milestones: l }); }} />
                      <Button type="button" size="icon-sm" variant="ghost" icon={X} aria-label="Remove milestone" onClick={() => set({ milestones: d.milestones.filter((x) => x.id !== m.id) })} />
                    </li>
                  ))}
                </ol>
                <Button type="button" size="sm" variant="ghost" icon={Plus} className="mt-1.5" onClick={() => set({ milestones: [...d.milestones, ms()] })}>Add milestone</Button>
              </div>
            )}

            <Field label="How should progress be measured?">{(id) => (
              <div id={id} role="radiogroup" className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {PROGRESS_MODES.map((m) => (
                  <button key={m.value} type="button" role="radio" aria-checked={d.progressMode === m.value} onClick={() => set({ progressMode: m.value })}
                    className={cn('p-2.5 rounded-lg border text-left transition-colors', d.progressMode === m.value ? 'border-primary/50 bg-soft' : 'border-line hover:bg-hover-surface')}>
                    <span className={cn('block text-[13px] font-medium', d.progressMode === m.value && 'text-primary')}>{m.label}</span>
                    <span className="block text-[11px] text-muted leading-snug mt-0.5">{m.hint}</span>
                  </button>
                ))}
              </div>
            )}</Field>

            {!goal && (
              <div className="rounded-xl border border-line p-3.5 space-y-2.5">
                <Field label={PLANNING_PROMPTS[5].q}>{(id) => <Input id={id} value={d.firstStep} maxLength={200} onChange={(e) => set({ firstStep: e.target.value })} placeholder="One small action — e.g. “Shortlist 5 companies”" />}</Field>
                <label className="flex items-center gap-2 text-[13px] cursor-pointer">
                  <input type="checkbox" checked={d.addFirstStep} disabled={!d.firstStep.trim()} onChange={(e) => set({ addFirstStep: e.target.checked })} className="accent-[rgb(var(--primary))] h-4 w-4" />
                  Add it to today’s plan as a task
                </label>
              </div>
            )}
            {goal && <Field label="Notes">{(id) => <Textarea id={id} rows={2} value={d.description} onChange={(e) => set({ description: e.target.value })} placeholder="Optional" />}</Field>}

            {hints.length > 0 && (
              <div className="rounded-xl bg-sunken/60 p-3.5">
                <p className="text-xs font-medium flex items-center gap-1.5 mb-1.5"><Lightbulb size={13} className="text-warn" />Make it sharper</p>
                <ul className="space-y-1">{hints.map((h) => <li key={h} className="text-xs text-muted flex gap-1.5"><Sparkles size={11} className="mt-0.5 shrink-0" style={{ color: tokenColor('primary') }} />{h}</li>)}</ul>
              </div>
            )}
            <button type="submit" className="hidden" />
          </form>
        )}
      </Modal>
      <ImagePicker open={picker} onClose={() => setPicker(false)} value={d.cover} onChange={(v) => set({ cover: v })} title="Goal cover" />
    </>
  );
}

import { useEffect, useMemo, useState } from 'react';
import { ImagePlus } from 'lucide-react';
import type { BoardLayout, ImageRef, VisionBoard } from '@/lib/types';
import { useData } from '@/store/data';
import { toast } from '@/store/ui';
import { updateBoard } from '@/store/vision';
import { BOARD_COLORS, allCategories, artRef, newBoard, tokenColor } from '@/lib/vision';
import { cn } from '@/lib/utils';
import { Button, Field, Input, Modal, Textarea } from '../ui';
import { ImagePicker, VisionImage } from './parts';

const STARTERS = ['My Dream Life', 'Career & Future', 'Academic Success', 'Health & Fitness', 'Personal Growth', 'Financial Goals', 'Travel & Experiences'];
const LAYOUTS: { value: BoardLayout; label: string; hint: string }[] = [
  { value: 'collage', label: 'Collage', hint: 'Mixed sizes, tightly packed' },
  { value: 'columns', label: 'Masonry', hint: 'Flowing columns' },
  { value: 'grid', label: 'Grid', hint: 'Even tiles' },
];

export function BoardEditor({ open, onClose, board, onSaved }: { open: boolean; onClose: () => void; board?: VisionBoard; onSaved?: (b: VisionBoard) => void }) {
  const goals = useData((s) => s.goals);
  const boards = useData((s) => s.boards);
  const add = useData((s) => s.add);
  const cats = useMemo(() => allCategories(goals, boards), [goals, boards]);
  const [d, setD] = useState({ name: '', description: '', color: 'primary', layout: 'collage' as BoardLayout, categories: [] as string[], cover: null as ImageRef | null });
  const [err, setErr] = useState('');
  const [picker, setPicker] = useState(false);
  useEffect(() => {
    if (!open) return;
    setErr('');
    setD(board ? { name: board.name, description: board.description, color: board.color, layout: board.layout, categories: board.categories, cover: board.cover }
      : { name: '', description: '', color: 'primary', layout: 'collage', categories: [], cover: null });
  }, [open, board]);
  const save = () => {
    if (!d.name.trim()) return setErr('Give your board a name.');
    const base = { ...d, name: d.name.trim().slice(0, 120), description: d.description.trim().slice(0, 1000) };
    if (board) { updateBoard(board.id, base); onSaved?.({ ...board, ...base }); toast('Board updated', { tone: 'success' }); }
    else { const b = newBoard(base); add('boards', b); onSaved?.(b); toast('Board created', { tone: 'success' }); }
    onClose();
  };
  return (
    <>
      <Modal open={open} onClose={onClose} title={board ? 'Board settings' : 'New vision board'} size="lg"
        footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" onClick={save}>{board ? 'Save' : 'Create board'}</Button></>}>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save(); }}>
          <div className="flex gap-4 items-start">
            <button type="button" onClick={() => setPicker(true)} aria-label="Choose cover image" className="group relative h-[86px] w-[120px] rounded-xl overflow-hidden border border-line shrink-0">
              <VisionImage image={d.cover ?? artRef('horizon')} className="h-full w-full" />
              <span className="absolute inset-0 flex items-center justify-center bg-black/0 group-hover:bg-black/35 transition-colors"><ImagePlus size={18} className="text-white opacity-0 group-hover:opacity-100" /></span>
            </button>
            <div className="flex-1 min-w-0 space-y-2">
              <Field label="Name" error={err}>{(id) => <Input id={id} data-autofocus value={d.name} maxLength={120} onChange={(e) => { setD({ ...d, name: e.target.value }); setErr(''); }} placeholder="e.g. My Dream Life" />}</Field>
              {!board && !d.name && (
                <div className="flex flex-wrap gap-1.5">
                  {STARTERS.map((s) => <button key={s} type="button" onClick={() => setD({ ...d, name: s })} className="h-6 px-2 rounded-full border border-line text-[11.5px] text-muted hover:text-ink hover:bg-hover-surface">{s}</button>)}
                </div>
              )}
            </div>
          </div>
          <Field label="Description">{(id) => <Textarea id={id} rows={2} value={d.description} onChange={(e) => setD({ ...d, description: e.target.value })} placeholder="What does this board represent?" />}</Field>
          <Field label="Colour">{() => (
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Board colour">
              {BOARD_COLORS.map((c) => (
                <button key={c} type="button" role="radio" aria-checked={d.color === c} aria-label={c} onClick={() => setD({ ...d, color: c })}
                  className={cn('h-7 w-7 rounded-full transition-transform hover:scale-110', d.color === c && 'ring-2 ring-offset-2 ring-offset-modal')}
                  style={{ background: tokenColor(c), ['--tw-ring-color' as string]: tokenColor(c) }} />
              ))}
            </div>
          )}</Field>
          <Field label="Layout">{() => (
            <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Layout">
              {LAYOUTS.map((l) => (
                <button key={l.value} type="button" role="radio" aria-checked={d.layout === l.value} onClick={() => setD({ ...d, layout: l.value })}
                  className={cn('p-2.5 rounded-lg border text-left', d.layout === l.value ? 'border-primary/50 bg-soft' : 'border-line hover:bg-hover-surface')}>
                  <span className={cn('block text-[13px] font-medium', d.layout === l.value && 'text-primary')}>{l.label}</span>
                  <span className="block text-[11px] text-muted mt-0.5">{l.hint}</span>
                </button>
              ))}
            </div>
          )}</Field>
          <Field label="Categories">{() => (
            <div className="flex flex-wrap gap-1.5">
              {cats.map((c) => {
                const on = d.categories.includes(c.id);
                return (
                  <button key={c.id} type="button" aria-pressed={on} onClick={() => setD({ ...d, categories: on ? d.categories.filter((x) => x !== c.id) : [...d.categories, c.id] })}
                    className={cn('h-7 px-2.5 rounded-full border text-xs inline-flex items-center gap-1.5 transition-colors', on ? 'border-primary/40 bg-soft text-primary font-medium' : 'border-line text-muted hover:text-ink')}>
                    <span className="h-1.5 w-1.5 rounded-full" style={{ background: tokenColor(c.color) }} />{c.label}
                  </button>
                );
              })}
            </div>
          )}</Field>
          <button type="submit" className="hidden" />
        </form>
      </Modal>
      <ImagePicker open={picker} onClose={() => setPicker(false)} value={d.cover} onChange={(v) => setD({ ...d, cover: v })} title="Board cover" />
    </>
  );
}

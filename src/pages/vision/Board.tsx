import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { format } from 'date-fns';
import {
  Archive, ArrowLeft, ArrowLeftRight, ArrowRight, Bell, Copy, Expand, Flag, Image as ImageIcon, LayoutGrid, MoreHorizontal, Pencil, Pin, PinOff,
  Plus, Quote, RotateCcw, Settings2, Shrink, Sparkles, StickyNote, Target, Trash2,
} from 'lucide-react';
import type { BoardItem, BoardItemSize, BoardItemType, Goal, VisionBoard } from '@/lib/types';
import { useData } from '@/store/data';
import { confirm, toast } from '@/store/ui';
import { deleteBoard, duplicateBoard, setItems, toggleMilestone, updateBoard } from '@/store/vision';
import { goalLinks, goalProgressInfo, newItem, tokenColor, whenLabel } from '@/lib/vision';
import { scheduleAssetCleanup } from '@/lib/assets';
import { cn, fromDateStr } from '@/lib/utils';
import { Button, Checkbox, Empty, Field, Input, Menu, Modal, Select, Textarea, buttonClass } from '@/components/ui';
import { BoardEditor } from '@/components/vision/BoardEditor';
import { DaysLeft } from '@/components/vision/cards';
import { CategoryChip, ImagePicker, VisionImage, goalColor } from '@/components/vision/parts';
import { GoalEditor } from '@/components/vision/GoalEditor';

const TYPES: { type: BoardItemType; label: string; icon: typeof ImageIcon }[] = [
  { type: 'image', label: 'Image', icon: ImageIcon },
  { type: 'affirmation', label: 'Affirmation', icon: Sparkles },
  { type: 'quote', label: 'Quote', icon: Quote },
  { type: 'note', label: 'Note', icon: StickyNote },
  { type: 'goal', label: 'Goal card', icon: Target },
  { type: 'milestone', label: 'Milestone', icon: Flag },
  { type: 'reminder', label: 'Reminder', icon: Bell },
];
const SIZES: { value: BoardItemSize; label: string }[] = [{ value: 's', label: 'Small' }, { value: 'm', label: 'Tall' }, { value: 'w', label: 'Wide' }, { value: 'l', label: 'Large' }];

export default function BoardPage() {
  const { id } = useParams();
  const b = useData((s) => s.boards.find((x) => x.id === id));
  const nav = useNavigate();
  if (!b) return <div className="card"><Empty icon={LayoutGrid} title="Board not found" body="It may have been deleted." action={<Link to="/vision/boards" className={buttonClass('secondary')}>All boards</Link>} /></div>;
  return <BoardCanvas b={b} onGone={() => nav('/vision/boards')} />;
}

function BoardCanvas({ b, onGone }: { b: VisionBoard; onGone: () => void }) {
  const [settings, setSettings] = useState(false);
  const [edit, setEdit] = useState<{ item: BoardItem; isNew: boolean } | null>(null);
  const [full, setFull] = useState(false);
  const [newGoal, setNewGoal] = useState(false);
  const ordered = useMemo(() => [...b.items.filter((i) => i.pinned), ...b.items.filter((i) => !i.pinned)], [b.items]);

  useEffect(() => {
    if (!full) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setFull(false); };
    document.addEventListener('keydown', k);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', k); document.body.style.overflow = ''; };
  }, [full]);

  const move = (itemId: string, dir: -1 | 1) => setItems(b.id, (items) => {
    const seq = [...items.filter((i) => i.pinned), ...items.filter((i) => !i.pinned)];
    const i = seq.findIndex((x) => x.id === itemId), j = i + dir;
    if (i < 0 || j < 0 || j >= seq.length || seq[i].pinned !== seq[j].pinned) return items;
    [seq[i], seq[j]] = [seq[j], seq[i]];
    return seq;
  });
  const dropBefore = (dragId: string, targetId: string) => {
    if (dragId === targetId) return;
    setItems(b.id, (items) => {
      const seq = [...items.filter((i) => i.pinned), ...items.filter((i) => !i.pinned)];
      const from = seq.findIndex((x) => x.id === dragId), to = seq.findIndex((x) => x.id === targetId);
      if (from < 0 || to < 0) return items;
      const pinned = seq[to].pinned; // dropping into the pinned group pins it, and vice versa
      const [it] = seq.splice(from, 1);
      seq.splice(seq.findIndex((x) => x.id === targetId) + (from < to ? 1 : 0), 0, { ...it, pinned });
      return seq;
    });
  };
  const remove = (it: BoardItem) => {
    const idx = b.items.findIndex((x) => x.id === it.id);
    setItems(b.id, (items) => items.filter((x) => x.id !== it.id));
    toast('Removed from board', { action: { label: 'Undo', run: () => setItems(b.id, (items) => { const l = [...items]; l.splice(idx, 0, it); return l; }) } });
    scheduleAssetCleanup();
  };
  const addType = (type: BoardItemType) => setEdit({ item: newItem(type), isNew: true });

  const canvas = (
    <BoardGrid board={b} items={ordered} onEdit={(item) => setEdit({ item, isNew: false })} onMove={move} onDrop={dropBefore} onRemove={remove}
      onPin={(it) => setItems(b.id, (items) => items.map((x) => (x.id === it.id ? { ...x, pinned: !x.pinned } : x)))}
      onSize={(it, size) => setItems(b.id, (items) => items.map((x) => (x.id === it.id ? { ...x, size } : x)))} />
  );
  const addMenu = (
    <Menu align="right" trigger={(p) => <Button variant="primary" icon={Plus} {...p}>Add</Button>}
      items={TYPES.map((t) => ({ label: t.label, icon: t.icon, onClick: () => addType(t.type) }))} />
  );

  return (
    <div>
      <Link to="/vision/boards" className="inline-flex items-center gap-1.5 text-[13px] text-muted hover:text-ink mb-3"><ArrowLeft size={14} />Vision Boards</Link>
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div className="min-w-0 flex gap-4 items-center">
          <span className="w-1.5 self-stretch rounded-full shrink-0" style={{ background: tokenColor(b.color) }} />
          <div className="min-w-0">
            <h1 className="text-[26px] leading-tight font-semibold tracking-[-0.02em]" style={{ fontFamily: 'var(--font-display)' }}>{b.name}</h1>
            {b.description && <p className="text-[13.5px] text-muted mt-1">{b.description}</p>}
            {b.categories.length > 0 && <div className="flex flex-wrap gap-x-3 gap-y-1 mt-2">{b.categories.map((c) => <CategoryChip key={c} category={c} />)}</div>}
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button variant="ghost" icon={Expand} onClick={() => setFull(true)}>Full screen</Button>
          <Button variant="ghost" size="icon" icon={Settings2} aria-label="Board settings" onClick={() => setSettings(true)} />
          <Menu trigger={(p) => <Button variant="ghost" size="icon" icon={MoreHorizontal} aria-label="More board actions" {...p} />} items={[
            { label: 'Duplicate', icon: Copy, onClick: () => { const c = duplicateBoard(b.id); if (c) toast('Board duplicated', { tone: 'success' }); } },
            b.archived ? { label: 'Restore', icon: RotateCcw, onClick: () => updateBoard(b.id, { archived: false }) } : { label: 'Archive', icon: Archive, onClick: () => { updateBoard(b.id, { archived: true }); toast('Board archived'); } },
            'sep',
            { label: 'Delete board', icon: Trash2, danger: true, onClick: async () => { if (await confirm({ title: 'Delete this board?', body: `“${b.name}” and its cards will be deleted. Your goals are kept.`, confirmLabel: 'Delete', danger: true })) { deleteBoard(b.id); onGone(); } } },
          ]} />
          {addMenu}
        </div>
      </header>
      {b.archived && <p className="mb-4 text-[13px] text-muted rounded-lg bg-sunken/60 px-3 py-2">This board is archived. <button className="text-primary hover:underline" onClick={() => updateBoard(b.id, { archived: false })}>Restore it</button></p>}

      {b.items.length === 0 ? (
        <div className="card">
          <Empty icon={Sparkles} title="An empty canvas" body="Add an image from the gallery, a line that keeps you going, or the goals that make this vision real." action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button icon={ImageIcon} onClick={() => addType('image')}>Image</Button>
              <Button icon={Sparkles} onClick={() => addType('affirmation')}>Affirmation</Button>
              <Button icon={Target} onClick={() => addType('goal')}>Goal</Button>
            </div>} />
        </div>
      ) : canvas}

      {full && createPortal(
        <div className="fixed inset-0 z-50 bg-bg overflow-y-auto animate-fade-in" role="dialog" aria-modal="true" aria-label={`${b.name}, full screen`}>
          <div className="max-w-[1500px] mx-auto px-4 sm:px-8 py-6 sm:py-10">
            <div className="flex items-start justify-between gap-4 mb-8">
              <div>
                <p className="eyebrow text-primary tracking-[0.16em]">Vision board</p>
                <h2 className="text-[32px] sm:text-[40px] leading-tight font-semibold tracking-[-0.02em] mt-1" style={{ fontFamily: 'var(--font-display)' }}>{b.name}</h2>
                {b.description && <p className="text-[15px] text-muted mt-2 max-w-2xl">{b.description}</p>}
              </div>
              <Button icon={Shrink} onClick={() => setFull(false)} data-autofocus>Exit</Button>
            </div>
            <BoardGrid board={b} items={ordered} readOnly />
          </div>
        </div>, document.body)}

      <BoardEditor open={settings} onClose={() => setSettings(false)} board={b} />
      <ItemEditor board={b} state={edit} onClose={() => setEdit(null)} onCreateGoal={() => setNewGoal(true)} />
      <GoalEditor open={newGoal} onClose={() => setNewGoal(false)} defaults={{ boardId: b.id, category: b.categories[0] }}
        onSaved={(g) => { setItems(b.id, (items) => [...items, newItem('goal', { goalId: g.id })]); setEdit(null); }} />
    </div>
  );
}

/* Layout ----------------------------------------------------------------- */

const COLLAGE: Record<BoardItemSize, string> = { s: 'col-span-1 row-span-2', m: 'col-span-1 row-span-3', w: 'col-span-2 row-span-2', l: 'col-span-2 row-span-3' };
const COLUMN_ASPECT: Record<BoardItemSize, string> = { s: 'aspect-[4/3]', m: 'aspect-[3/4]', w: 'aspect-[16/10]', l: 'aspect-square' };

function BoardGrid({ board, items, readOnly, onEdit, onMove, onDrop, onRemove, onPin, onSize }: {
  board: VisionBoard; items: BoardItem[]; readOnly?: boolean;
  onEdit?: (i: BoardItem) => void; onMove?: (id: string, d: -1 | 1) => void; onDrop?: (dragId: string, targetId: string) => void;
  onRemove?: (i: BoardItem) => void; onPin?: (i: BoardItem) => void; onSize?: (i: BoardItem, s: BoardItemSize) => void;
}) {
  const drag = useRef<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const L = board.layout;
  return (
    <div className={cn(
      L === 'collage' && 'grid grid-cols-2 md:grid-cols-4 xl:grid-cols-5 auto-rows-[92px] sm:auto-rows-[104px] grid-flow-row-dense gap-3 sm:gap-4',
      L === 'columns' && 'columns-2 md:columns-3 xl:columns-4 gap-3 sm:gap-4 [&>*]:mb-3 sm:[&>*]:mb-4',
      L === 'grid' && 'grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4',
    )}>
      {items.map((it, idx) => (
        <div key={it.id}
          draggable={!readOnly}
          onDragStart={(e) => { drag.current = it.id; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', it.id); }}
          onDragOver={(e) => { if (drag.current && drag.current !== it.id) { e.preventDefault(); setOver(it.id); } }}
          onDragLeave={() => setOver((o) => (o === it.id ? null : o))}
          onDrop={(e) => { e.preventDefault(); if (drag.current) onDrop?.(drag.current, it.id); drag.current = null; setOver(null); }}
          onDragEnd={() => { drag.current = null; setOver(null); }}
          className={cn('group relative rounded-2xl break-inside-avoid transition-[transform,box-shadow,opacity] duration-btn ease-out',
            L === 'collage' && COLLAGE[it.size], L === 'grid' && 'aspect-square', L === 'columns' && (it.type === 'image' ? COLUMN_ASPECT[it.size] : ''),
            over === it.id && 'ring-2 ring-primary ring-offset-2 ring-offset-bg scale-[0.98]', !readOnly && 'cursor-grab active:cursor-grabbing')}>
          <ItemView item={it} board={board} fill={L !== 'columns' || it.type === 'image'} />
          {it.pinned && <span className="absolute left-2.5 top-2.5 h-6 w-6 rounded-full bg-surface/90 text-ink flex items-center justify-center shadow-card" aria-label="Pinned"><Pin size={12} /></span>}
          {!readOnly && (
            <div className="absolute right-2 top-2 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition-opacity">
              <Menu trigger={(p) => <button type="button" {...p} aria-label="Card options" className="h-7 w-7 rounded-md bg-surface/92 border border-line text-ink flex items-center justify-center shadow-card hover:bg-surface"><MoreHorizontal size={14} /></button>}
                items={[
                  { label: 'Edit', icon: Pencil, onClick: () => onEdit?.(it) },
                  { label: it.pinned ? 'Unpin' : 'Pin to top', icon: it.pinned ? PinOff : Pin, onClick: () => onPin?.(it) },
                  ...(L !== 'grid' ? SIZES.filter((s) => s.value !== it.size).map((s) => ({ label: `Size: ${s.label}`, icon: ArrowLeftRight, onClick: () => onSize?.(it, s.value) })) : []),
                  ...(idx > 0 ? [{ label: 'Move earlier', icon: ArrowLeft, onClick: () => onMove?.(it.id, -1) }] : []),
                  ...(idx < items.length - 1 ? [{ label: 'Move later', icon: ArrowRight, onClick: () => onMove?.(it.id, 1) }] : []),
                  'sep' as const,
                  { label: 'Remove from board', icon: Trash2, danger: true, onClick: () => onRemove?.(it) },
                ]} />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

/* Card renderers ------------------------------------------------------------ */

function ItemView({ item: it, board, fill }: { item: BoardItem; board: VisionBoard; fill: boolean }) {
  const goals = useData((s) => s.goals);
  const g = it.goalId ? goals.find((x) => x.id === it.goalId) : undefined;
  const base = cn('rounded-2xl overflow-hidden', fill && 'absolute inset-0');
  const accent = tokenColor(board.color);
  switch (it.type) {
    case 'image':
      return (
        <figure className={cn(base, 'm-0 bg-sunken shadow-card')}>
          <VisionImage image={it.image} className="absolute inset-0" rounded={false} />
          {it.caption && (
            <figcaption className="absolute inset-x-0 bottom-0 p-3 pt-10 bg-gradient-to-t from-black/70 to-transparent text-white text-[13.5px] font-medium leading-snug [text-shadow:0_1px_6px_rgb(0_0_0/.4)]" style={{ fontFamily: 'var(--font-display)' }}>{it.caption}</figcaption>
          )}
        </figure>
      );
    case 'affirmation':
      return (
        <div className={cn(base, 'flex items-center justify-center p-5 text-center border border-line')} style={{ background: tokenColor(board.color, 0.1) }}>
          <p className="text-[17px] sm:text-[19px] leading-snug font-medium text-ink" style={{ fontFamily: 'var(--font-display)' }}>{it.text}</p>
        </div>
      );
    case 'quote':
      return (
        <blockquote className={cn(base, 'm-0 p-5 bg-surface border border-line shadow-card flex flex-col justify-center')}>
          <Quote size={22} style={{ color: accent }} className="mb-2 shrink-0" />
          <p className="text-[15px] leading-relaxed text-ink" style={{ fontFamily: 'var(--font-display)' }}>{it.text}</p>
          {it.caption && <footer className="text-xs text-muted mt-2">— {it.caption}</footer>}
        </blockquote>
      );
    case 'note':
      return (
        <div className={cn(base, 'p-4 bg-surface border border-line shadow-card')}>
          <StickyNote size={15} style={{ color: accent }} className="mb-2" />
          <p className="text-[13.5px] leading-relaxed whitespace-pre-wrap text-ink line-clamp-[10]">{it.text}</p>
        </div>
      );
    case 'reminder':
      return (
        <div className={cn(base, 'p-4 bg-surface border border-line shadow-card flex flex-col')}>
          <span className="h-8 w-8 rounded-lg flex items-center justify-center mb-2" style={{ background: tokenColor(board.color, 0.14), color: accent }}><Bell size={15} /></span>
          <p className="text-[14px] font-medium leading-snug text-ink">{it.text}</p>
          {it.date && <p className="text-xs text-muted mt-auto pt-2">{whenLabel(it.date)}</p>}
        </div>
      );
    case 'goal':
      return g ? <GoalTile g={g} className={base} /> : <Missing className={base} text="This goal was removed" />;
    case 'milestone': {
      const m = g?.milestones.find((x) => x.id === it.milestoneId);
      if (!g || !m) return <Missing className={base} text="This milestone was removed" />;
      return (
        <div className={cn(base, 'p-4 bg-surface border border-line shadow-card flex flex-col')}>
          <div className="flex items-start gap-2.5 pr-7">
            <Checkbox checked={m.done} onChange={() => toggleMilestone(g.id, m.id)} label={m.title} size={18} color={tokenColor(goalColor(g))} />
            <div className="min-w-0">
              <p className={cn('text-[14px] font-medium leading-snug', m.done && 'line-through text-muted')}>{m.title}</p>
              <Link to={`/vision/goals/${g.id}`} draggable={false} className="text-xs text-muted hover:underline line-clamp-1 mt-0.5">{g.title}</Link>
            </div>
          </div>
          {m.date && <p className="text-xs text-muted mt-auto pt-2 flex items-center gap-1"><Flag size={11} />{format(fromDateStr(m.date), 'd MMM yyyy')}</p>}
        </div>
      );
    }
  }
}

function GoalTile({ g, className }: { g: Goal; className: string }) {
  const tasks = useData((s) => s.tasks);
  const habits = useData((s) => s.habits);
  const sessions = useData((s) => s.sessions);
  const info = useMemo(() => goalProgressInfo(g, goalLinks(g, tasks, habits, sessions)), [g, tasks, habits, sessions]);
  return (
    <Link to={`/vision/goals/${g.id}`} draggable={false} className={cn(className, 'bg-surface border border-line shadow-card flex hover:shadow-pop transition-shadow duration-btn')}>
      <div className="relative w-[38%] max-w-[180px] shrink-0"><VisionImage image={g.cover} className="absolute inset-0" rounded={false} /></div>
      <div className="p-4 flex flex-col min-w-0 flex-1">
        <CategoryChip category={g.category} />
        <p className="text-[14.5px] font-semibold leading-snug mt-1 line-clamp-2 pr-6">{g.title}</p>
        <div className="mt-auto pt-2">
          <div className="flex justify-between text-xs mb-1"><DaysLeft date={g.deadline} done={g.status === 'completed'} className="text-[11px]" /><span className="num font-semibold">{info.empty ? '—' : `${info.value}%`}</span></div>
          <div className="h-1.5 rounded-full bg-sunken overflow-hidden"><div className="h-full rounded-full" style={{ width: `${info.empty ? 0 : info.value}%`, background: tokenColor(goalColor(g)) }} /></div>
        </div>
      </div>
    </Link>
  );
}

const Missing = ({ className, text }: { className: string; text: string }) => (
  <div className={cn(className, 'border border-dashed border-line flex items-center justify-center p-4 text-xs text-muted text-center')}>{text}</div>
);

/* Item editor ------------------------------------------------------------------ */

function ItemEditor({ board, state, onClose, onCreateGoal }: { board: VisionBoard; state: { item: BoardItem; isNew: boolean } | null; onClose: () => void; onCreateGoal: () => void }) {
  const goals = useData((s) => s.goals);
  const [d, setD] = useState<BoardItem | null>(null);
  const [picker, setPicker] = useState(false);
  const [err, setErr] = useState('');
  // The picker calls onChange then onClose in the same tick, so `d.image` is still stale in onClose.
  const picked = useRef(false);
  useEffect(() => {
    setD(state?.item ?? null); setErr(''); picked.current = false;
    if (state?.isNew && state.item.type === 'image') setPicker(true);
  }, [state]);
  if (!d) return null;
  const meta = TYPES.find((t) => t.type === d.type)!;
  const g = d.goalId ? goals.find((x) => x.id === d.goalId) : undefined;
  const visible = goals.filter((x) => x.status !== 'archived');
  const save = () => {
    if ((d.type === 'note' || d.type === 'affirmation' || d.type === 'quote' || d.type === 'reminder') && !d.text.trim()) return setErr('Add some text.');
    if (d.type === 'image' && !d.image) return setErr('Choose an image.');
    if (d.type === 'goal' && !d.goalId) return setErr('Choose a goal.');
    if (d.type === 'milestone' && !d.milestoneId) return setErr('Choose a milestone.');
    const clean = { ...d, text: d.text.trim(), caption: d.caption.trim() };
    setItems(board.id, (items) => (state!.isNew ? [...items, clean] : items.map((x) => (x.id === d.id ? clean : x))));
    if (!state!.isNew && state!.item.image?.kind === 'asset' && state!.item.image.ref !== clean.image?.ref) scheduleAssetCleanup();
    toast(state!.isNew ? `${meta.label} added` : 'Card updated', { tone: 'success' });
    onClose();
  };
  return (
    <>
      <Modal open={!!state && !picker} onClose={onClose} title={`${state?.isNew ? 'Add' : 'Edit'} ${meta.label.toLowerCase()}`}
        footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" onClick={save}>{state?.isNew ? 'Add to board' : 'Save'}</Button></>}>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save(); }}>
          {d.type === 'image' && (
            <div className="space-y-3">
              <button type="button" onClick={() => setPicker(true)} className="relative block w-full aspect-[16/10] rounded-xl overflow-hidden border border-line group" aria-label="Change image">
                {d.image ? <VisionImage image={d.image} className="absolute inset-0" /> : <span className="absolute inset-0 flex items-center justify-center text-muted text-[13px]">Choose an image</span>}
                <span className="absolute right-2 bottom-2 h-7 px-2.5 rounded-md bg-surface/90 text-xs font-medium inline-flex items-center">Change</span>
              </button>
              <Field label="Caption">{(id) => <Input id={id} value={d.caption} maxLength={160} onChange={(e) => setD({ ...d, caption: e.target.value })} placeholder="Optional — e.g. “Work in a robotics lab”" />}</Field>
            </div>
          )}
          {(d.type === 'affirmation' || d.type === 'note' || d.type === 'quote' || d.type === 'reminder') && (
            <Field label={d.type === 'affirmation' ? 'Affirmation' : d.type === 'quote' ? 'Quote' : d.type === 'reminder' ? 'Reminder' : 'Note'} error={err}>
              {(id) => <Textarea id={id} data-autofocus rows={d.type === 'note' ? 5 : 3} maxLength={2000} value={d.text} onChange={(e) => { setD({ ...d, text: e.target.value }); setErr(''); }}
                placeholder={d.type === 'affirmation' ? 'e.g. I finish what I start.' : d.type === 'quote' ? 'Words that move you' : d.type === 'reminder' ? 'e.g. Renew passport before the trip' : ''} />}
            </Field>
          )}
          {d.type === 'quote' && <Field label="Who said it?">{(id) => <Input id={id} value={d.caption} maxLength={120} onChange={(e) => setD({ ...d, caption: e.target.value })} placeholder="Optional" />}</Field>}
          {d.type === 'reminder' && <Field label="Date">{(id) => <Input id={id} type="date" value={d.date ?? ''} onChange={(e) => setD({ ...d, date: e.target.value || null })} />}</Field>}
          {(d.type === 'goal' || d.type === 'milestone') && (
            visible.length === 0 ? (
              <div className="text-center py-4">
                <p className="text-[13px] text-muted mb-3">You don’t have any goals yet.</p>
                <Button variant="primary" icon={Plus} onClick={() => { onClose(); onCreateGoal(); }}>Create a goal</Button>
              </div>
            ) : (
              <>
                <Field label="Goal" error={d.type === 'goal' ? err : undefined}>{(id) => (
                  <Select id={id} value={d.goalId ?? ''} onChange={(e) => { setD({ ...d, goalId: e.target.value || null, milestoneId: null }); setErr(''); }}>
                    <option value="">Choose a goal…</option>
                    {visible.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}
                  </Select>
                )}</Field>
                {d.type === 'milestone' && g && (
                  <Field label="Milestone" error={err}>{(id) => g.milestones.length ? (
                    <Select id={id} value={d.milestoneId ?? ''} onChange={(e) => { setD({ ...d, milestoneId: e.target.value || null }); setErr(''); }}>
                      <option value="">Choose a milestone…</option>
                      {g.milestones.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}
                    </Select>
                  ) : <p id={id} className="text-[13px] text-muted">This goal has no milestones yet.</p>}</Field>
                )}
                {d.type === 'goal' && <button type="button" className="text-[13px] text-primary hover:underline" onClick={() => { onClose(); onCreateGoal(); }}>Or create a new goal</button>}
              </>
            )
          )}
          {d.type === 'image' && err && <p className="text-[13px] text-danger">{err}</p>}
          <button type="submit" className="hidden" />
        </form>
      </Modal>
      <ImagePicker open={picker} onClose={() => { setPicker(false); if (state?.isNew && !d.image && !picked.current) onClose(); }} value={d.image} caption={{ value: d.caption }}
        onChange={(image, caption) => { picked.current = !!image; setD((x) => (x ? { ...x, image, caption: caption ?? x.caption } : x)); }} title="Board image" />
    </>
  );
}


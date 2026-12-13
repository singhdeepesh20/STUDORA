import { useState } from 'react';
import { ChevronDown, ChevronRight, Plus, Trash2, Pencil, Circle, CircleDot, CheckCircle2 } from 'lucide-react';
import type { TopicStatus } from '@/lib/types';
import { TOPIC_STATUS, nextTopicStatus } from '@/lib/meta';
import { chapterProgress } from '@/lib/metrics';
import { cn } from '@/lib/utils';
import { Button, Menu, Progress } from './ui';

export function StatusPill({ status, onClick }: { status: TopicStatus; onClick: () => void }) {
  const meta = TOPIC_STATUS.find((s) => s.value === status)!;
  const Icon = status === 'revised' ? CheckCircle2 : status === 'learning' ? CircleDot : Circle;
  return (
    <button type="button" onClick={onClick} title="Click to change status"
      className={cn('inline-flex items-center gap-1 h-6 px-2 rounded-md text-2xs font-medium transition-colors shrink-0 w-[96px] justify-center whitespace-nowrap',
        status === 'revised' ? 'bg-soft text-primary' : status === 'learning' ? 'bg-warn/10 text-warn' : 'bg-sunken text-muted hover:text-ink')}>
      <Icon size={12} />{meta.label}
    </button>
  );
}

export function StatusLegend({ counts }: { counts: Record<TopicStatus, number> }) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
      <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-sunken border border-line" />Not started <b className="text-ink num font-medium">{counts.not_started}</b></span>
      <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-warn" />Learning <b className="text-ink num font-medium">{counts.learning}</b></span>
      <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-accent" />Revised <b className="text-ink num font-medium">{counts.revised}</b></span>
    </div>
  );
}

export function StackedStatusBar({ counts }: { counts: Record<TopicStatus, number> }) {
  const total = counts.not_started + counts.learning + counts.revised;
  if (!total) return <div className="h-2 rounded-full bg-sunken" />;
  return (
    <div className="flex h-2 rounded-full overflow-hidden bg-sunken" role="img" aria-label={`${counts.revised} revised, ${counts.learning} learning, ${counts.not_started} not started`}>
      <div className="bg-accent transition-all" style={{ width: `${(counts.revised / total) * 100}%` }} />
      <div className="bg-warn transition-all" style={{ width: `${(counts.learning / total) * 100}%` }} />
    </div>
  );
}

export interface SyllabusChapter { id: string; title: string; topics: { id: string; title: string; status: TopicStatus }[] }

/** Generic chapter → topics editor used by Study Planner and Exam Center. */
export function ChapterList({ chapters, onAddChapter, onRenameChapter, onDeleteChapter, onAddTopic, onSetTopic, onRenameTopic, onDeleteTopic }: {
  chapters: SyllabusChapter[];
  onAddChapter: (title: string) => void;
  onRenameChapter: (id: string, title: string) => void;
  onDeleteChapter: (id: string) => void;
  onAddTopic: (chapterId: string, title: string) => void;
  onSetTopic: (chapterId: string, topicId: string, status: TopicStatus) => void;
  onRenameTopic: (chapterId: string, topicId: string, title: string) => void;
  onDeleteTopic: (chapterId: string, topicId: string) => void;
}) {
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [newChapter, setNewChapter] = useState('');
  const [newTopic, setNewTopic] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState<string | null>(null);

  return (
    <div className="space-y-2">
      {chapters.map((c) => {
        const p = chapterProgress(c.topics);
        const open = !collapsed[c.id];
        return (
          <div key={c.id} className="border border-line rounded-md bg-surface">
            <div className="flex items-center gap-2 px-3 h-11">
              <button onClick={() => setCollapsed({ ...collapsed, [c.id]: open })} className="text-muted hover:text-ink" aria-label={open ? 'Collapse chapter' : 'Expand chapter'} aria-expanded={open}>
                {open ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
              </button>
              {editing === c.id ? (
                <input autoFocus defaultValue={c.title} aria-label="Chapter title" className="input h-7 flex-1"
                  onBlur={(e) => { if (e.target.value.trim()) onRenameChapter(c.id, e.target.value.trim()); setEditing(null); }}
                  onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') setEditing(null); }} />
              ) : (
                <button className="flex-1 text-left text-[13.5px] font-medium truncate" onClick={() => setCollapsed({ ...collapsed, [c.id]: open })}>{c.title}</button>
              )}
              <span className="text-xs text-muted num hidden sm:inline">{c.topics.filter((t) => t.status === 'revised').length}/{c.topics.length}</span>
              <Progress value={p} className="w-16 sm:w-24" size="sm" />
              <span className="text-xs num w-9 text-right">{p}%</span>
              <Menu trigger={(pr) => <Button size="icon-sm" variant="ghost" icon={ChevronDown} aria-label="Chapter actions" {...pr} />} items={[
                { label: 'Rename', icon: Pencil, onClick: () => setEditing(c.id) },
                { label: 'Mark all revised', icon: CheckCircle2, onClick: () => c.topics.forEach((t) => onSetTopic(c.id, t.id, 'revised')) },
                { label: 'Reset progress', icon: Circle, onClick: () => c.topics.forEach((t) => onSetTopic(c.id, t.id, 'not_started')) },
                'sep',
                { label: 'Delete chapter', icon: Trash2, danger: true, onClick: () => onDeleteChapter(c.id) },
              ]} />
            </div>
            {open && (
              <div className="border-t border-line px-3 py-2">
                <ul className="divide-y divide-line/60">
                  {c.topics.map((t) => (
                    <li key={t.id} className="flex items-center gap-3 py-1.5 group">
                      <StatusPill status={t.status} onClick={() => onSetTopic(c.id, t.id, nextTopicStatus(t.status))} />
                      {editing === t.id ? (
                        <input autoFocus defaultValue={t.title} aria-label="Topic title" className="input h-7 flex-1"
                          onBlur={(e) => { if (e.target.value.trim()) onRenameTopic(c.id, t.id, e.target.value.trim()); setEditing(null); }}
                          onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') setEditing(null); }} />
                      ) : (
                        <span className={cn('flex-1 text-[13px] min-w-0 truncate', t.status === 'revised' && 'text-muted')} onDoubleClick={() => setEditing(t.id)}>{t.title}</span>
                      )}
                      <div className="flex sm:opacity-0 group-hover:opacity-100 transition-opacity">
                        <Button size="icon-sm" variant="ghost" icon={Pencil} aria-label="Rename topic" onClick={() => setEditing(t.id)} />
                        <Button size="icon-sm" variant="ghost" icon={Trash2} aria-label="Delete topic" onClick={() => onDeleteTopic(c.id, t.id)} />
                      </div>
                    </li>
                  ))}
                </ul>
                <form className="flex gap-2 mt-1.5" onSubmit={(e) => {
                  e.preventDefault();
                  const lines = (newTopic[c.id] ?? '').split(/[\n;]/).map((x) => x.trim()).filter(Boolean);
                  lines.forEach((l) => onAddTopic(c.id, l));
                  setNewTopic({ ...newTopic, [c.id]: '' });
                }}>
                  <input className="input h-8 flex-1" placeholder="Add topic (separate several with ;)" aria-label="New topic" value={newTopic[c.id] ?? ''} onChange={(e) => setNewTopic({ ...newTopic, [c.id]: e.target.value })} />
                  <Button size="sm" type="submit" icon={Plus}>Add</Button>
                </form>
              </div>
            )}
          </div>
        );
      })}
      <form className="flex gap-2 pt-1" onSubmit={(e) => { e.preventDefault(); if (newChapter.trim()) { onAddChapter(newChapter.trim()); setNewChapter(''); } }}>
        <input className="input flex-1" placeholder="New chapter or unit name" aria-label="New chapter" value={newChapter} onChange={(e) => setNewChapter(e.target.value)} />
        <Button type="submit" icon={Plus}>Add chapter</Button>
      </form>
    </div>
  );
}

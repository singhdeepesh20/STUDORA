import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, Flag, Hash, CornerDownLeft, Clock } from 'lucide-react';
import { usePrefs } from '@/store/prefs';
import { useData, newTask } from '@/store/data';
import { useUI, toast } from '@/store/ui';
import { priorityMeta } from '@/lib/meta';
import type { Task } from '@/lib/types';
import { parseTask } from '@/lib/parse';
import { fmtMinutes, fmtTime, relDay } from '@/lib/utils';
import { Modal, Button } from '../ui';


/** Kept for existing callers; parsing now lives in lib/parse (on-device, rule-based). */
export function parseQuick(input: string): Partial<Task> & { title: string } {
  return parseTask(input, { subjects: useData.getState().subjects });
}

export function QuickAdd() {
  const { open, defaults } = useUI((s) => s.quickAdd);
  const close = useUI((s) => s.closeQuickAdd);
  const openTask = useUI((s) => s.openTask);
  const add = useData((s) => s.add);
  const [text, setText] = useState('');
  useEffect(() => { if (open) setText(''); }, [open]);
  const subjects = useData((s) => s.subjects);
  const h24 = usePrefs((s) => s.timeFormat === '24');
  const parsed = useMemo(() => parseTask(text, { subjects }), [text, subjects]);
  const subject = subjects.find((x) => x.id === parsed.subjectId);

  const submit = (keepOpen = false) => {
    if (!parsed.title) return;
    add('tasks', newTask({ ...defaults, ...parsed }));
    toast('Task added', { tone: 'success' });
    if (keepOpen) setText(''); else close();
  };

  return (
    <Modal open={open} onClose={close} title="Quick add task" size="md" description="Type naturally — “DBMS assignment tomorrow at 5 PM, high priority, 90 minutes”. Parsed on your device.">
      <form onSubmit={(e) => { e.preventDefault(); submit(false); }}>
        <input
          data-autofocus value={text} onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); submit(true); } }}
          placeholder="e.g. Revise thermodynamics tomorrow !high #revision"
          aria-label="Task"
          className="w-full text-[15px] bg-transparent border-0 border-b border-line pb-2.5 focus:outline-none focus:border-accent placeholder:text-muted/70"
          maxLength={200}
        />
        <div className="flex flex-wrap items-center gap-2 mt-3 min-h-6 text-xs">
          {parsed.due && <span className="inline-flex items-center gap-1 px-2 h-6 rounded bg-soft text-primary animate-fade-in"><CalendarDays size={12} />{relDay(parsed.due)}{parsed.time && `, ${fmtTime(parsed.time, h24)}`}</span>}
          {parsed.estimateMin && <span className="inline-flex items-center gap-1 px-2 h-6 rounded bg-sunken text-ink/80 animate-fade-in"><Clock size={12} />{fmtMinutes(parsed.estimateMin)}</span>}
          {subject && <span className="inline-flex items-center gap-1.5 px-2 h-6 rounded bg-sunken text-ink/80 animate-fade-in"><span className="h-2 w-2 rounded-sm" style={{ background: subject.color }} />{subject.name}</span>}
          {parsed.priority && <span className="inline-flex items-center gap-1 px-2 h-6 rounded bg-sunken" style={{ color: priorityMeta(parsed.priority).color }}><Flag size={12} />{priorityMeta(parsed.priority).label}</span>}
          {parsed.category && <span className="inline-flex items-center gap-1 px-2 h-6 rounded bg-sunken text-muted"><Hash size={12} />{parsed.category}</span>}
          {!parsed.due && !parsed.priority && !parsed.category && !parsed.estimateMin && !subject && <span className="text-muted">Press Enter to add · ⌘/Ctrl+Enter to add another</span>}
        </div>
        <div className="flex items-center justify-between mt-5">
          <Button variant="ghost" size="sm" onClick={() => { close(); openTask(null, { ...defaults, ...parsed }); }}>More options</Button>
          <Button type="submit" variant="primary" size="sm" disabled={!parsed.title}>Add task <CornerDownLeft size={13} /></Button>
        </div>
      </form>
    </Modal>
  );
}

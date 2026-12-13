import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { format, parseISO } from 'date-fns';
import { StickyNote, Plus, Search, Pin, PinOff, Trash2, Link2, X, Eye, Pencil, BookOpenText, ChevronLeft, Hash, ExternalLink, Check } from 'lucide-react';
import type { Note } from '@/lib/types';
import { useData } from '@/store/data';
import { toast } from '@/store/ui';
import { cn, fromDateStr, safeUrl, todayStr, uid } from '@/lib/utils';
import { Button, Empty, PageHeader, Segmented, Select } from '@/components/ui';
import { MiniMarkdown } from '@/components/MiniMarkdown';

const blankNote = (p: Partial<Note> = {}): Note => {
  const now = new Date().toISOString();
  return { id: uid(), title: '', body: '', subjectId: null, tags: [], pinned: false, links: [], kind: 'note', date: null, createdAt: now, updatedAt: now, ...p };
};

function Editor({ note, onBack }: { note: Note; onBack: () => void }) {
  const update = useData((s) => s.update);
  const remove = useData((s) => s.remove);
  const restore = useData((s) => s.restore);
  const subjects = useData((s) => s.subjects);
  const [title, setTitle] = useState(note.title);
  const [body, setBody] = useState(note.body);
  const [preview, setPreview] = useState(false);
  const [tag, setTag] = useState('');
  const [link, setLink] = useState({ title: '', url: '' });
  const [saved, setSaved] = useState(true);
  const dirty = useRef(false);

  useEffect(() => { setTitle(note.title); setBody(note.body); setPreview(false); dirty.current = false; setSaved(true); }, [note.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!dirty.current) return;
    setSaved(false);
    const t = setTimeout(() => { update('notes', note.id, { title, body, updatedAt: new Date().toISOString() }); setSaved(true); dirty.current = false; }, 400);
    return () => clearTimeout(t);
  }, [title, body, note.id, update]);
  // Flush pending edits when switching away
  useEffect(() => () => { if (dirty.current) update('notes', note.id, { title: titleRef.current, body: bodyRef.current, updatedAt: new Date().toISOString() }); }, [note.id, update]);
  const titleRef = useRef(title); titleRef.current = title;
  const bodyRef = useRef(body); bodyRef.current = body;

  const addTag = () => {
    const t = tag.trim().replace(/^#/, '').toLowerCase().slice(0, 24);
    if (t && !note.tags.includes(t)) update('notes', note.id, { tags: [...note.tags, t] });
    setTag('');
  };
  const addLink = () => {
    const url = safeUrl(link.url);
    if (!url) { toast('Enter a valid http(s) link', { tone: 'error' }); return; }
    update('notes', note.id, { links: [...note.links, { id: uid(), title: link.title.trim() || url.replace(/^https?:\/\//, ''), url }] });
    setLink({ title: '', url: '' });
  };
  const words = body.trim() ? body.trim().split(/\s+/).length : 0;

  return (
    <div className="card flex flex-col min-h-[70vh]">
      <div className="flex items-center gap-1 px-3 h-12 border-b border-line">
        <button onClick={onBack} className="lg:hidden p-1.5 -ml-1 text-muted hover:text-ink" aria-label="Back to notes"><ChevronLeft size={18} /></button>
        <span className="text-2xs text-muted inline-flex items-center gap-1 mr-auto pl-1">
          {saved ? <><Check size={11} />Saved</> : 'Saving…'} · {note.kind === 'journal' && note.date ? format(fromDateStr(note.date), 'EEEE, d MMM yyyy') : `Edited ${format(parseISO(note.updatedAt), 'd MMM, HH:mm')}`}
        </span>
        <Button size="icon-sm" variant="ghost" icon={preview ? Pencil : Eye} aria-label={preview ? 'Edit' : 'Preview'} title={preview ? 'Edit' : 'Preview'} onClick={() => setPreview((p) => !p)} />
        {note.kind === 'note' && <Button size="icon-sm" variant="ghost" icon={note.pinned ? PinOff : Pin} aria-label={note.pinned ? 'Unpin' : 'Pin'} title={note.pinned ? 'Unpin' : 'Pin'} onClick={() => update('notes', note.id, { pinned: !note.pinned })} />}
        <Button size="icon-sm" variant="ghost" icon={Trash2} aria-label="Delete note" title="Delete" onClick={() => {
          const idx = useData.getState().notes.findIndex((n) => n.id === note.id);
          const r = remove('notes', note.id); onBack();
          if (r) toast('Note deleted', { action: { label: 'Undo', run: () => restore('notes', r, idx) } });
        }} />
      </div>
      <div className="flex-1 px-4 sm:px-6 py-4 flex flex-col">
        <input value={title} onChange={(e) => { dirty.current = true; setTitle(e.target.value); }} placeholder="Untitled" aria-label="Note title"
          className="text-xl font-semibold tracking-tight bg-transparent focus:outline-none placeholder:text-muted/50 mb-3" maxLength={140} />
        {note.kind === 'note' && (
          <div className="flex flex-wrap items-center gap-2 mb-4">
            <Select className="h-7 w-auto text-xs" value={note.subjectId ?? ''} onChange={(e) => update('notes', note.id, { subjectId: e.target.value || null })} aria-label="Subject">
              <option value="">No subject</option>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
            {note.tags.map((t) => (
              <span key={t} className="inline-flex items-center gap-1 h-6 pl-2 pr-1 rounded bg-sunken text-xs text-muted">#{t}
                <button aria-label={`Remove tag ${t}`} className="hover:text-ink" onClick={() => update('notes', note.id, { tags: note.tags.filter((x) => x !== t) })}><X size={12} /></button>
              </span>
            ))}
            <input value={tag} onChange={(e) => setTag(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addTag(); } }} onBlur={addTag}
              placeholder="+ tag" aria-label="Add tag" className="h-6 w-20 bg-transparent text-xs focus:outline-none placeholder:text-muted/70" />
          </div>
        )}
        {preview ? (
          <div className="flex-1 min-h-[300px]">{body.trim() ? <MiniMarkdown text={body} /> : <p className="text-muted text-[13px]">Nothing to preview.</p>}</div>
        ) : (
          <textarea value={body} onChange={(e) => { dirty.current = true; setBody(e.target.value); }} aria-label="Note body"
            placeholder={note.kind === 'journal' ? 'How did today go?' : 'Start writing… Supports # headings, - lists, - [ ] checklists, **bold** and links.'}
            className="flex-1 min-h-[300px] w-full resize-none bg-transparent text-[14px] leading-relaxed focus:outline-none placeholder:text-muted/60" />
        )}
      </div>
      {note.kind === 'note' && (
        <div className="border-t border-line px-4 sm:px-6 py-3">
          <p className="text-xs font-medium text-muted mb-2 flex items-center gap-1.5"><Link2 size={13} />Resources</p>
          {note.links.length > 0 && (
            <ul className="space-y-1 mb-2">
              {note.links.map((l) => (
                <li key={l.id} className="flex items-center gap-2 text-[13px] group">
                  <a href={safeUrl(l.url) || undefined} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline truncate inline-flex items-center gap-1">{l.title}<ExternalLink size={11} /></a>
                  <button className="text-muted hover:text-danger sm:opacity-0 group-hover:opacity-100" aria-label="Remove link" onClick={() => update('notes', note.id, { links: note.links.filter((x) => x.id !== l.id) })}><X size={13} /></button>
                </li>
              ))}
            </ul>
          )}
          <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); addLink(); }}>
            <input className="input h-8 flex-1 min-w-[120px]" placeholder="Title (optional)" aria-label="Link title" value={link.title} onChange={(e) => setLink({ ...link, title: e.target.value })} />
            <input className="input h-8 flex-[2] min-w-[160px]" placeholder="https://…" aria-label="Link URL" value={link.url} onChange={(e) => setLink({ ...link, url: e.target.value })} />
            <Button size="sm" type="submit" icon={Plus} disabled={!link.url.trim()}>Add link</Button>
          </form>
        </div>
      )}
      <div className="px-6 py-2 text-2xs text-muted border-t border-line num">{words} words</div>
    </div>
  );
}

export default function Notes() {
  const notes = useData((s) => s.notes);
  const subjects = useData((s) => s.subjects);
  const add = useData((s) => s.add);
  const [params, setParams] = useSearchParams();
  const [kind, setKind] = useState<'note' | 'journal'>('note');
  const [q, setQ] = useState('');
  const [subject, setSubject] = useState('');
  const [tag, setTag] = useState('');
  const selected = notes.find((n) => n.id === params.get('id'));
  const select = (id: string | null) => setParams(id ? { id } : {}, { replace: false });

  const create = (k: 'note' | 'journal' = kind) => {
    if (k === 'journal') {
      const existing = notes.find((n) => n.kind === 'journal' && n.date === todayStr());
      if (existing) { setKind('journal'); select(existing.id); return; }
      const n = blankNote({ kind: 'journal', date: todayStr(), title: `Journal — ${format(new Date(), 'd MMM yyyy')}` });
      add('notes', n); setKind('journal'); select(n.id); return;
    }
    const n = blankNote({ subjectId: subject || null });
    add('notes', n); setKind('note'); select(n.id);
  };

  const createdFromParam = useRef(false);
  useEffect(() => {
    if (params.get('new') === '1' && !createdFromParam.current) { createdFromParam.current = true; create('note'); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { if (selected && selected.kind !== kind) setKind(selected.kind); }, [selected?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const allTags = useMemo(() => Array.from(new Set(notes.flatMap((n) => n.tags))).sort(), [notes]);
  const list = useMemo(() => {
    const ql = q.trim().toLowerCase();
    return notes
      .filter((n) => n.kind === kind)
      .filter((n) => !ql || n.title.toLowerCase().includes(ql) || n.body.toLowerCase().includes(ql) || n.tags.some((t) => t.includes(ql)))
      .filter((n) => !subject || n.subjectId === subject)
      .filter((n) => !tag || n.tags.includes(tag))
      .sort((a, b) => kind === 'journal' ? (b.date ?? '').localeCompare(a.date ?? '') : Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt));
  }, [notes, kind, q, subject, tag]);

  return (
    <div>
      <PageHeader title="Notes" subtitle="Subject notes, resources and a daily journal"
        actions={<>
          <Button icon={BookOpenText} onClick={() => create('journal')}>Today’s journal</Button>
          <Button variant="primary" icon={Plus} onClick={() => create('note')}>New note</Button>
        </>} />
      <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-4">
        <aside className={cn('space-y-3', selected && 'hidden lg:block')}>
          <Segmented className="w-full [&>button]:flex-1 [&>button]:justify-center" value={kind} onChange={(k) => { setKind(k); }} options={[{ value: 'note', label: 'Notes' }, { value: 'journal', label: 'Journal' }]} />
          <div className="relative">
            <Search size={15} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
            <input className="input pl-8 h-8" placeholder={`Search ${kind === 'note' ? 'notes' : 'journal'}`} value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search notes" />
          </div>
          {kind === 'note' && (subjects.length > 0 || allTags.length > 0) && (
            <div className="flex gap-2">
              {subjects.length > 0 && <Select className="h-8 text-[13px]" value={subject} onChange={(e) => setSubject(e.target.value)} aria-label="Filter by subject"><option value="">All subjects</option>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>}
              {allTags.length > 0 && <Select className="h-8 text-[13px]" value={tag} onChange={(e) => setTag(e.target.value)} aria-label="Filter by tag"><option value="">All tags</option>{allTags.map((t) => <option key={t} value={t}>#{t}</option>)}</Select>}
            </div>
          )}
          <div className="card divide-y divide-line overflow-hidden">
            {list.length === 0 ? (
              <Empty compact icon={kind === 'note' ? StickyNote : BookOpenText} title={q || subject || tag ? 'No matches' : kind === 'note' ? 'No notes yet' : 'No journal entries yet'}
                action={!q && <Button size="sm" icon={Plus} onClick={() => create(kind)}>{kind === 'note' ? 'New note' : 'Write today’s entry'}</Button>} />
            ) : list.map((n) => {
              const s = subjects.find((x) => x.id === n.subjectId);
              return (
                <button key={n.id} onClick={() => select(n.id)} className={cn('w-full text-left px-3.5 py-3 transition-colors', selected?.id === n.id ? 'bg-soft/60' : 'hover:bg-sunken/60')}>
                  <div className="flex items-center gap-1.5">
                    {n.pinned && <Pin size={12} className="text-primary shrink-0" />}
                    <p className="text-[13.5px] font-medium truncate flex-1">{n.title || 'Untitled'}</p>
                    <span className="text-2xs text-muted shrink-0">{n.kind === 'journal' && n.date ? format(fromDateStr(n.date), 'd MMM') : format(parseISO(n.updatedAt), 'd MMM')}</span>
                  </div>
                  <p className="text-xs text-muted line-clamp-2 mt-0.5">{n.body.slice(0, 160) || 'No content'}</p>
                  {(s || n.tags.length > 0) && (
                    <div className="flex items-center gap-2 mt-1.5 text-2xs text-muted">
                      {s && <span className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full" style={{ background: s.color }} />{s.name}</span>}
                      {n.tags.slice(0, 3).map((t) => <span key={t} className="inline-flex items-center"><Hash size={10} />{t}</span>)}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </aside>
        <div className={cn('min-w-0', !selected && 'hidden lg:block')}>
          {selected ? <Editor note={selected} onBack={() => select(null)} /> : (
            <div className="card h-full min-h-[50vh] flex items-center justify-center">
              <Empty icon={StickyNote} title="Select a note or create a new one" body="Notes save automatically as you type." action={<Button variant="primary" size="sm" icon={Plus} onClick={() => create('note')}>New note</Button>} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

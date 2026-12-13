import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { format } from 'date-fns';
import { GraduationCap, Plus, Pencil, Trash2, MapPin, Clock, Info, ListChecks, HelpCircle, MoreHorizontal, ChevronLeft } from 'lucide-react';
import type { Exam, ExamSubject } from '@/lib/types';
import { useData } from '@/store/data';
import { usePrefs } from '@/store/prefs';
import { toast, confirm } from '@/store/ui';
import { examReadiness, examTopics } from '@/lib/metrics';
import { cn, countdown, daysUntil, fmtTime, fromDateStr, PALETTE, todayStr, uid } from '@/lib/utils';
import { Button, Card, Empty, Field, Input, Menu, Modal, PageHeader, Progress, Ring, Select, Textarea } from '@/components/ui';
import { ChapterList, StackedStatusBar, StatusLegend } from '@/components/Syllabus';
import { CheckList } from '@/components/CheckList';

function ExamModal({ open, onClose, exam, onCreated }: { open: boolean; onClose: () => void; exam?: Exam; onCreated: (id: string) => void }) {
  const add = useData((s) => s.add);
  const update = useData((s) => s.update);
  const [d, setD] = useState({ name: '', date: '', time: '', location: '', notes: '' });
  const [err, setErr] = useState('');
  useEffect(() => { if (open) { setD({ name: exam?.name ?? '', date: exam?.date ?? '', time: exam?.time ?? '', location: exam?.location ?? '', notes: exam?.notes ?? '' }); setErr(''); } }, [open, exam]);
  const save = () => {
    if (!d.name.trim()) return setErr('Name the exam.');
    if (!d.date) return setErr('Set the exam date.');
    const patch = { name: d.name.trim(), date: d.date, time: d.time || null, location: d.location.trim(), notes: d.notes };
    if (exam) update('exams', exam.id, patch);
    else {
      const id = uid();
      add('exams', { id, ...patch, subjects: [], questions: [], checklist: [], createdAt: new Date().toISOString() });
      onCreated(id);
      toast('Exam added', { tone: 'success' });
    }
    onClose();
  };
  return (
    <Modal open={open} onClose={onClose} title={exam ? 'Edit exam' : 'Add exam'}
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" onClick={save}>{exam ? 'Save' : 'Add exam'}</Button></>}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <Field label="Exam name" error={err}>{(id) => <Input id={id} data-autofocus value={d.name} onChange={(e) => { setD({ ...d, name: e.target.value }); setErr(''); }} placeholder="e.g. Final exams, JEE Main, Calculus midterm" maxLength={100} />}</Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Date">{(id) => <Input id={id} type="date" value={d.date} onChange={(e) => setD({ ...d, date: e.target.value })} />}</Field>
          <Field label="Start time">{(id) => <Input id={id} type="time" value={d.time} onChange={(e) => setD({ ...d, time: e.target.value })} />}</Field>
        </div>
        <Field label="Location">{(id) => <Input id={id} value={d.location} onChange={(e) => setD({ ...d, location: e.target.value })} placeholder="Optional" />}</Field>
        <Field label="Notes">{(id) => <Textarea id={id} rows={2} value={d.notes} onChange={(e) => setD({ ...d, notes: e.target.value })} placeholder="Syllabus notes, what to bring…" />}</Field>
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  );
}

function AddSubjectModal({ open, onClose, exam }: { open: boolean; onClose: () => void; exam: Exam }) {
  const subjects = useData((s) => s.subjects);
  const update = useData((s) => s.update);
  const [mode, setMode] = useState<'import' | 'new'>('import');
  const [pick, setPick] = useState('');
  const [name, setName] = useState('');
  useEffect(() => { if (open) { setMode(subjects.length ? 'import' : 'new'); setPick(subjects[0]?.id ?? ''); setName(''); } }, [open, subjects]);
  const save = () => {
    let s: ExamSubject | null = null;
    if (mode === 'import') {
      const src = subjects.find((x) => x.id === pick);
      if (!src) return;
      s = { id: uid(), name: src.name, color: src.color, chapters: src.chapters.map((c) => ({ id: uid(), title: c.title, topics: c.topics.map((t) => ({ id: uid(), title: t.title, status: t.status })) })) };
    } else {
      if (!name.trim()) return;
      s = { id: uid(), name: name.trim(), color: PALETTE[exam.subjects.length % PALETTE.length], chapters: [] };
    }
    update('exams', exam.id, (e) => ({ subjects: [...e.subjects, s!] }));
    onClose();
  };
  return (
    <Modal open={open} onClose={onClose} title="Add subject to exam" size="sm"
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" onClick={save}>Add</Button></>}>
      <div className="space-y-4">
        {subjects.length > 0 && (
          <div className="flex gap-2">
            <Button size="sm" variant={mode === 'import' ? 'soft' : 'ghost'} onClick={() => setMode('import')}>From Study Planner</Button>
            <Button size="sm" variant={mode === 'new' ? 'soft' : 'ghost'} onClick={() => setMode('new')}>New subject</Button>
          </div>
        )}
        {mode === 'import' ? (
          <Field label="Subject" hint="Copies its chapters, topics and current progress into this exam.">
            {(id) => <Select id={id} value={pick} onChange={(e) => setPick(e.target.value)}>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.chapters.reduce((a, c) => a + c.topics.length, 0)} topics)</option>)}</Select>}
          </Field>
        ) : (
          <Field label="Subject name">{(id) => <Input id={id} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Chemistry" onKeyDown={(e) => e.key === 'Enter' && save()} />}</Field>
        )}
      </div>
    </Modal>
  );
}

function ExamDetail({ exam, onBack }: { exam: Exam; onBack: () => void }) {
  const update = useData((s) => s.update);
  const remove = useData((s) => s.remove);
  const h24 = usePrefs((s) => s.timeFormat === '24');
  const [editing, setEditing] = useState(false);
  const [addSubject, setAddSubject] = useState(false);
  const r = examReadiness(exam);
  const topics = examTopics(exam);
  const counts = { not_started: 0, learning: 0, revised: 0 };
  topics.forEach((t) => counts[t.status]++);
  const n = daysUntil(exam.date);
  const setSubj = (sid: string, fn: (s: ExamSubject) => ExamSubject) => update('exams', exam.id, (e) => ({ subjects: e.subjects.map((s) => (s.id === sid ? fn(s) : s)) }));
  const color = r.score === null ? 'rgb(var(--muted))' : r.score >= 85 ? 'rgb(var(--accent))' : r.score >= 60 ? 'rgb(var(--info))' : r.score >= 30 ? 'rgb(var(--warn))' : 'rgb(var(--danger))';

  return (
    <div className="space-y-4 min-w-0">
      <button onClick={onBack} className="lg:hidden inline-flex items-center gap-1 text-[13px] text-muted hover:text-ink"><ChevronLeft size={15} />All exams</button>
      <div className="card p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold tracking-tight">{exam.name}</h2>
            <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1 text-[13px] text-muted">
              <span>{format(fromDateStr(exam.date), 'EEEE, d MMMM yyyy')}</span>
              {exam.time && <span className="inline-flex items-center gap-1"><Clock size={13} />{fmtTime(exam.time, h24)}</span>}
              {exam.location && <span className="inline-flex items-center gap-1"><MapPin size={13} />{exam.location}</span>}
            </div>
          </div>
          <Menu trigger={(p) => <Button size="icon-sm" variant="ghost" icon={MoreHorizontal} aria-label="Exam actions" {...p} />} items={[
            { label: 'Edit details', icon: Pencil, onClick: () => setEditing(true) },
            'sep',
            { label: 'Delete exam', icon: Trash2, danger: true, onClick: async () => {
              if (await confirm({ title: `Delete ${exam.name}?`, body: 'Its syllabus, questions and checklist will be permanently removed.', confirmLabel: 'Delete', danger: true })) { remove('exams', exam.id); onBack(); toast('Exam deleted'); }
            } },
          ]} />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-[auto_1fr] gap-5 mt-5 pt-5 border-t border-line items-center">
          <div className="flex items-center gap-5">
            <div className="text-center min-w-[84px]">
              <p className={cn('text-3xl font-semibold num tracking-tight', n < 0 ? 'text-muted' : n <= 3 ? 'text-danger' : 'text-ink')}>{n < 0 ? '—' : n}</p>
              <p className="text-xs text-muted">{n < 0 ? 'Exam passed' : n === 0 ? 'Today' : n === 1 ? 'day left' : 'days left'}</p>
            </div>
            <div className="h-12 w-px bg-line" />
            <Ring value={r.score ?? 0} size={72} stroke={7} color={color}><span className="text-base font-semibold num">{r.score === null ? '—' : `${r.score}%`}</span></Ring>
          </div>
          <div className="min-w-0">
            <p className="text-[14px] font-semibold">{r.label}</p>
            <p className="text-xs text-muted mt-0.5 flex items-start gap-1.5"><Info size={13} className="shrink-0 mt-px" />
              Readiness reflects your own tracking: syllabus coverage (Revised = full, Learning = half) weighted 80%, revision checklist 20%. It’s a progress measure, not a score prediction.
            </p>
            <div className="mt-3"><StackedStatusBar counts={counts} /></div>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 items-center">
              <StatusLegend counts={counts} />
              {r.coverage !== null && <span className="text-xs text-muted">Coverage <b className="text-ink num font-medium">{r.coverage}%</b></span>}
              {r.check !== null && <span className="text-xs text-muted">Checklist <b className="text-ink num font-medium">{r.check}%</b></span>}
            </div>
          </div>
        </div>
        {exam.notes && <p className="mt-4 text-[13px] text-muted bg-sunken rounded-md p-3 whitespace-pre-wrap">{exam.notes}</p>}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_320px] gap-4">
        <div className="space-y-4 min-w-0">
          <div className="flex items-center justify-between">
            <h3 className="section-title">Syllabus</h3>
            <Button size="sm" variant="soft" icon={Plus} onClick={() => setAddSubject(true)}>Add subject</Button>
          </div>
          {exam.subjects.length === 0 && <div className="card"><Empty compact icon={GraduationCap} title="No subjects yet" body="Import subjects from your Study Planner or add new ones, then break them into chapters and topics." action={<Button size="sm" variant="primary" icon={Plus} onClick={() => setAddSubject(true)}>Add subject</Button>} /></div>}
          {exam.subjects.map((s) => {
            const st = s.chapters.flatMap((c) => c.topics);
            const sp = st.length ? Math.round(st.reduce((a, t) => a + (t.status === 'revised' ? 1 : t.status === 'learning' ? 0.5 : 0), 0) / st.length * 100) : 0;
            return (
              <section key={s.id} className="card p-4">
                <div className="flex items-center gap-2.5 mb-3">
                  <span className="h-3 w-3 rounded-sm" style={{ background: s.color }} />
                  <h4 className="text-[14px] font-semibold flex-1 truncate">{s.name}</h4>
                  <span className="text-xs text-muted num">{sp}% · {st.length} topics</span>
                  <Button size="icon-sm" variant="ghost" icon={Trash2} aria-label={`Remove ${s.name}`} onClick={async () => {
                    if (await confirm({ title: `Remove ${s.name} from this exam?`, body: 'Its chapters and topic progress for this exam will be removed.', confirmLabel: 'Remove', danger: true }))
                      update('exams', exam.id, (e) => ({ subjects: e.subjects.filter((x) => x.id !== s.id) }));
                  }} />
                </div>
                <ChapterList
                  chapters={s.chapters}
                  onAddChapter={(title) => setSubj(s.id, (x) => ({ ...x, chapters: [...x.chapters, { id: uid(), title, topics: [] }] }))}
                  onRenameChapter={(cid, title) => setSubj(s.id, (x) => ({ ...x, chapters: x.chapters.map((c) => (c.id === cid ? { ...c, title } : c)) }))}
                  onDeleteChapter={(cid) => setSubj(s.id, (x) => ({ ...x, chapters: x.chapters.filter((c) => c.id !== cid) }))}
                  onAddTopic={(cid, title) => setSubj(s.id, (x) => ({ ...x, chapters: x.chapters.map((c) => (c.id === cid ? { ...c, topics: [...c.topics, { id: uid(), title, status: 'not_started' }] } : c)) }))}
                  onSetTopic={(cid, tid, status) => setSubj(s.id, (x) => ({ ...x, chapters: x.chapters.map((c) => (c.id === cid ? { ...c, topics: c.topics.map((t) => (t.id === tid ? { ...t, status } : t)) } : c)) }))}
                  onRenameTopic={(cid, tid, title) => setSubj(s.id, (x) => ({ ...x, chapters: x.chapters.map((c) => (c.id === cid ? { ...c, topics: c.topics.map((t) => (t.id === tid ? { ...t, title } : t)) } : c)) }))}
                  onDeleteTopic={(cid, tid) => setSubj(s.id, (x) => ({ ...x, chapters: x.chapters.map((c) => (c.id === cid ? { ...c, topics: c.topics.filter((t) => t.id !== tid) } : c)) }))}
                />
              </section>
            );
          })}
        </div>
        <div className="space-y-4">
          <Card title="Revision checklist" icon={ListChecks} action={<span className="text-xs text-muted num">{exam.checklist.filter((c) => c.done).length}/{exam.checklist.length}</span>}>
            <CheckList items={exam.checklist} onChange={(checklist) => update('exams', exam.id, { checklist })} placeholder="e.g. Solve last 3 years’ papers" />
          </Card>
          <Card title="Important questions" icon={HelpCircle} action={<span className="text-xs text-muted num">{exam.questions.filter((c) => c.done).length}/{exam.questions.length} practised</span>}>
            <CheckList items={exam.questions} onChange={(questions) => update('exams', exam.id, { questions })} placeholder="Add a question to practise" />
          </Card>
        </div>
      </div>
      <ExamModal open={editing} onClose={() => setEditing(false)} exam={exam} onCreated={() => {}} />
      <AddSubjectModal open={addSubject} onClose={() => setAddSubject(false)} exam={exam} />
    </div>
  );
}

export default function Exams() {
  const exams = useData((s) => s.exams);
  const [params, setParams] = useSearchParams();
  const [modal, setModal] = useState(false);
  const [showPast, setShowPast] = useState(false);
  const today = todayStr();
  const upcoming = useMemo(() => exams.filter((e) => e.date >= today).sort((a, b) => a.date.localeCompare(b.date)), [exams, today]);
  const past = useMemo(() => exams.filter((e) => e.date < today).sort((a, b) => b.date.localeCompare(a.date)), [exams, today]);
  const selectedId = params.get('id');
  const selected = exams.find((e) => e.id === selectedId) ?? (typeof window !== 'undefined' && window.innerWidth >= 1024 ? upcoming[0] ?? past[0] : undefined);
  const select = (id: string | null) => { const p = new URLSearchParams(params); if (id) p.set('id', id); else p.delete('id'); setParams(p, { replace: !id }); };

  const ExamCard = ({ e }: { e: Exam }) => {
    const r = examReadiness(e);
    const n = daysUntil(e.date);
    return (
      <button onClick={() => select(e.id)} className={cn('w-full text-left rounded-md border p-3 transition-colors', selected?.id === e.id ? 'border-primary/40 bg-soft/60' : 'border-line bg-surface hover:border-muted/40')}>
        <div className="flex items-start justify-between gap-2">
          <p className="text-[13.5px] font-medium leading-5">{e.name}</p>
          <span className={cn('text-2xs font-medium num shrink-0 px-1.5 h-5 inline-flex items-center rounded', n < 0 ? 'bg-sunken text-muted' : n <= 3 ? 'bg-danger/10 text-danger' : n <= 10 ? 'bg-warn/10 text-warn' : 'bg-sunken text-muted')}>{countdown(e.date)}</span>
        </div>
        <p className="text-xs text-muted mt-0.5">{format(fromDateStr(e.date), 'EEE, d MMM yyyy')}</p>
        <div className="flex items-center gap-2 mt-2.5">
          <Progress value={r.score ?? 0} size="sm" className="flex-1" />
          <span className="text-2xs text-muted num">{r.score === null ? '—' : `${r.score}%`}</span>
        </div>
      </button>
    );
  };

  return (
    <div>
      <PageHeader title="Exam Center" subtitle="Countdowns, syllabus coverage, revision and practice questions" actions={<Button variant="primary" icon={Plus} onClick={() => setModal(true)}>Add exam</Button>} />
      {exams.length === 0 ? (
        <div className="card"><Empty icon={GraduationCap} title="No exams yet" body="Add an exam to get a countdown, a syllabus tracker and an honest readiness indicator." action={<Button variant="primary" icon={Plus} onClick={() => setModal(true)}>Add exam</Button>} /></div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-4">
          <aside className={cn('space-y-2', selectedId && 'hidden lg:block')}>
            {upcoming.length > 0 && <p className="text-2xs font-medium uppercase tracking-wider text-muted px-1">Upcoming</p>}
            {upcoming.map((e) => <ExamCard key={e.id} e={e} />)}
            {past.length > 0 && (
              <>
                <button onClick={() => setShowPast((v) => !v)} className="text-2xs font-medium uppercase tracking-wider text-muted px-1 pt-3 hover:text-ink">Past exams ({past.length}) {showPast ? '−' : '+'}</button>
                {showPast && past.map((e) => <ExamCard key={e.id} e={e} />)}
              </>
            )}
          </aside>
          <div className={cn('min-w-0', !selectedId && 'hidden lg:block')}>
            {selected ? <ExamDetail exam={selected} onBack={() => select(null)} /> : <div className="card"><Empty icon={GraduationCap} title="Select an exam" /></div>}
          </div>
        </div>
      )}
      <ExamModal open={modal} onClose={() => setModal(false)} onCreated={(id) => select(id)} />
    </div>
  );
}

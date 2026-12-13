import { useEffect, useMemo, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { format, parseISO, startOfWeek, endOfWeek } from 'date-fns';
import { BookOpen, Plus, Pencil, Trash2, Clock, CalendarRange, History, MoreHorizontal, Timer, Target } from 'lucide-react';
import type { ScheduleSlot, StudySession, Subject } from '@/lib/types';
import { useData, newSession } from '@/store/data';
import { usePrefs } from '@/store/prefs';
import { toast, confirm } from '@/store/ui';
import { subjectProgress, syllabusProgress, studyMinutesBetween, sessionDay, isCounted } from '@/lib/metrics';
import { cn, fmtMinutes, fmtTime, hours1, minutesOf, pct, PALETTE, toDateStr, todayStr, uid, relDay, daysUntil } from '@/lib/utils';
import { Button, Card, ColorPicker, Empty, Field, Input, Menu, Modal, PageHeader, Progress, Ring, Segmented, Select, Textarea } from '@/components/ui';
import { ChapterList, StackedStatusBar, StatusLegend } from '@/components/Syllabus';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function SubjectModal({ open, onClose, subject }: { open: boolean; onClose: () => void; subject?: Subject }) {
  const add = useData((s) => s.add);
  const update = useData((s) => s.update);
  const count = useData((s) => s.subjects.length);
  const [name, setName] = useState('');
  const [color, setColor] = useState(PALETTE[0]);
  const [hours, setHours] = useState('4');
  const [goal, setGoal] = useState('');
  const [chapters, setChapters] = useState('');
  const [err, setErr] = useState('');
  useEffect(() => {
    if (!open) return;
    setName(subject?.name ?? ''); setColor(subject?.color ?? PALETTE[(count + 2) % PALETTE.length]);
    setHours(String(subject?.weeklyGoalHours ?? 4)); setGoal(subject?.goal ?? ''); setChapters(''); setErr('');
  }, [open, subject, count]);
  const save = () => {
    if (!name.trim()) return setErr('Name your subject.');
    const h = Number(hours);
    if (!isFinite(h) || h < 0 || h > 100) return setErr('Weekly hours must be between 0 and 100.');
    if (subject) update('subjects', subject.id, { name: name.trim(), color, weeklyGoalHours: h, goal: goal.trim() });
    else {
      add('subjects', {
        id: uid(), name: name.trim(), color, weeklyGoalHours: h, goal: goal.trim(), createdAt: new Date().toISOString(),
        chapters: chapters.split('\n').map((c) => c.trim()).filter(Boolean).map((title) => ({ id: uid(), title, topics: [] })),
      });
      toast('Subject added', { tone: 'success' });
    }
    onClose();
  };
  return (
    <Modal open={open} onClose={onClose} title={subject ? 'Edit subject' : 'Add subject'}
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" onClick={save}>{subject ? 'Save' : 'Add subject'}</Button></>}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <Field label="Subject name" error={err}>{(id) => <Input id={id} data-autofocus value={name} onChange={(e) => { setName(e.target.value); setErr(''); }} placeholder="e.g. Organic Chemistry" maxLength={60} />}</Field>
        <div><p className="label">Color</p><ColorPicker value={color} onChange={setColor} colors={PALETTE} /></div>
        <Field label="Weekly study goal (hours)">{(id) => <Input id={id} type="number" min={0} max={100} step={0.5} value={hours} onChange={(e) => setHours(e.target.value)} />}</Field>
        <Field label="Subject goal" hint="Optional — e.g. “Score 90+ in finals”">{(id) => <Input id={id} value={goal} onChange={(e) => setGoal(e.target.value)} maxLength={120} />}</Field>
        {!subject && <Field label="Chapters" hint="Optional — one per line. You can add topics afterwards.">{(id) => <Textarea id={id} rows={4} value={chapters} onChange={(e) => setChapters(e.target.value)} placeholder={'Unit 1: Kinematics\nUnit 2: Dynamics'} />}</Field>}
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  );
}

function SessionModal({ open, onClose, defaultSubject }: { open: boolean; onClose: () => void; defaultSubject?: string }) {
  const subjects = useData((s) => s.subjects);
  const add = useData((s) => s.add);
  const [subjectId, setSubjectId] = useState('');
  const [date, setDate] = useState(todayStr());
  const [time, setTime] = useState('');
  const [minutes, setMinutes] = useState('45');
  const [label, setLabel] = useState('');
  const [err, setErr] = useState('');
  useEffect(() => { if (open) { setSubjectId(defaultSubject ?? subjects[0]?.id ?? ''); setDate(todayStr()); setTime(format(new Date(), 'HH:mm')); setMinutes('45'); setLabel(''); setErr(''); } }, [open, defaultSubject, subjects]);
  const save = () => {
    const m = Number(minutes);
    if (!isFinite(m) || m < 1 || m > 960) return setErr('Duration must be between 1 and 960 minutes.');
    if (!date) return setErr('Pick a date.');
    if (date > todayStr()) return setErr('You can only log sessions that already happened.');
    const [y, mo, d] = date.split('-').map(Number);
    const [hh, mm] = (time || '12:00').split(':').map(Number);
    add('sessions', newSession({ subjectId: subjectId || null, label: label.trim(), start: new Date(y, mo - 1, d, hh, mm).toISOString(), minutes: Math.round(m), plannedMin: Math.round(m), source: 'manual' }));
    toast(`Logged ${fmtMinutes(m)} of study`, { tone: 'success' });
    onClose();
  };
  return (
    <Modal open={open} onClose={onClose} title="Log a study session" description="Record time you studied away from the focus timer"
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" onClick={save}>Log session</Button></>}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <Field label="Subject">{(id) => <Select id={id} value={subjectId} onChange={(e) => setSubjectId(e.target.value)}><option value="">General / no subject</option>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>}</Field>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Date">{(id) => <Input id={id} type="date" max={todayStr()} value={date} onChange={(e) => setDate(e.target.value)} />}</Field>
          <Field label="Start time">{(id) => <Input id={id} type="time" value={time} onChange={(e) => setTime(e.target.value)} />}</Field>
          <Field label="Minutes" error={err}>{(id) => <Input id={id} type="number" min={1} max={960} value={minutes} onChange={(e) => { setMinutes(e.target.value); setErr(''); }} />}</Field>
        </div>
        <Field label="What did you work on?">{(id) => <Input id={id} value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Optional" maxLength={120} />}</Field>
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  );
}

function SlotModal({ open, onClose, slot }: { open: boolean; onClose: () => void; slot?: Partial<ScheduleSlot> }) {
  const subjects = useData((s) => s.subjects);
  const add = useData((s) => s.add);
  const update = useData((s) => s.update);
  const remove = useData((s) => s.remove);
  const [d, setD] = useState<ScheduleSlot>({ id: '', subjectId: '', weekday: 1, start: '17:00', end: '18:00' });
  const [err, setErr] = useState('');
  useEffect(() => { if (open) { setD({ id: uid(), subjectId: subjects[0]?.id ?? '', weekday: 1, start: '17:00', end: '18:00', ...slot } as ScheduleSlot); setErr(''); } }, [open, slot, subjects]);
  const save = () => {
    if (!d.subjectId) return setErr('Pick a subject.');
    if (d.end <= d.start) return setErr('End time must be after start time.');
    if (slot?.id) update('schedule', d.id, d); else add('schedule', d);
    onClose();
  };
  return (
    <Modal open={open} onClose={onClose} title={slot?.id ? 'Edit study block' : 'Add study block'} size="sm"
      footer={<>
        {slot?.id && <Button variant="ghost" icon={Trash2} className="mr-auto text-danger hover:text-danger" onClick={() => { remove('schedule', d.id); onClose(); }}>Delete</Button>}
        <Button onClick={onClose}>Cancel</Button><Button variant="primary" onClick={save}>Save</Button>
      </>}>
      <div className="space-y-4">
        <Field label="Subject" error={err}>{(id) => <Select id={id} value={d.subjectId} onChange={(e) => setD({ ...d, subjectId: e.target.value })}>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>}</Field>
        <Field label="Day">{(id) => <Select id={id} value={d.weekday} onChange={(e) => setD({ ...d, weekday: Number(e.target.value) })}>{WEEKDAYS.map((w, i) => <option key={w} value={i}>{w}</option>)}</Select>}</Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Start">{(id) => <Input id={id} type="time" value={d.start} onChange={(e) => setD({ ...d, start: e.target.value })} />}</Field>
          <Field label="End">{(id) => <Input id={id} type="time" value={d.end} onChange={(e) => setD({ ...d, end: e.target.value })} />}</Field>
        </div>
      </div>
    </Modal>
  );
}

function SubjectDetail({ subject }: { subject: Subject }) {
  const update = useData((s) => s.update);
  const sessions = useData((s) => s.sessions);
  const ws = usePrefs((s) => s.weekStartsOn);
  const pr = subjectProgress(subject);
  const weekStart = toDateStr(startOfWeek(new Date(), { weekStartsOn: ws }));
  const weekEnd = toDateStr(endOfWeek(new Date(), { weekStartsOn: ws }));
  const weekMin = studyMinutesBetween(sessions.filter((x) => x.subjectId === subject.id), weekStart, weekEnd);
  const totalMin = sessions.filter((x) => x.subjectId === subject.id && isCounted(x)).reduce((a, x) => a + x.minutes, 0);
  const setChapters = (fn: (c: Subject['chapters']) => Subject['chapters']) => update('subjects', subject.id, (s) => ({ chapters: fn(s.chapters) }));
  const now = new Date().toISOString();

  return (
    <div className="space-y-4">
      <div className="card p-4 sm:p-5">
        <div className="flex items-start gap-4">
          <Ring value={pr.pct} size={64} stroke={6} color={subject.color}><span className="text-sm font-semibold num">{pr.pct}%</span></Ring>
          <div className="flex-1 min-w-0">
            <h2 className="text-lg font-semibold tracking-tight truncate">{subject.name}</h2>
            {subject.goal && <p className="text-[13px] text-muted flex items-center gap-1.5 mt-0.5"><Target size={13} />{subject.goal}</p>}
            <div className="mt-3"><StackedStatusBar counts={pr.counts} /></div>
            <div className="mt-2"><StatusLegend counts={pr.counts} /></div>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-4 mt-5 pt-4 border-t border-line">
          <div><p className="text-xs text-muted">This week</p><p className="font-semibold num mt-0.5">{fmtMinutes(weekMin)}<span className="text-muted font-normal text-xs"> / {subject.weeklyGoalHours}h</span></p><Progress value={pct(weekMin, subject.weeklyGoalHours * 60)} size="sm" className="mt-1.5" color={subject.color} /></div>
          <div><p className="text-xs text-muted">All time</p><p className="font-semibold num mt-0.5">{hours1(totalMin)}h</p></div>
          <div><p className="text-xs text-muted">Topics</p><p className="font-semibold num mt-0.5">{pr.total}</p></div>
        </div>
      </div>
      <div>
        <h3 className="section-title mb-2">Syllabus</h3>
        <ChapterList
          chapters={subject.chapters}
          onAddChapter={(title) => setChapters((c) => [...c, { id: uid(), title, topics: [] }])}
          onRenameChapter={(id, title) => setChapters((c) => c.map((x) => (x.id === id ? { ...x, title } : x)))}
          onDeleteChapter={async (id) => {
            const ch = subject.chapters.find((x) => x.id === id);
            if (ch && ch.topics.length && !(await confirm({ title: `Delete “${ch.title}”?`, body: `Its ${ch.topics.length} topics and their progress will be removed.`, confirmLabel: 'Delete', danger: true }))) return;
            setChapters((c) => c.filter((x) => x.id !== id));
          }}
          onAddTopic={(cid, title) => setChapters((c) => c.map((x) => (x.id === cid ? { ...x, topics: [...x.topics, { id: uid(), title, status: 'not_started', revisions: 0, lastRevised: null }] } : x)))}
          onSetTopic={(cid, tid, status) => setChapters((c) => c.map((x) => (x.id === cid ? { ...x, topics: x.topics.map((t) => (t.id === tid ? { ...t, status, revisions: status === 'revised' && t.status !== 'revised' ? t.revisions + 1 : t.revisions, lastRevised: status === 'revised' ? now : t.lastRevised } : t)) } : x)))}
          onRenameTopic={(cid, tid, title) => setChapters((c) => c.map((x) => (x.id === cid ? { ...x, topics: x.topics.map((t) => (t.id === tid ? { ...t, title } : t)) } : x)))}
          onDeleteTopic={(cid, tid) => setChapters((c) => c.map((x) => (x.id === cid ? { ...x, topics: x.topics.filter((t) => t.id !== tid) } : x)))}
        />
      </div>
    </div>
  );
}

export default function Study() {
  const subjects = useData((s) => s.subjects);
  const sessions = useData((s) => s.sessions);
  const schedule = useData((s) => s.schedule);
  const tasks = useData((s) => s.tasks);
  const exams = useData((s) => s.exams);
  const removeSubject = useData((s) => s.removeSubject);
  const removeSession = useData((s) => s.remove);
  const restore = useData((s) => s.restore);
  const ws = usePrefs((s) => s.weekStartsOn);
  const h24 = usePrefs((s) => s.timeFormat === '24');
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') as 'subjects' | 'timetable' | 'sessions') || 'subjects';
  const selectedId = params.get('subject') ?? subjects[0]?.id;
  const selected = subjects.find((s) => s.id === selectedId) ?? subjects[0];
  const [subjectModal, setSubjectModal] = useState<{ open: boolean; subject?: Subject }>({ open: false });
  const [sessionModal, setSessionModal] = useState(false);
  const [slotModal, setSlotModal] = useState<{ open: boolean; slot?: Partial<ScheduleSlot> }>({ open: false });
  const setTab = (t: string) => { const p = new URLSearchParams(params); p.set('tab', t); setParams(p, { replace: true }); };
  const selectSubject = (id: string) => { const p = new URLSearchParams(params); p.set('subject', id); p.set('tab', 'subjects'); setParams(p, { replace: true }); };

  const overall = syllabusProgress(subjects);
  const weekStart = toDateStr(startOfWeek(new Date(), { weekStartsOn: ws }));
  const weekEnd = toDateStr(endOfWeek(new Date(), { weekStartsOn: ws }));
  const weekMin = studyMinutesBetween(sessions, weekStart, weekEnd);
  const weekGoal = subjects.reduce((a, s) => a + s.weeklyGoalHours, 0) * 60;
  const plannedMin = schedule.reduce((a, s) => a + Math.max(0, minutesOf(s.end) - minutesOf(s.start)), 0);
  const academicDeadlines = useMemo(() => {
    const today = todayStr();
    const t = tasks.filter((x) => x.status !== 'done' && x.subjectId && x.due && x.due >= today).map((x) => ({ id: x.id, title: x.title, date: x.due!, subj: subjects.find((s) => s.id === x.subjectId) }));
    const e = exams.filter((x) => x.date >= today).map((x) => ({ id: x.id, title: x.name, date: x.date, subj: undefined }));
    return [...t, ...e].sort((a, b) => a.date.localeCompare(b.date)).slice(0, 6);
  }, [tasks, exams, subjects]);
  const sortedSessions = useMemo(() => [...sessions].sort((a, b) => b.start.localeCompare(a.start)), [sessions]);
  const [sessionLimit, setSessionLimit] = useState(30);
  const orderedDays = [...Array(7)].map((_, i) => (i + ws) % 7);

  return (
    <div>
      <PageHeader title="Study Planner" subtitle="Subjects, syllabus progress, weekly timetable and study log"
        actions={<>
          <Button icon={Clock} onClick={() => setSessionModal(true)}>Log session</Button>
          <Button variant="primary" icon={Plus} onClick={() => setSubjectModal({ open: true })}>Add subject</Button>
        </>} />

      {subjects.length === 0 ? (
        <div className="card"><Empty icon={BookOpen} title="Add your first subject" body="Break each subject into chapters and topics, then track them from Not started → Learning → Revised." action={<Button variant="primary" icon={Plus} onClick={() => setSubjectModal({ open: true })}>Add subject</Button>} /></div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-5">
            <div className="card p-4 flex items-center gap-4 md:col-span-1">
              <Ring value={overall.pct} size={64} stroke={6}><span className="text-sm font-semibold num">{overall.pct}%</span></Ring>
              <div className="min-w-0 flex-1">
                <p className="text-xs text-muted">Overall syllabus</p>
                <p className="text-[13px] mt-0.5"><b className="num">{overall.counts.revised}</b> revised · <b className="num">{overall.counts.learning}</b> learning · <b className="num">{overall.counts.not_started}</b> to start</p>
                <div className="mt-2"><StackedStatusBar counts={overall.counts} /></div>
              </div>
            </div>
            <div className="card p-4">
              <p className="text-xs text-muted">Studied this week</p>
              <p className="text-xl font-semibold num mt-1">{fmtMinutes(weekMin)}<span className="text-[13px] text-muted font-normal"> / {hours1(weekGoal)}h goal</span></p>
              <Progress value={pct(weekMin, weekGoal)} className="mt-2.5" />
              <p className="text-2xs text-muted mt-1.5">Timetable plans {hours1(plannedMin)}h per week</p>
            </div>
            <div className="card p-4">
              <p className="text-xs text-muted mb-2">Upcoming academic deadlines</p>
              {academicDeadlines.length === 0 ? <p className="text-[13px] text-muted">Nothing due.</p> : (
                <ul className="space-y-1">
                  {academicDeadlines.slice(0, 3).map((d) => (
                    <li key={d.id} className="flex items-center gap-2 text-[13px]">
                      <span className="h-1.5 w-1.5 rounded-full shrink-0" style={{ background: d.subj?.color ?? 'rgb(var(--danger))' }} />
                      <span className="truncate flex-1">{d.title}</span>
                      <span className={cn('text-xs num', daysUntil(d.date) <= 2 ? 'text-warn' : 'text-muted')}>{relDay(d.date)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <Segmented className="mb-4" value={tab} onChange={setTab} options={[
            { value: 'subjects', label: 'Subjects & syllabus', icon: BookOpen }, { value: 'timetable', label: 'Weekly timetable', icon: CalendarRange }, { value: 'sessions', label: 'Study log', icon: History },
          ]} />

          {tab === 'subjects' && (
            <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-4">
              <nav className="flex lg:flex-col gap-1.5 overflow-x-auto scroll-thin pb-1 lg:pb-0" aria-label="Subjects">
                {subjects.map((s) => {
                  const p = subjectProgress(s);
                  return (
                    <div key={s.id} className={cn('group flex items-center gap-2.5 rounded-md border px-3 py-2.5 cursor-pointer shrink-0 min-w-[200px] lg:min-w-0 transition-colors', selected?.id === s.id ? 'border-primary/40 bg-soft/60' : 'border-line bg-surface hover:border-muted/40')}
                      onClick={() => selectSubject(s.id)} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && selectSubject(s.id)}>
                      <span className="h-8 w-1 rounded-full shrink-0" style={{ background: s.color }} />
                      <div className="flex-1 min-w-0">
                        <p className="text-[13.5px] font-medium truncate">{s.name}</p>
                        <p className="text-2xs text-muted">{p.total} topics · {p.pct}%</p>
                      </div>
                      <Menu trigger={(pr) => <Button size="icon-sm" variant="ghost" icon={MoreHorizontal} aria-label={`${s.name} actions`} {...pr} />} items={[
                        { label: 'Edit subject', icon: Pencil, onClick: () => setSubjectModal({ open: true, subject: s }) },
                        { label: 'Log session', icon: Clock, onClick: () => { selectSubject(s.id); setSessionModal(true); } },
                        'sep',
                        { label: 'Delete subject', icon: Trash2, danger: true, onClick: async () => {
                          if (await confirm({ title: `Delete ${s.name}?`, body: 'Chapters, topics and timetable blocks for this subject will be removed. Tasks, notes and logged study time are kept but unlinked.', confirmLabel: 'Delete subject', danger: true })) {
                            removeSubject(s.id); toast('Subject deleted');
                          }
                        } },
                      ]} />
                    </div>
                  );
                })}
              </nav>
              <div className="min-w-0">{selected && <SubjectDetail subject={selected} />}</div>
            </div>
          )}

          {tab === 'timetable' && (
            <Card title="Weekly study timetable" icon={CalendarRange} action={<Button size="sm" variant="soft" icon={Plus} onClick={() => setSlotModal({ open: true })}>Add block</Button>}>
              <p className="text-xs text-muted -mt-1 mb-3">These recurring blocks appear in your Calendar and on the Overview schedule.</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2">
                {orderedDays.map((wd) => {
                  const slots = schedule.filter((s) => s.weekday === wd).sort((a, b) => a.start.localeCompare(b.start));
                  const mins = slots.reduce((a, s) => a + Math.max(0, minutesOf(s.end) - minutesOf(s.start)), 0);
                  return (
                    <div key={wd} className={cn('rounded-md border border-line p-2 min-h-[120px] bg-sunken/40', new Date().getDay() === wd && 'border-primary/40 bg-soft/40')}>
                      <div className="flex items-center justify-between px-1 mb-1.5">
                        <p className="text-xs font-semibold">{WEEKDAYS[wd].slice(0, 3)}</p>
                        <span className="text-2xs text-muted num">{mins ? fmtMinutes(mins) : ''}</span>
                      </div>
                      <div className="space-y-1.5">
                        {slots.map((sl) => {
                          const s = subjects.find((x) => x.id === sl.subjectId);
                          return (
                            <button key={sl.id} onClick={() => setSlotModal({ open: true, slot: sl })} className="w-full text-left rounded-[5px] px-2 py-1.5 border-l-[3px] bg-surface hover:shadow-card transition-shadow" style={{ borderColor: s?.color }}>
                              <p className="text-xs font-medium truncate">{s?.name ?? 'Subject'}</p>
                              <p className="text-2xs text-muted num">{fmtTime(sl.start, h24)}–{fmtTime(sl.end, h24)}</p>
                            </button>
                          );
                        })}
                        <button onClick={() => setSlotModal({ open: true, slot: { weekday: wd } })} className="w-full h-7 rounded-[5px] border border-dashed border-line text-muted hover:text-ink hover:border-muted/50 flex items-center justify-center" aria-label={`Add block on ${WEEKDAYS[wd]}`}><Plus size={13} /></button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          )}

          {tab === 'sessions' && (
            <Card title="Study log" icon={History} action={<div className="flex gap-2"><Link to="/focus"><Button size="sm" icon={Timer}>Focus timer</Button></Link><Button size="sm" variant="soft" icon={Plus} onClick={() => setSessionModal(true)}>Log session</Button></div>}>
              {sortedSessions.length === 0 ? <Empty compact icon={History} title="No study sessions yet" body="Use the Focus Room timer or log a session manually." /> : (
                <div className="-mx-4 overflow-x-auto">
                  <table className="w-full text-[13px] min-w-[520px]">
                    <thead><tr className="text-left text-xs text-muted border-b border-line"><th className="font-medium py-2 px-4">Date</th><th className="font-medium py-2">Subject</th><th className="font-medium py-2">Notes</th><th className="font-medium py-2">Source</th><th className="font-medium py-2 text-right">Duration</th><th className="w-10" /></tr></thead>
                    <tbody>
                      {sortedSessions.slice(0, sessionLimit).map((x: StudySession) => {
                        const s = subjects.find((y) => y.id === x.subjectId);
                        return (
                          <tr key={x.id} className="border-b border-line/60 last:border-0 group">
                            <td className="py-2 px-4 whitespace-nowrap">{relDay(sessionDay(x))} <span className="text-muted">· {fmtTime(format(parseISO(x.start), 'HH:mm'), h24)}</span></td>
                            <td className="py-2"><span className="inline-flex items-center gap-1.5">{s && <span className="h-2 w-2 rounded-sm" style={{ background: s.color }} />}{s?.name ?? <span className="text-muted">General</span>}</span></td>
                            <td className="py-2 text-muted truncate max-w-[200px]">{x.label || '—'}</td>
                            <td className="py-2 text-muted capitalize">{x.source}</td>
                            <td className="py-2 text-right num font-medium">{fmtMinutes(x.minutes)}</td>
                            <td className="py-2 pr-2 text-right">
                              <Button size="icon-sm" variant="ghost" icon={Trash2} aria-label="Delete session" className="sm:opacity-0 group-hover:opacity-100" onClick={() => {
                                const idx = useData.getState().sessions.findIndex((y) => y.id === x.id);
                                const r = removeSession('sessions', x.id);
                                if (r) toast('Session deleted', { action: { label: 'Undo', run: () => restore('sessions', r, idx) } });
                              }} />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  {sortedSessions.length > sessionLimit && <div className="text-center pt-3"><Button size="sm" variant="ghost" onClick={() => setSessionLimit((l) => l + 30)}>Show more</Button></div>}
                </div>
              )}
            </Card>
          )}
        </>
      )}

      <SubjectModal open={subjectModal.open} subject={subjectModal.subject} onClose={() => setSubjectModal({ open: false })} />
      <SessionModal open={sessionModal} onClose={() => setSessionModal(false)} defaultSubject={selected?.id} />
      <SlotModal open={slotModal.open} slot={slotModal.slot} onClose={() => setSlotModal({ open: false })} />
    </div>
  );
}

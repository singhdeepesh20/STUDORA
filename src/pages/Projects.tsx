import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { format } from 'date-fns';
import { FolderKanban, Plus, Pencil, Trash2, ChevronLeft, CalendarDays, Flag, MoreHorizontal, Columns3, LayoutList, Milestone as MilestoneIcon, X } from 'lucide-react';
import type { Milestone, Priority, Project, ProjectStatus, ProjectType } from '@/lib/types';
import { useData } from '@/store/data';
import { useUI, toast, confirm } from '@/store/ui';
import { PRIORITIES, PROJECT_STATUS, PROJECT_TYPES, priorityMeta } from '@/lib/meta';
import { projectProgress } from '@/lib/metrics';
import { cn, daysUntil, fromDateStr, PALETTE, relDay, uid } from '@/lib/utils';
import { Badge, Button, Card, Checkbox, ColorPicker, Empty, Field, Input, Menu, Modal, PageHeader, Progress, Segmented, Select, Textarea } from '@/components/ui';
import { TaskBoard } from '@/components/tasks/TaskBoard';
import { TaskRow } from '@/components/tasks/TaskRow';

const statusTone: Record<ProjectStatus, 'neutral' | 'green' | 'amber' | 'blue'> = { planning: 'neutral', active: 'blue', on_hold: 'amber', completed: 'green' };
const statusLabel = (s: ProjectStatus) => PROJECT_STATUS.find((x) => x.value === s)!.label;
const typeLabel = (t: ProjectType) => PROJECT_TYPES.find((x) => x.value === t)!.label;

function ProjectModal({ open, onClose, project, onCreated }: { open: boolean; onClose: () => void; project?: Project; onCreated?: (id: string) => void }) {
  const add = useData((s) => s.add);
  const update = useData((s) => s.update);
  const count = useData((s) => s.projects.length);
  const blank = { name: '', description: '', type: 'academic' as ProjectType, status: 'active' as ProjectStatus, priority: 'medium' as Priority, startDate: format(new Date(), 'yyyy-MM-dd'), deadline: '', color: PALETTE[(count + 1) % PALETTE.length] };
  const [d, setD] = useState(blank);
  const [err, setErr] = useState('');
  useEffect(() => {
    if (!open) return;
    setD(project ? { name: project.name, description: project.description, type: project.type, status: project.status, priority: project.priority, startDate: project.startDate ?? '', deadline: project.deadline ?? '', color: project.color } : blank);
    setErr('');
  }, [open, project]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = () => {
    if (!d.name.trim()) return setErr('Name your project.');
    if (d.startDate && d.deadline && d.deadline < d.startDate) return setErr('Deadline can’t be before the start date.');
    const patch = { ...d, name: d.name.trim(), startDate: d.startDate || null, deadline: d.deadline || null };
    if (project) update('projects', project.id, patch);
    else { const id = uid(); add('projects', { id, ...patch, milestones: [], createdAt: new Date().toISOString() }); onCreated?.(id); toast('Project created', { tone: 'success' }); }
    onClose();
  };
  return (
    <Modal open={open} onClose={onClose} title={project ? 'Edit project' : 'New project'}
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" onClick={save}>{project ? 'Save' : 'Create project'}</Button></>}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <Field label="Project name" error={err}>{(id) => <Input id={id} data-autofocus value={d.name} onChange={(e) => { setD({ ...d, name: e.target.value }); setErr(''); }} placeholder="e.g. Final year thesis, Learn React" maxLength={80} />}</Field>
        <Field label="Description">{(id) => <Textarea id={id} rows={2} value={d.description} onChange={(e) => setD({ ...d, description: e.target.value })} placeholder="What does done look like?" />}</Field>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Type">{(id) => <Select id={id} value={d.type} onChange={(e) => setD({ ...d, type: e.target.value as ProjectType })}>{PROJECT_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}</Select>}</Field>
          <Field label="Status">{(id) => <Select id={id} value={d.status} onChange={(e) => setD({ ...d, status: e.target.value as ProjectStatus })}>{PROJECT_STATUS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}</Select>}</Field>
          <Field label="Priority">{(id) => <Select id={id} value={d.priority} onChange={(e) => setD({ ...d, priority: e.target.value as Priority })}>{PRIORITIES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}</Select>}</Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Start date">{(id) => <Input id={id} type="date" value={d.startDate} onChange={(e) => setD({ ...d, startDate: e.target.value })} />}</Field>
          <Field label="Deadline">{(id) => <Input id={id} type="date" value={d.deadline} onChange={(e) => setD({ ...d, deadline: e.target.value })} />}</Field>
        </div>
        <div><p className="label">Color</p><ColorPicker value={d.color} onChange={(color) => setD({ ...d, color })} colors={PALETTE} /></div>
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  );
}

function Milestones({ project }: { project: Project }) {
  const update = useData((s) => s.update);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const set = (ms: Milestone[]) => update('projects', project.id, { milestones: ms });
  const sorted = [...project.milestones].sort((a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999'));
  return (
    <Card title="Milestones" icon={MilestoneIcon} action={<span className="text-xs text-muted num">{project.milestones.filter((m) => m.done).length}/{project.milestones.length}</span>}>
      {sorted.length > 0 && (
        <ol className="relative ml-2 border-l border-line space-y-3 py-1 mb-3">
          {sorted.map((m) => (
            <li key={m.id} className="relative pl-5 group">
              <span className={cn('absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-surface', m.done ? 'bg-accent' : 'bg-line')} />
              <div className="flex items-start gap-2">
                <Checkbox size={16} checked={m.done} label={m.title} onChange={() => set(project.milestones.map((x) => (x.id === m.id ? { ...x, done: !x.done } : x)))} />
                <div className="flex-1 min-w-0">
                  <p className={cn('text-[13px] leading-4', m.done && 'line-through text-muted')}>{m.title}</p>
                  {m.date && <p className={cn('text-2xs mt-0.5', !m.done && daysUntil(m.date) < 0 ? 'text-danger' : 'text-muted')}>{format(fromDateStr(m.date), 'd MMM yyyy')}</p>}
                </div>
                <Button size="icon-sm" variant="ghost" icon={X} aria-label="Remove milestone" className="sm:opacity-0 group-hover:opacity-100 -mt-1" onClick={() => set(project.milestones.filter((x) => x.id !== m.id))} />
              </div>
            </li>
          ))}
        </ol>
      )}
      <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (!title.trim()) return; set([...project.milestones, { id: uid(), title: title.trim(), date: date || null, done: false }]); setTitle(''); setDate(''); }}>
        <input className="input h-8 flex-1 min-w-[140px]" placeholder="Add milestone" aria-label="Milestone title" value={title} onChange={(e) => setTitle(e.target.value)} />
        <input className="input h-8 w-[140px]" type="date" aria-label="Milestone date" value={date} onChange={(e) => setDate(e.target.value)} />
        <Button size="sm" type="submit" icon={Plus}>Add</Button>
      </form>
    </Card>
  );
}

function ProjectDetail({ project, onBack }: { project: Project; onBack: () => void }) {
  const tasks = useData((s) => s.tasks);
  const update = useData((s) => s.update);
  const removeProject = useData((s) => s.removeProject);
  const openQuickAdd = useUI((s) => s.openQuickAdd);
  const [edit, setEdit] = useState(false);
  const [view, setView] = useState<'board' | 'list'>('board');
  const ptasks = useMemo(() => tasks.filter((t) => t.projectId === project.id), [tasks, project.id]);
  const pr = projectProgress(project, tasks);
  const pm = priorityMeta(project.priority);

  return (
    <div>
      <button onClick={onBack} className="inline-flex items-center gap-1 text-[13px] text-muted hover:text-ink mb-3"><ChevronLeft size={15} />All projects</button>
      <div className="card p-4 sm:p-5 mb-4">
        <div className="flex items-start gap-3">
          <span className="h-10 w-10 rounded-md flex items-center justify-center shrink-0" style={{ background: `${project.color}1f`, color: project.color }}><FolderKanban size={19} /></span>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg font-semibold tracking-tight">{project.name}</h2>
              <Badge tone={statusTone[project.status]}>{statusLabel(project.status)}</Badge>
              <Badge>{typeLabel(project.type)}</Badge>
            </div>
            {project.description && <p className="text-[13px] text-muted mt-1 whitespace-pre-wrap">{project.description}</p>}
          </div>
          <Menu trigger={(p) => <Button size="icon-sm" variant="ghost" icon={MoreHorizontal} aria-label="Project actions" {...p} />} items={[
            { label: 'Edit project', icon: Pencil, onClick: () => setEdit(true) },
            ...PROJECT_STATUS.filter((s) => s.value !== project.status).map((s) => ({ label: `Mark as ${s.label.toLowerCase()}`, onClick: () => update('projects', project.id, { status: s.value }) })),
            'sep' as const,
            { label: 'Delete project', icon: Trash2, danger: true, onClick: async () => {
              if (!(await confirm({ title: `Delete ${project.name}?`, body: ptasks.length ? `This project has ${ptasks.length} task(s). They’ll be kept in Tasks without a project.` : 'This cannot be undone.', confirmLabel: 'Delete project', danger: true }))) return;
              removeProject(project.id, false); onBack(); toast('Project deleted');
            } },
          ]} />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-5 pt-4 border-t border-line">
          <div><p className="text-xs text-muted">Progress</p><p className="font-semibold num mt-0.5">{pr.pct}%</p><Progress value={pr.pct} size="sm" color={project.color} className="mt-1.5" /></div>
          <div><p className="text-xs text-muted">Tasks</p><p className="font-semibold num mt-0.5">{pr.done}/{pr.tasks} done</p></div>
          <div><p className="text-xs text-muted flex items-center gap-1"><CalendarDays size={12} />Timeline</p><p className="text-[13px] font-medium mt-0.5">{project.startDate ? format(fromDateStr(project.startDate), 'd MMM') : '—'} → {project.deadline ? format(fromDateStr(project.deadline), 'd MMM yyyy') : 'No deadline'}</p>
            {project.deadline && project.status !== 'completed' && <p className={cn('text-2xs', daysUntil(project.deadline) < 0 ? 'text-danger' : 'text-muted')}>{daysUntil(project.deadline) < 0 ? `${-daysUntil(project.deadline)} days overdue` : `${daysUntil(project.deadline)} days left`}</p>}
          </div>
          <div><p className="text-xs text-muted flex items-center gap-1"><Flag size={12} />Priority</p><p className="text-[13px] font-medium mt-0.5" style={{ color: pm.color }}>{pm.label}</p></div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_320px] gap-4">
        <div className="min-w-0">
          <div className="flex items-center justify-between mb-3">
            <h3 className="section-title">Tasks</h3>
            <div className="flex gap-2">
              <Segmented size="sm" value={view} onChange={setView} options={[{ value: 'board', label: 'Board', icon: Columns3 }, { value: 'list', label: 'List', icon: LayoutList }]} />
              <Button size="sm" variant="primary" icon={Plus} onClick={() => openQuickAdd({ projectId: project.id })}>Task</Button>
            </div>
          </div>
          {ptasks.length === 0 ? <div className="card"><Empty compact icon={Columns3} title="No tasks in this project" body="Break the project into small, concrete steps." action={<Button size="sm" icon={Plus} onClick={() => openQuickAdd({ projectId: project.id })}>Add task</Button>} /></div>
            : view === 'board' ? <TaskBoard tasks={ptasks} defaults={{ projectId: project.id }} />
            : <div className="card p-1.5 divide-y divide-line/60">{[...ptasks].sort((a, b) => (a.status === 'done' ? 1 : 0) - (b.status === 'done' ? 1 : 0) || (a.due ?? '9').localeCompare(b.due ?? '9')).map((t) => <TaskRow key={t.id} task={t} showProject={false} />)}</div>}
        </div>
        <Milestones project={project} />
      </div>
      <ProjectModal open={edit} onClose={() => setEdit(false)} project={project} />
    </div>
  );
}

export default function Projects() {
  const projects = useData((s) => s.projects);
  const tasks = useData((s) => s.tasks);
  const [params, setParams] = useSearchParams();
  const [modal, setModal] = useState(false);
  const [filter, setFilter] = useState<'all' | ProjectStatus>('all');
  const [type, setType] = useState<'' | ProjectType>('');
  const selected = projects.find((p) => p.id === params.get('id'));
  const select = (id: string | null) => { if (id) setParams({ id }); else setParams({}); };

  if (selected) return <ProjectDetail project={selected} onBack={() => select(null)} />;

  const list = projects
    .filter((p) => (filter === 'all' ? true : p.status === filter) && (!type || p.type === type))
    .sort((a, b) => (a.status === 'completed' ? 1 : 0) - (b.status === 'completed' ? 1 : 0) || (a.deadline ?? '9999').localeCompare(b.deadline ?? '9999'));

  return (
    <div>
      <PageHeader title="Projects" subtitle="Academic projects, internships, personal builds and skill roadmaps" actions={<Button variant="primary" icon={Plus} onClick={() => setModal(true)}>New project</Button>} />
      {projects.length === 0 ? (
        <div className="card"><Empty icon={FolderKanban} title="No projects yet" body="Group related tasks, set milestones and track progress for anything bigger than a single to-do." action={<Button variant="primary" icon={Plus} onClick={() => setModal(true)}>Create a project</Button>} /></div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2 mb-4">
            <Segmented size="sm" value={filter} onChange={setFilter} options={[{ value: 'all', label: 'All' }, ...PROJECT_STATUS.map((s) => ({ value: s.value, label: s.label }))]} />
            <Select className="h-8 w-auto text-[13px]" value={type} onChange={(e) => setType(e.target.value as ProjectType | '')} aria-label="Filter by type">
              <option value="">All types</option>{PROJECT_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </Select>
          </div>
          {list.length === 0 ? <div className="card"><Empty compact icon={FolderKanban} title="No projects match" /></div> : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {list.map((p) => {
                const pr = projectProgress(p, tasks);
                const open = tasks.filter((t) => t.projectId === p.id && t.status !== 'done').length;
                return (
                  <button key={p.id} onClick={() => select(p.id)} className="card card-interactive p-4 text-left flex flex-col">
                    <div className="flex items-start gap-3">
                      <span className="h-9 w-9 rounded-md flex items-center justify-center shrink-0" style={{ background: `${p.color}1f`, color: p.color }}><FolderKanban size={17} /></span>
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-[14px] truncate">{p.name}</p>
                        <p className="text-xs text-muted">{typeLabel(p.type)}</p>
                      </div>
                      <Badge tone={statusTone[p.status]}>{statusLabel(p.status)}</Badge>
                    </div>
                    {p.description && <p className="text-[13px] text-muted mt-3 line-clamp-2">{p.description}</p>}
                    <div className="mt-auto pt-4">
                      <div className="flex items-center justify-between text-xs mb-1.5"><span className="text-muted">{open} open task{open === 1 ? '' : 's'} · {p.milestones.filter((m) => m.done).length}/{p.milestones.length} milestones</span><span className="num font-medium">{pr.pct}%</span></div>
                      <Progress value={pr.pct} color={p.color} />
                      {p.deadline && <p className={cn('text-2xs mt-2', p.status !== 'completed' && daysUntil(p.deadline) < 0 ? 'text-danger' : 'text-muted')}>Due {relDay(p.deadline)}</p>}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </>
      )}
      <ProjectModal open={modal} onClose={() => setModal(false)} onCreated={(id) => select(id)} />
    </div>
  );
}

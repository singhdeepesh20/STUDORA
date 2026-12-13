import { useEffect, useRef, useState, type ReactNode } from 'react';
import { formatDistanceToNow, parseISO } from 'date-fns';
import { Download, Upload, Trash2, ShieldCheck, HardDrive, Keyboard, Bell, AlertTriangle, Sparkles } from 'lucide-react';
import type { Data, Profile } from '@/lib/types';
import { useData } from '@/store/data';
import { usePrefs, type Prefs } from '@/store/prefs';
import { ThemeStudio } from '@/components/ThemeGallery';
import { useUI, toast, confirm } from '@/store/ui';
import { CURRENCIES } from '@/lib/meta';
import { exportBackup, readBackup, applyBackup } from '@/lib/backup';
import { buildSampleData } from '@/lib/sample';
import { cn } from '@/lib/utils';
import { Button, Field, Input, Modal, PageHeader, Segmented, Select, Toggle } from '@/components/ui';


function Section({ title, description, children, wide }: { title: string; description?: string; children: ReactNode; wide?: boolean }) {
  return (
    <section className={cn('grid grid-cols-1 gap-4 py-6 border-b border-line last:border-0', !wide && 'md:grid-cols-[240px_1fr] md:gap-8')}>
      <div><h2 className="text-[14px] font-semibold">{title}</h2>{description && <p className="text-xs text-muted mt-1 leading-relaxed">{description}</p>}</div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}
function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5">
      <div className="min-w-0"><p className="text-[13.5px]">{label}</p>{hint && <p className="text-xs text-muted">{hint}</p>}</div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function ProfileForm() {
  const profile = useData((s) => s.profile);
  const setProfile = useData((s) => s.setProfile);
  const [p, setP] = useState<Profile>(profile);
  useEffect(() => setP(profile), [profile]);
  const dirty = JSON.stringify(p) !== JSON.stringify(profile);
  return (
    <form className="card p-4 space-y-4" onSubmit={(e) => {
      e.preventDefault();
      const target = Math.round(Number(p.dailyStudyTargetMin));
      if (!isFinite(target) || target < 0 || target > 960) { toast('Daily study target must be 0–960 minutes', { tone: 'error' }); return; }
      setProfile({ ...p, name: p.name.trim(), institution: p.institution.trim(), dailyStudyTargetMin: target });
      toast('Profile saved', { tone: 'success' });
    }}>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="Name">{(id) => <Input id={id} value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} maxLength={40} placeholder="Your name" />}</Field>
        <Field label="School / college / university">{(id) => <Input id={id} value={p.institution} onChange={(e) => setP({ ...p, institution: e.target.value })} maxLength={80} placeholder="Optional" />}</Field>
        <Field label="Level">{(id) => <Select id={id} value={p.level} onChange={(e) => setP({ ...p, level: e.target.value as Profile['level'] })}>
          <option value="school">School</option><option value="college">College</option><option value="university">University</option><option value="aspirant">Exam aspirant</option><option value="other">Other</option>
        </Select>}</Field>
        <Field label="Currency">{(id) => <Select id={id} value={p.currency} onChange={(e) => setP({ ...p, currency: e.target.value })}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</Select>}</Field>
        <Field label="Daily study target (minutes)" hint="Used for your productivity score and progress bars">{(id) => <Input id={id} type="number" min={0} max={960} step={15} value={p.dailyStudyTargetMin} onChange={(e) => setP({ ...p, dailyStudyTargetMin: Number(e.target.value) })} />}</Field>
      </div>
      <div className="flex justify-end gap-2">
        {dirty && <Button onClick={() => setP(profile)}>Discard</Button>}
        <Button type="submit" variant="primary" disabled={!dirty}>Save profile</Button>
      </div>
    </form>
  );
}

function StorageInfo() {
  const [info, setInfo] = useState<{ usage?: number; quota?: number; persisted?: boolean }>({});
  useEffect(() => {
    (async () => {
      try {
        const est = await navigator.storage?.estimate?.();
        const persisted = await navigator.storage?.persisted?.();
        setInfo({ usage: est?.usage, quota: est?.quota, persisted });
      } catch { /* unsupported */ }
    })();
  }, []);
  const mb = (b?: number) => (b === undefined ? '—' : b < 1024 * 1024 ? `${(b / 1024).toFixed(0)} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`);
  return (
    <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-muted">
      <span className="inline-flex items-center gap-1.5"><HardDrive size={13} />Using {mb(info.usage)}{info.quota ? ` of ${mb(info.quota)} available` : ''}</span>
      <span className="inline-flex items-center gap-1.5"><ShieldCheck size={13} className={info.persisted ? 'text-accent' : ''} />{info.persisted ? 'Persistent storage granted' : 'Browser may clear data under storage pressure — keep backups'}</span>
    </div>
  );
}

export default function Settings() {
  const prefs = usePrefs();
  const resetAll = useData((s) => s.resetAll);
  const replaceAll = useData((s) => s.replaceAll);
  const profile = useData((s) => s.profile);
  const setShortcuts = useUI((s) => s.setShortcuts);
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<{ data: Data; prefs?: Partial<Prefs>; summary: string; name: string } | null>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetText, setResetText] = useState('');
  const [busy, setBusy] = useState<null | 'export' | 'restore' | 'reset'>(null);

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    try {
      const b = await readBackup(f);
      setPending({ ...b, name: f.name });
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not read that file', { tone: 'error' });
    } finally { if (fileRef.current) fileRef.current.value = ''; }
  };

  const notify = async (key: 'notifyFocus' | 'notifyDue', v: boolean) => {
    if (!v) { prefs.set({ [key]: false }); return; }
    if (!('Notification' in window)) { toast('Notifications aren’t supported in this browser', { tone: 'error' }); return; }
    const perm = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
    if (perm === 'granted') prefs.set({ [key]: true });
    else toast('Permission denied — allow notifications in your browser’s site settings', { tone: 'error' });
  };

  return (
    <div className="max-w-5xl">
      <PageHeader title="Settings" subtitle="Everything is stored privately on this device" />
      <div className="card px-5">
        <Section title="Profile" description="Personalises greetings, targets and currency."><ProfileForm /></Section>

        <Section wide title="Theme Studio" description="Complete colour systems — every surface, chart and heatmap changes with them. The Aesthetic Studio adds optional animated atmosphere."><ThemeStudio /></Section>

        <Section title="Date & time">
          <div className="divide-y divide-line">
            <Row label="Week starts on"><Segmented size="sm" value={String(prefs.weekStartsOn) as '0' | '1'} onChange={(v) => prefs.set({ weekStartsOn: Number(v) as 0 | 1 })} options={[{ value: '1', label: 'Monday' }, { value: '0', label: 'Sunday' }]} /></Row>
            <Row label="Working hours" hint="The planner fits your tasks inside this window">
              <div className="flex items-center gap-1.5">
                <input type="time" className="input h-8 w-[112px]" value={prefs.workStart} aria-label="Work starts" onChange={(e) => { const v = e.target.value; if (v && v < prefs.workEnd) prefs.set({ workStart: v }); else if (v) toast('Start must be before end', { tone: 'error' }); }} />
                <span className="text-muted text-xs">to</span>
                <input type="time" className="input h-8 w-[112px]" value={prefs.workEnd} aria-label="Work ends" onChange={(e) => { const v = e.target.value; if (v && v > prefs.workStart) prefs.set({ workEnd: v }); else if (v) toast('End must be after start', { tone: 'error' }); }} />
              </div>
            </Row>
            <Row label="Default task duration" hint="Used when a task has no time estimate">
              <select className="input h-8 w-[110px]" value={prefs.defaultTaskMin} onChange={(e) => prefs.set({ defaultTaskMin: Number(e.target.value) })} aria-label="Default task duration">
                {[15, 25, 30, 45, 60, 90].map((m) => <option key={m} value={m}>{m} min</option>)}
              </select>
            </Row>
            <Row label="Time format"><Segmented size="sm" value={prefs.timeFormat} onChange={(timeFormat) => prefs.set({ timeFormat })} options={[{ value: '12', label: '12-hour' }, { value: '24', label: '24-hour' }]} /></Row>
          </div>
        </Section>

        <Section title="Notifications" description="Shown by your browser only after you grant permission. They work while STUDORA is open in a tab or installed app.">
          <div className="divide-y divide-line">
            <Row label="Focus timer alerts" hint="When a focus session or break ends"><Toggle checked={prefs.notifyFocus} onChange={(v) => notify('notifyFocus', v)} label="Focus timer alerts" /></Row>
            <Row label="Task reminders" hint="At the due time of tasks that have one"><Toggle checked={prefs.notifyDue} onChange={(v) => notify('notifyDue', v)} label="Task reminders" /></Row>
            <Row label="Timer chime" hint="Play a soft sound when a phase ends"><Toggle checked={prefs.focusSound} onChange={(v) => prefs.set({ focusSound: v })} label="Timer chime" /></Row>
          </div>
          {'Notification' in window && Notification.permission === 'denied' && <p className="text-xs text-warn mt-2 flex items-center gap-1.5"><Bell size={13} />Notifications are blocked for this site in your browser settings.</p>}
        </Section>

        <Section title="Data & backup" description="Your data never leaves this device unless you export it. Back up regularly, especially before clearing browser data.">
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" icon={Download} loading={busy === 'export'} onClick={async () => { setBusy('export'); try { await exportBackup(); toast('Backup downloaded', { tone: 'success' }); } finally { setBusy(null); } }}>Export backup (.json)</Button>
              <Button icon={Upload} onClick={() => fileRef.current?.click()}>Import / restore</Button>
              <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} aria-label="Choose backup file" />
            </div>
            <p className="text-xs text-muted">{prefs.lastBackup ? `Last backup ${formatDistanceToNow(parseISO(prefs.lastBackup), { addSuffix: true })}` : 'You haven’t made a backup yet.'}</p>
            <StorageInfo />
          </div>
        </Section>

        <Section title="Help">
          <div className="flex flex-wrap gap-2">
            <Button icon={Keyboard} onClick={() => setShortcuts(true)}>Keyboard shortcuts</Button>
            <Button icon={Sparkles} onClick={async () => {
              if (!(await confirm({ title: 'Load sample data?', body: 'This replaces everything currently in your workspace with a sample semester. Export a backup first if you want to keep your data.', confirmLabel: 'Replace with sample data', danger: true }))) return;
              await replaceAll(buildSampleData(profile)); prefs.set({ sampleLoaded: true }); toast('Sample data loaded', { tone: 'success' });
            }}>Load sample data</Button>
          </div>
        </Section>

        <Section title="Danger zone">
          <div className="rounded-md border border-danger/30 bg-danger/5 p-4 flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="flex-1"><p className="text-[13.5px] font-medium">Reset STUDORA</p><p className="text-xs text-muted">Permanently delete all tasks, subjects, notes, habits, finances and settings on this device.</p></div>
            <Button variant="danger" icon={Trash2} onClick={() => { setResetText(''); setResetOpen(true); }}>Delete all data</Button>
          </div>
        </Section>
      </div>
      <p className="text-center text-2xs text-muted mt-6">STUDORA · free & open · works offline · v1.0</p>

      <Modal open={!!pending} onClose={() => setPending(null)} title="Restore from backup?" size="sm"
        footer={<><Button onClick={() => setPending(null)}>Cancel</Button><Button variant="danger" loading={busy === 'restore'} onClick={async () => {
          if (!pending) return;
          setBusy('restore');
          try { await applyBackup(pending); setPending(null); toast('Backup restored', { tone: 'success' }); }
          catch (e) { toast(e instanceof Error ? e.message : 'Restore failed', { tone: 'error' }); }
          finally { setBusy(null); }
        }}>Replace my data</Button></>}>
        <div className="space-y-3 text-[13.5px]">
          <p className="text-muted"><b className="text-ink">{pending?.name}</b> contains {pending?.summary}.</p>
          <p className="flex gap-2 text-warn text-[13px]"><AlertTriangle size={16} className="shrink-0 mt-0.5" />Restoring replaces everything currently stored in this browser. Export a backup first if you might need it.</p>
        </div>
      </Modal>

      <Modal open={resetOpen} onClose={() => setResetOpen(false)} title="Delete all data?" size="sm"
        footer={<><Button onClick={() => setResetOpen(false)}>Cancel</Button><Button variant="danger" loading={busy === 'reset'} disabled={resetText.trim().toLowerCase() !== 'delete'} onClick={async () => {
          setBusy('reset');
          await resetAll(false);
          try { localStorage.removeItem('studyline:prefs'); localStorage.removeItem('studyline:timer'); } catch { /* ignore */ }
          prefs.replace({});
          setResetOpen(false);
        }}>Delete everything</Button></>}>
        <p className="text-[13.5px] text-muted mb-3">This permanently removes all your data from this browser and can’t be undone. Type <b className="text-ink">delete</b> to confirm.</p>
        <Input value={resetText} onChange={(e) => setResetText(e.target.value)} aria-label="Type delete to confirm" autoComplete="off" />
      </Modal>
    </div>
  );
}

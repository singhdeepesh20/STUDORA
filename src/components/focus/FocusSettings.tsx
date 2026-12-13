import { useEffect, useState } from 'react';
import { useTimer } from '@/store/timer';
import { usePrefs } from '@/store/prefs';
import { toast } from '@/store/ui';
import { Button, Field, Input, Modal, Toggle } from '../ui';

export function FocusSettings({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTimer();
  const prefs = usePrefs();
  const [v, setV] = useState({ focus: '', short: '', long: '', custom: '', every: '' });
  const [auto, setAuto] = useState({ breaks: false, focus: false });
  const [err, setErr] = useState('');
  useEffect(() => {
    if (!open) return;
    setV({ focus: String(t.focusMin), short: String(t.shortMin), long: String(t.longMin), custom: String(t.customMin), every: String(t.longEvery) });
    setAuto({ breaks: t.autoStartBreaks, focus: t.autoStartFocus });
    setErr('');
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = () => {
    const n = { focus: Number(v.focus), short: Number(v.short), long: Number(v.long), custom: Number(v.custom), every: Number(v.every) };
    if (![n.focus, n.short, n.long, n.custom].every((x) => Number.isInteger(x) && x >= 1 && x <= 240)) return setErr('Durations must be whole minutes between 1 and 240.');
    if (!Number.isInteger(n.every) || n.every < 1 || n.every > 12) return setErr('Sessions before a long break must be 1–12.');
    t.configure({ focusMin: n.focus, shortMin: n.short, longMin: n.long, customMin: n.custom, longEvery: n.every, autoStartBreaks: auto.breaks, autoStartFocus: auto.focus });
    toast('Timer settings saved', { tone: 'success' });
    onClose();
  };

  const toggleNotify = async (on: boolean) => {
    if (!on) { prefs.set({ notifyFocus: false }); return; }
    if (!('Notification' in window)) { toast('Notifications aren’t supported in this browser', { tone: 'error' }); return; }
    const perm = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
    if (perm === 'granted') prefs.set({ notifyFocus: true });
    else toast('Notifications are blocked — allow them in your browser’s site settings', { tone: 'error' });
  };

  const Row = ({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) => (
    <div className="flex items-center justify-between gap-4 py-2.5">
      <div><p className="text-[13.5px]">{label}</p>{hint && <p className="text-xs text-muted">{hint}</p>}</div>{children}
    </div>
  );

  return (
    <Modal open={open} onClose={onClose} title="Focus settings" footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" onClick={save}>Save</Button></>}>
      <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <div>
          <p className="eyebrow mb-2">Durations (minutes)</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Field label="Focus">{(id) => <Input id={id} type="number" min={1} max={240} value={v.focus} onChange={(e) => setV({ ...v, focus: e.target.value })} />}</Field>
            <Field label="Short break">{(id) => <Input id={id} type="number" min={1} max={240} value={v.short} onChange={(e) => setV({ ...v, short: e.target.value })} />}</Field>
            <Field label="Long break">{(id) => <Input id={id} type="number" min={1} max={240} value={v.long} onChange={(e) => setV({ ...v, long: e.target.value })} />}</Field>
            <Field label="Custom">{(id) => <Input id={id} type="number" min={1} max={240} value={v.custom} onChange={(e) => setV({ ...v, custom: e.target.value })} />}</Field>
          </div>
          <div className="flex flex-wrap gap-1.5 mt-3">
            {[[25, 5, 15], [50, 10, 20], [90, 15, 30]].map(([f, s, l]) => (
              <Button key={f} size="sm" variant="soft" onClick={() => setV({ ...v, focus: String(f), short: String(s), long: String(l) })}>{f} / {s} / {l}</Button>
            ))}
          </div>
        </div>
        <Field label="Focus sessions before a long break" error={err}>{(id) => <Input id={id} type="number" min={1} max={12} value={v.every} onChange={(e) => setV({ ...v, every: e.target.value })} className="max-w-[120px]" />}</Field>
        <div className="divide-y divide-line border-t border-line">
          <Row label="Start breaks automatically"><Toggle checked={auto.breaks} onChange={(b) => setAuto({ ...auto, breaks: b })} label="Start breaks automatically" /></Row>
          <Row label="Start next focus automatically" hint="After a break ends"><Toggle checked={auto.focus} onChange={(b) => setAuto({ ...auto, focus: b })} label="Start next focus automatically" /></Row>
          <Row label="Sound" hint="A soft chime when a session or break ends"><Toggle checked={prefs.focusSound} onChange={(b) => prefs.set({ focusSound: b })} label="Sound" /></Row>
          <Row label="Browser notifications" hint="Session complete, break over and goal reached"><Toggle checked={prefs.notifyFocus} onChange={toggleNotify} label="Browser notifications" /></Row>
        </div>
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  );
}

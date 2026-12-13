import { useState } from 'react';
import { ArrowRight, Check, CheckSquare, Sparkles } from 'lucide-react';
import { useData } from '@/store/data';
import { usePrefs } from '@/store/prefs';
import { defaultProfile } from '@/store/defaults';
import { buildSampleData } from '@/lib/sample';
import type { Profile } from '@/lib/types';
import { CURRENCIES } from '@/lib/meta';
import { Button, Field, Input, Select } from '@/components/ui';
import { Logo } from '@/components/shell/Logo';
import { cn } from '@/lib/utils';

const LEVELS: { value: Profile['level']; label: string }[] = [
  { value: 'school', label: 'School' },
  { value: 'college', label: 'College' },
  { value: 'university', label: 'University' },
  { value: 'aspirant', label: 'Exam aspirant' },
  { value: 'other', label: 'Other' },
];

function guessCurrency() {
  try {
    const region = new Intl.Locale(navigator.language).maximize().region;
    const map: Record<string, string> = { IN: 'INR', US: 'USD', GB: 'GBP', CA: 'CAD', AU: 'AUD', SG: 'SGD', AE: 'AED', JP: 'JPY', NG: 'NGN', PK: 'PKR', BD: 'BDT', LK: 'LKR', NP: 'NPR', KE: 'KES', ZA: 'ZAR', BR: 'BRL', MX: 'MXN', PH: 'PHP', ID: 'IDR', MY: 'MYR', DE: 'EUR', FR: 'EUR', ES: 'EUR', IT: 'EUR', NL: 'EUR', IE: 'EUR' };
    return (region && map[region]) || 'USD';
  } catch { return 'USD'; }
}

export function Onboarding({ onBack }: { onBack?: () => void }) {
  const [step, setStep] = useState<0 | 1>(0);
  const [p, setP] = useState<Profile>({ ...defaultProfile, currency: guessCurrency() });
  const [busy, setBusy] = useState(false);
  const replaceAll = useData((s) => s.replaceAll);
  const setProfile = useData((s) => s.setProfile);

  const finish = async (sample: boolean) => {
    setBusy(true);
    const profile = { ...p, name: p.name.trim(), institution: p.institution.trim(), onboarded: true };
    if (sample) {
      await replaceAll(buildSampleData(profile));
      usePrefs.getState().set({ sampleLoaded: true });
    } else {
      setProfile(profile);
    }
  };

  return (
    <div className="min-h-dvh grid lg:grid-cols-[1fr_1.1fr] bg-bg">
      <div className="hidden lg:flex flex-col justify-between p-12 bg-primary text-primary-fg relative overflow-hidden">
        <div className="flex items-center gap-2.5"><Logo size={26} className="ring-1 ring-primary-fg/20 rounded-[7px]" /><span className="font-semibold tracking-[0.14em] text-[13px]">STUDORA</span></div>
        <div className="max-w-md">
          <h1 className="text-[40px] leading-[1.05] font-semibold tracking-[-0.03em]">Your Life, In Sync.</h1>
          <p className="mt-4 text-[16px] text-primary-fg/75 leading-relaxed">Your studies, tasks, habits and goals — all organized in one workspace.</p>
          <ul className="mt-10 space-y-3 text-[14px] text-primary-fg/90">
            {['Free — every feature, no trial', 'No account — start in seconds', 'Private — data stays on this device', 'Works offline once installed'].map((t) => (
              <li key={t} className="flex items-center gap-3"><Check size={15} className="text-accent" strokeWidth={2.4} />{t}</li>
            ))}
          </ul>
        </div>
        <p className="text-xs text-primary-fg/60">Get your life together. One day at a time.</p>
      </div>

      <div className="flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md">
          <div className="flex items-center justify-between mb-10">
            <div className="lg:hidden flex items-center gap-2.5"><Logo size={24} /><span className="font-semibold tracking-[0.14em] text-[13px]">STUDORA</span></div>
            {onBack && step === 0 && <button onClick={onBack} className="text-[13px] text-muted hover:text-ink ml-auto">← Back</button>}
          </div>
          <div className="flex gap-1.5 mb-6" aria-hidden="true">
            {[0, 1].map((i) => <div key={i} className={cn('h-1 rounded-full transition-all', i <= step ? 'w-8 bg-accent' : 'w-4 bg-line')} />)}
          </div>

          {step === 0 && (
            <form onSubmit={(e) => { e.preventDefault(); setStep(1); }} className="animate-fade-in">
              <h2 className="text-[24px] leading-8 font-semibold tracking-[-0.02em]">Let’s set up your workspace</h2>
              <p className="text-muted mt-1.5 text-[14px]">Two quick questions. Everything here is optional.</p>
              <div className="space-y-4 mt-8">
                <Field label="What should we call you?">
                  {(id) => <Input id={id} autoFocus value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} placeholder="Your first name" maxLength={40} />}
                </Field>
                <div>
                  <p className="label">I’m studying at</p>
                  <div className="flex flex-wrap gap-2">
                    {LEVELS.map((l) => (
                      <button type="button" key={l.value} onClick={() => setP({ ...p, level: l.value })}
                        className={cn('h-8 px-3 rounded-md border text-[13px] font-medium transition-colors', p.level === l.value ? 'border-primary bg-soft text-primary' : 'border-line bg-surface text-muted hover:text-ink')}>
                        {l.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Daily study target" hint="You can change this later">
                    {(id) => (
                      <Select id={id} value={p.dailyStudyTargetMin} onChange={(e) => setP({ ...p, dailyStudyTargetMin: Number(e.target.value) })}>
                        {[60, 90, 120, 180, 240, 300, 360, 480].map((m) => <option key={m} value={m}>{m / 60} hours</option>)}
                      </Select>
                    )}
                  </Field>
                  <Field label="Currency">
                    {(id) => <Select id={id} value={p.currency} onChange={(e) => setP({ ...p, currency: e.target.value })}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</Select>}
                  </Field>
                </div>
              </div>
              <div className="flex items-center gap-3 mt-8">
                <Button type="submit" variant="primary" className="flex-1 justify-center h-10">Continue <ArrowRight size={16} /></Button>
              </div>
              <button type="button" onClick={() => finish(false)} className="w-full text-center text-[13px] text-muted hover:text-ink mt-4">Skip setup</button>
            </form>
          )}

          {step === 1 && (
            <div className="animate-fade-in">
              <h2 className="text-[24px] leading-8 font-semibold tracking-[-0.02em]">How would you like to start?</h2>
              <p className="text-muted mt-1.5 text-[14px]">You can clear sample data any time from Settings.</p>
              <div className="space-y-3 mt-8">
                <button disabled={busy} onClick={() => finish(false)} className="w-full text-left card card-interactive p-4 group">
                  <div className="flex items-center gap-3">
                    <span className="h-9 w-9 rounded-md border border-line text-primary flex items-center justify-center"><CheckSquare size={18} /></span>
                    <div className="flex-1"><p className="font-medium">Start fresh</p><p className="text-[13px] text-muted">An empty workspace — add your first task in seconds.</p></div>
                    <ArrowRight size={16} className="text-muted group-hover:text-primary" />
                  </div>
                </button>
                <button disabled={busy} onClick={() => finish(true)} className="w-full text-left card card-interactive p-4 group">
                  <div className="flex items-center gap-3">
                    <span className="h-9 w-9 rounded-md border border-line text-primary flex items-center justify-center"><Sparkles size={18} /></span>
                    <div className="flex-1"><p className="font-medium">Explore with sample data</p><p className="text-[13px] text-muted">A realistic semester to see how everything fits together.</p></div>
                    <ArrowRight size={16} className="text-muted group-hover:text-primary" />
                  </div>
                </button>
              </div>
              <button onClick={() => setStep(0)} className="text-[13px] text-muted hover:text-ink mt-6">← Back</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

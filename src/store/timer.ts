import { create } from 'zustand';
import { useData, newSession } from './data';
import { usePrefs } from './prefs';
import { toast } from './ui';
import { isCounted } from '@/lib/metrics';
import { toDateStr } from '@/lib/utils';

/**
 * Focus timer engine.
 *
 * Time is never derived from interval ticks: the running segment stores `runStart` and `endsAt`
 * (epoch ms) and everything is computed from `Date.now()`. That keeps the timer exact across
 * background tabs, app switches, sleeps and reloads (state is persisted to localStorage).
 *
 * Focused time = `accumulated` (finished run segments) + the current segment. Paused time is
 * therefore never counted, and sessions record actual elapsed focus — not the planned duration.
 */

export type Phase = 'focus' | 'short' | 'long' | 'custom';
export type TimerStatus = 'idle' | 'running' | 'paused';
export const isFocusPhase = (p: Phase) => p === 'focus' || p === 'custom';

interface TimerPersist {
  phase: Phase;
  status: TimerStatus;
  endsAt: number | null;
  remaining: number;
  focusMin: number;
  shortMin: number;
  longMin: number;
  customMin: number;
  longEvery: number;
  /** Focus sessions completed in the current Pomodoro cycle (drives long breaks). */
  completedFocus: number;
  subjectId: string | null;
  taskId: string | null;
  label: string;
  autoStartBreaks: boolean;
  autoStartFocus: boolean;
  /** Current focus session tracking */
  sessionStart: number | null;
  accumulated: number;
  runStart: number | null;
  /** Day the goal-reached message was last shown (one per day). */
  goalNotifiedDay: string | null;
}

interface TimerState extends TimerPersist {
  now: number;
  start: () => void;
  pause: () => void;
  reset: () => void;
  skip: () => void;
  completeSession: () => boolean;
  setPhase: (p: Phase) => void;
  selectTask: (taskId: string | null) => void;
  configure: (p: Partial<Pick<TimerPersist, 'focusMin' | 'shortMin' | 'longMin' | 'customMin' | 'longEvery' | 'subjectId' | 'label' | 'autoStartBreaks' | 'autoStartFocus'>>) => void;
  tick: () => void;
}

const demoMode = () => { try { return sessionStorage.getItem('studora:demo') === '1' || new URLSearchParams(location.search).has('demo'); } catch { return false; } };
const KEY = demoMode() ? 'studora:timer:demo' : 'studyline:timer';

export const phaseMinutes = (s: Pick<TimerPersist, 'focusMin' | 'shortMin' | 'longMin' | 'customMin'>, p: Phase) =>
  p === 'focus' ? s.focusMin : p === 'short' ? s.shortMin : p === 'long' ? s.longMin : s.customMin;

const base: TimerPersist = {
  phase: 'focus', status: 'idle', endsAt: null, remaining: 25 * 60_000,
  focusMin: 25, shortMin: 5, longMin: 15, customMin: 45, longEvery: 4, completedFocus: 0,
  subjectId: null, taskId: null, label: '', autoStartBreaks: false, autoStartFocus: false,
  sessionStart: null, accumulated: 0, runStart: null, goalNotifiedDay: null,
};

function load(): TimerPersist {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!raw) return base;
    if (typeof raw !== 'object' || Array.isArray(raw)) return base;
    // Drop any field whose type doesn't match the default (damaged or hand-edited storage).
    for (const k of Object.keys(raw)) {
      const d = (base as unknown as Record<string, unknown>)[k];
      const v = raw[k];
      const numeric = k === 'endsAt' || k === 'sessionStart' || k === 'runStart';
      const okType = d === null ? v === null || typeof v === (numeric ? 'number' : 'string') : typeof v === typeof d;
      if (!okType || (typeof v === 'number' && !Number.isFinite(v))) delete raw[k];
    }
    if (!['idle', 'running', 'paused'].includes(raw.status)) { delete raw.status; delete raw.endsAt; delete raw.runStart; }
    if (raw.status === 'running' && typeof raw.endsAt !== 'number') { raw.status = 'paused'; }
    const s = { ...base, ...raw } as TimerPersist & { autoStart?: boolean };
    if (raw.autoStart !== undefined && raw.autoStartBreaks === undefined) s.autoStartBreaks = !!raw.autoStart; // v1 setting
    // A v1 running session has no tracking fields — start tracking from now rather than inventing time.
    if (s.status !== 'idle' && isFocusPhase(s.phase) && s.sessionStart === null) {
      s.sessionStart = Date.now(); s.accumulated = 0; s.runStart = s.status === 'running' ? Date.now() : null;
    }
    return s;
  } catch { return base; }
}

const persistKeys = Object.keys(base) as (keyof TimerPersist)[];
const pick = (s: TimerState): TimerPersist => {
  const o = {} as Record<string, unknown>;
  for (const k of persistKeys) o[k] = s[k];
  return o as unknown as TimerPersist;
};

/** Focused milliseconds in the current session, excluding paused time. */
export function focusedMs(s: Pick<TimerPersist, 'status' | 'accumulated' | 'runStart' | 'endsAt' | 'phase'>, now = Date.now()) {
  if (!isFocusPhase(s.phase)) return 0;
  const live = s.status === 'running' && s.runStart !== null ? Math.min(now, s.endsAt ?? now) - s.runStart : 0;
  return s.accumulated + Math.max(0, live);
}

function chime() {
  if (!usePrefs.getState().focusSound) return;
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    [0, 0.18, 0.36].forEach((t, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = [660, 880, 990][i];
      o.type = 'sine';
      g.gain.setValueAtTime(0.0001, ctx.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.16, ctx.currentTime + t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + 0.5);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + t);
      o.stop(ctx.currentTime + t + 0.55);
    });
    setTimeout(() => ctx.close(), 1500);
  } catch { /* audio unavailable */ }
}

function notify(title: string, body: string, tag = 'studora-timer') {
  if (!usePrefs.getState().notifyFocus) return;
  try {
    if ('Notification' in window && Notification.permission === 'granted') new Notification(title, { body, icon: '/pwa-192.png', tag });
  } catch { /* ignore */ }
}

/** Records the current focus session exactly once (id is derived from its start time). Returns minutes logged. */
function record(s: TimerPersist, status: 'completed' | 'cancelled', endMs: number, ms: number): number {
  if (s.sessionStart === null || ms < 60_000) return 0;
  const id = `f${s.sessionStart.toString(36)}`;
  const data = useData.getState();
  if (data.sessions.some((x) => x.id === id)) return 0;
  const task = s.taskId ? data.tasks.find((t) => t.id === s.taskId) : undefined;
  const minutes = Math.round((ms / 60_000) * 10) / 10;
  const before = data.sessions.filter((x) => isCounted(x) && x.day === toDateStr(new Date())).reduce((a, x) => a + x.minutes, 0);
  data.add('sessions', newSession({
    id,
    start: new Date(s.sessionStart).toISOString(),
    end: new Date(endMs).toISOString(),
    day: toDateStr(new Date(s.sessionStart)),
    minutes,
    plannedMin: phaseMinutes(s, s.phase),
    source: 'timer',
    kind: s.phase === 'custom' ? 'custom' : 'focus',
    status,
    taskId: task?.id ?? null,
    taskTitle: task?.title ?? '',
    projectId: task?.projectId ?? null,
    subjectId: task?.subjectId ?? s.subjectId,
    label: s.label,
  }));
  if (status === 'completed') maybeGoalReached(before + minutes, before, s);
  return minutes;
}

function maybeGoalReached(after: number, before: number, s: TimerPersist) {
  const today = toDateStr(new Date());
  const st = useData.getState();
  const goal = st.days.find((d) => d.id === today)?.focusGoalMin ?? st.profile.dailyFocusTargetMin;
  if (!goal || before >= goal || after < goal || s.goalNotifiedDay === today) return;
  useTimer.setState({ goalNotifiedDay: today });
  toast('Daily focus goal reached. Well done.', { tone: 'success' });
  notify('Daily focus goal reached', 'You hit your focus goal for today.', 'studora-goal');
}

const cleared = { sessionStart: null, accumulated: 0, runStart: null } as const;

export const useTimer = create<TimerState>()((set, get) => {
  const nextAfterFocus = (completedFocus: number): Phase => (completedFocus > 0 && completedFocus % get().longEvery === 0 ? 'long' : 'short');
  const idleAt = (p: Phase, extra: Partial<TimerPersist> = {}) => {
    const s = { ...get(), ...extra };
    return { ...extra, phase: p, status: 'idle' as const, endsAt: null, remaining: phaseMinutes(s, p) * 60_000, ...cleared };
  };

  return {
    ...load(),
    now: Date.now(),

    start: () => {
      const s = get();
      if (s.status === 'running') return;
      const now = Date.now();
      const fresh = s.status === 'idle';
      set({
        status: 'running',
        runStart: now,
        endsAt: now + s.remaining,
        now,
        ...(fresh && isFocusPhase(s.phase) ? { sessionStart: now, accumulated: 0 } : {}),
      });
    },
    pause: () => {
      const s = get();
      if (s.status !== 'running' || !s.endsAt) return;
      const now = Date.now();
      set({
        status: 'paused',
        remaining: Math.max(0, s.endsAt - now),
        accumulated: isFocusPhase(s.phase) && s.runStart !== null ? s.accumulated + (Math.min(now, s.endsAt) - s.runStart) : s.accumulated,
        runStart: null,
        endsAt: null,
        now,
      });
    },
    reset: () => {
      const s = get();
      if (isFocusPhase(s.phase) && s.status !== 'idle') record(s, 'cancelled', Date.now(), focusedMs(s));
      set(idleAt(s.phase));
    },
    setPhase: (p) => {
      const s = get();
      if (isFocusPhase(s.phase) && s.status !== 'idle') record(s, 'cancelled', Date.now(), focusedMs(s));
      set(idleAt(p));
    },
    skip: () => {
      const s = get();
      if (isFocusPhase(s.phase)) {
        if (s.status !== 'idle') record(s, 'cancelled', Date.now(), focusedMs(s));
        set(idleAt(nextAfterFocus(s.completedFocus + 1)));
      } else {
        set(idleAt('focus'));
      }
    },
    /** End the focus session now and save the actual focused time as completed. */
    completeSession: () => {
      const s = get();
      if (!isFocusPhase(s.phase) || s.status === 'idle') return false;
      const ms = focusedMs(s);
      const logged = record(s, 'completed', Date.now(), ms);
      if (!logged) { set(idleAt(s.phase)); return false; }
      const completedFocus = s.completedFocus + 1;
      set(idleAt(nextAfterFocus(completedFocus), { completedFocus }));
      return true;
    },
    selectTask: (taskId) => {
      const s = get();
      if (s.status !== 'idle' && isFocusPhase(s.phase)) return; // locked during an active focus session
      const task = taskId ? useData.getState().tasks.find((t) => t.id === taskId) : undefined;
      set({ taskId, subjectId: task?.subjectId ?? s.subjectId });
    },
    configure: (p) => {
      const s = { ...get(), ...p };
      const patch: Partial<TimerState> = { ...p };
      if (s.status === 'idle') patch.remaining = phaseMinutes(s, s.phase) * 60_000;
      set(patch);
    },
    tick: () => {
      const s = get();
      const now = Date.now();
      if (s.status !== 'running' || !s.endsAt || now < s.endsAt) { set({ now }); return; }
      // Phase finished — possibly while the tab was hidden or the page was closed.
      chime();
      if (isFocusPhase(s.phase)) {
        const ms = s.accumulated + (s.endsAt - (s.runStart ?? s.endsAt));
        record(s, 'completed', s.endsAt, ms);
        const completedFocus = s.completedFocus + 1;
        const next = nextAfterFocus(completedFocus);
        const remaining = phaseMinutes(s, next) * 60_000;
        notify('Focus session complete', `Nice work. Time for a ${remaining / 60_000}-minute break.`);
        const auto = s.autoStartBreaks;
        set({ now, completedFocus, phase: next, remaining, status: auto ? 'running' : 'idle', endsAt: auto ? now + remaining : null, runStart: auto ? now : null, sessionStart: null, accumulated: 0 });
      } else {
        notify('Break is over', 'Ready for the next focus session?');
        const remaining = s.focusMin * 60_000;
        const auto = s.autoStartFocus;
        set({ now, phase: 'focus', remaining, status: auto ? 'running' : 'idle', endsAt: auto ? now + remaining : null, runStart: auto ? now : null, sessionStart: auto ? now : null, accumulated: 0 });
      }
    },
  };
});

useTimer.subscribe((s, prev) => {
  if (persistKeys.some((k) => s[k] !== prev[k])) {
    try { localStorage.setItem(KEY, JSON.stringify(pick(s))); } catch { /* ignore */ }
  }
});

// Mirror timer state from other tabs.
window.addEventListener('storage', (e) => {
  if (e.key !== KEY || !e.newValue) return;
  try { useTimer.setState({ ...JSON.parse(e.newValue), now: Date.now() }); } catch { /* ignore */ }
});

export const timerRemaining = (s: Pick<TimerState, 'status' | 'endsAt' | 'remaining' | 'now'>) =>
  s.status === 'running' && s.endsAt ? Math.max(0, s.endsAt - s.now) : s.remaining;

export const fmtClock = (ms: number) => {
  const total = Math.ceil(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const sec = total % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
};

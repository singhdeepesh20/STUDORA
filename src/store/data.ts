import { create } from 'zustand';
import { addDays, addMonths, getDay } from 'date-fns';
import type { CollectionKey, Data, DateStr, DayPlan, StudySession, Task } from '@/lib/types';
import { idb } from '@/lib/db';
import { fromDateStr, toDateStr, todayStr, uid } from '@/lib/utils';
import { DATA_KEYS, emptyData, normalize } from './defaults';

type Item<K extends CollectionKey> = Data[K][number];
type Patch<K extends CollectionKey> = Partial<Item<K>> | ((prev: Item<K>) => Partial<Item<K>>);

interface DataState extends Data {
  hydrated: boolean;
  /** In-memory demo workspace: sample data, nothing persisted. */
  demo: boolean;
  loadError: string | null;
  saveError: string | null;
  add: <K extends CollectionKey>(key: K, item: Item<K>) => Item<K>;
  update: <K extends CollectionKey>(key: K, id: string, patch: Patch<K>) => void;
  remove: <K extends CollectionKey>(key: K, id: string) => Item<K> | undefined;
  restore: <K extends CollectionKey>(key: K, item: Item<K>, index?: number) => void;
  setProfile: (p: Partial<Data['profile']>) => void;
  setBudget: (b: Partial<Data['budget']>) => void;
  toggleTask: (id: string) => void;
  toggleHabit: (id: string, date: DateStr) => void;
  removeSubject: (id: string) => void;
  removeProject: (id: string, deleteTasks: boolean) => void;
  replaceAll: (d: Data) => Promise<void>;
  /** Create or update the plan for a day. */
  upsertDay: (date: DateStr, patch: Partial<DayPlan>) => void;
  resetAll: (keepProfile?: boolean) => Promise<void>;
}

export function nextOccurrence(due: DateStr | null, r: Task['recurrence']): DateStr {
  const base = due ? fromDateStr(due) : new Date();
  switch (r) {
    case 'daily': return toDateStr(addDays(base, 1));
    case 'weekdays': {
      let d = addDays(base, 1);
      while (getDay(d) === 0 || getDay(d) === 6) d = addDays(d, 1);
      return toDateStr(d);
    }
    case 'weekly': return toDateStr(addDays(base, 7));
    case 'monthly': return toDateStr(addMonths(base, 1));
    default: return toDateStr(base);
  }
}

const pickData = (s: DataState): Data => {
  const o = {} as Record<string, unknown>;
  for (const k of DATA_KEYS) o[k] = (s as unknown as Record<string, unknown>)[k];
  return o as unknown as Data;
};

export const useData = create<DataState>()((set, get) => ({
  ...emptyData(),
  hydrated: false,
  demo: false,
  loadError: null,
  saveError: null,

  add: (key, item) => {
    set((s) => ({ [key]: [...(s[key] as unknown[]), item] }) as Partial<DataState>);
    return item;
  },
  update: (key, id, patch) =>
    set((s) => ({
      [key]: (s[key] as Item<typeof key>[]).map((x) =>
        x.id === id ? { ...x, ...(typeof patch === 'function' ? patch(x) : patch) } : x,
      ),
    }) as Partial<DataState>),
  remove: (key, id) => {
    const list = get()[key] as Item<typeof key>[];
    const found = list.find((x) => x.id === id);
    set({ [key]: list.filter((x) => x.id !== id) } as Partial<DataState>);
    return found;
  },
  restore: (key, item, index) =>
    set((s) => {
      const list = [...(s[key] as unknown[])];
      list.splice(index ?? list.length, 0, item);
      return { [key]: list } as Partial<DataState>;
    }),
  setProfile: (p) => set((s) => ({ profile: { ...s.profile, ...p } })),
  setBudget: (b) => set((s) => ({ budget: { ...s.budget, ...b } })),

  toggleTask: (id) =>
    set((s) => {
      const t = s.tasks.find((x) => x.id === id);
      if (!t) return {};
      const done = t.status !== 'done';
      const now = new Date().toISOString();
      let tasks = s.tasks.map((x) =>
        x.id === id ? { ...x, status: done ? ('done' as const) : ('todo' as const), completedAt: done ? now : null } : x,
      );
      if (done && t.recurrence !== 'none') {
        const nextDue = nextOccurrence(t.due, t.recurrence);
        // Don't spawn a duplicate if the next occurrence already exists (e.g. re-toggling).
        const exists = s.tasks.some((x) => x.id !== id && x.title === t.title && x.due === nextDue && x.status !== 'done');
        if (!exists) {
          tasks = [
            ...tasks,
            {
              ...t,
              id: uid(),
              due: nextDue,
              status: 'todo',
              completedAt: null,
              myDay: null,
              scheduledDate: null,
              scheduledStart: null,
              createdAt: now,
              subtasks: t.subtasks.map((st) => ({ ...st, id: uid(), done: false })),
            },
          ];
        }
        // The completed instance no longer recurs; the new one carries the rule.
        tasks = tasks.map((x) => (x.id === id ? { ...x, recurrence: 'none' as const } : x));
      }
      return { tasks };
    }),

  toggleHabit: (id, date) =>
    set((s) => ({
      habits: s.habits.map((h) =>
        h.id !== id ? h : { ...h, log: h.log.includes(date) ? h.log.filter((d) => d !== date) : [...h.log, date].sort() },
      ),
    })),

  removeSubject: (id) =>
    set((s) => ({
      subjects: s.subjects.filter((x) => x.id !== id),
      schedule: s.schedule.filter((x) => x.subjectId !== id),
      tasks: s.tasks.map((t) => (t.subjectId === id ? { ...t, subjectId: null } : t)),
      sessions: s.sessions.map((t) => (t.subjectId === id ? { ...t, subjectId: null } : t)),
      notes: s.notes.map((t) => (t.subjectId === id ? { ...t, subjectId: null } : t)),
    })),

  removeProject: (id, deleteTasks) =>
    set((s) => ({
      projects: s.projects.filter((x) => x.id !== id),
      tasks: deleteTasks
        ? s.tasks.filter((t) => t.projectId !== id)
        : s.tasks.map((t) => (t.projectId === id ? { ...t, projectId: null } : t)),
    })),

  upsertDay: (date, patch) =>
    set((s) => {
      const cur = s.days.find((x) => x.id === date);
      const next: DayPlan = { id: date, intention: '', top: [], focusGoalMin: null, plannedAt: null, review: null, reviewedAt: null, ...cur, ...patch };
      return { days: cur ? s.days.map((x) => (x.id === date ? next : x)) : [...s.days, next] };
    }),

  replaceAll: async (d) => {
    const clean = normalize(d);
    if (get().demo) { set({ ...clean }); return; }
    await writeAll(clean);
    lastSaved = clean;
    set({ ...clean });
    broadcast(DATA_KEYS);
  },
  resetAll: async (keepProfile = false) => {
    const fresh = emptyData();
    if (keepProfile) fresh.profile = get().profile;
    if (get().demo) { set({ ...fresh }); return; }
    await writeAll(fresh);
    await idb.assetClear().catch(() => undefined); // uploaded Vision images go with everything else
    lastSaved = fresh;
    set({ ...fresh });
    broadcast(DATA_KEYS);
  },
}));

export const getData = () => pickData(useData.getState());

/* ------------------------------------------------------------------ */
/* Persistence: debounced, per-collection diffs written to IndexedDB.  */
/* ------------------------------------------------------------------ */

let lastSaved: Data = emptyData();
const KV_KEYS = DATA_KEYS.filter((k) => k !== 'sessions');

async function writeAll(d: Data) {
  await idb.clear();
  await idb.commit(KV_KEYS.map((k) => [k, d[k]]), d.sessions, []);
}

/** Per-record diff of the sessions list, so a new session never rewrites the whole history. */
function diffSessions(prev: StudySession[], cur: StudySession[]) {
  const before = new Map(prev.map((s) => [s.id, s]));
  const puts = cur.filter((s) => before.get(s.id) !== s);
  const ids = new Set(cur.map((s) => s.id));
  const deletes = prev.filter((s) => !ids.has(s.id)).map((s) => s.id);
  return { puts, deletes };
}
let timer: ReturnType<typeof setTimeout> | null = null;
let applyingRemote = false;
const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('studyline-sync') : null;

function broadcast(keys: (keyof Data)[]) {
  try { channel?.postMessage({ keys }); } catch { /* ignore */ }
}

async function flush() {
  if (timer) { clearTimeout(timer); timer = null; }
  const cur = getData();
  const changed = DATA_KEYS.filter((k) => cur[k] !== lastSaved[k]);
  if (!changed.length) return;
  try {
    const kvChanged = changed.filter((k) => k !== 'sessions');
    const { puts, deletes } = changed.includes('sessions') ? diffSessions(lastSaved.sessions, cur.sessions) : { puts: [], deletes: [] };
    await idb.commit(kvChanged.map((k) => [k, cur[k]]), puts, deletes);
    lastSaved = cur;
    retryDelay = 0;
    if (useData.getState().saveError) useData.setState({ saveError: null });
    broadcast(changed);
  } catch (e) {
    const full = e instanceof DOMException && (e.name === 'QuotaExceededError' || /quota/i.test(e.message));
    useData.setState({ saveError: full ? 'Storage is full — free up space or export a backup. Your changes are kept on screen and will save when space is available.' : e instanceof Error ? e.message : 'Could not save data' });
    // Actually retry (with backoff), so unsaved changes aren't left waiting for the next edit.
    retryDelay = Math.min(60_000, retryDelay ? retryDelay * 2 : 3_000);
    if (timer) clearTimeout(timer);
    timer = setTimeout(flush, retryDelay);
  }
}
let retryDelay = 0;

const DEMO_KEY = 'studora:demo';
export function isDemoRequested(): boolean {
  try {
    const q = new URLSearchParams(location.search);
    if (q.has('demo')) { sessionStorage.setItem(DEMO_KEY, '1'); return true; }
    return sessionStorage.getItem(DEMO_KEY) === '1';
  } catch { return false; }
}
/** Used only to capture clean marketing screenshots of the demo. */
export const isScreenshotMode = () => { try { return new URLSearchParams(location.search).has('shot'); } catch { return false; } };
export function exitDemo() {
  try { sessionStorage.removeItem(DEMO_KEY); } catch { /* ignore */ }
  location.href = '/';
}

export async function hydrate() {
  if (isDemoRequested()) {
    const { buildSampleData } = await import('@/lib/sample');
    const { defaultProfile } = await import('./defaults');
    const d = buildSampleData({ ...defaultProfile, name: 'Alex', onboarded: true });
    useData.setState({ ...d, hydrated: true, demo: true });
    return; // no persistence, no cross-tab sync
  }
  try {
    const entries = await Promise.all(KV_KEYS.map(async (k) => [k, await idb.get(k)] as const));
    const raw: Record<string, unknown> = {};
    for (const [k, v] of entries) if (v !== undefined) raw[k] = v;
    raw.sessions = (await idb.allSessions()) ?? [];
    await quarantineCorrupt(raw);
    const d = normalize(raw);
    lastSaved = d;
    useData.setState({ ...d, hydrated: true });
  } catch (e) {
    // Fall back to in-memory mode so the app is still usable.
    useData.setState({ hydrated: true, loadError: e instanceof Error ? e.message : 'Storage unavailable' });
    return;
  }

  useData.subscribe((s, prev) => {
    if (applyingRemote || !s.hydrated) return;
    if (DATA_KEYS.every((k) => s[k] === prev[k])) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(flush, 250);
  });

  const flushNow = () => { void flush(); };
  window.addEventListener('pagehide', flushNow);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushNow(); });

  // Keep multiple open tabs in sync.
  channel?.addEventListener('message', async (ev: MessageEvent<{ keys: (keyof Data)[] }>) => {
    const keys = ev.data?.keys ?? [];
    if (!keys.length) return;
    await flush();
    const fresh: Record<string, unknown> = {};
    for (const k of keys) fresh[k] = k === 'sessions' ? normalize({ sessions: (await idb.allSessions()) ?? [] }).sessions : (await idb.get(k)) ?? emptyData()[k];
    applyingRemote = true;
    useData.setState(fresh as Partial<DataState>);
    lastSaved = { ...lastSaved, ...(fresh as Partial<Data>) };
    applyingRemote = false;
  });
}

export const flushData = flush;

/**
 * Damaged stored collections (not a list, or list entries that aren't records) must never stop
 * the whole workspace from loading or be silently thrown away. The unusable part is copied to a
 * `quarantine:<key>:<time>` record in the same database, removed from what's loaded, and the user
 * is told. Everything else loads normally.
 */
async function quarantineCorrupt(raw: Record<string, unknown>) {
  const base = emptyData() as unknown as Record<string, unknown>;
  const bad: string[] = [];
  const stamp = new Date().toISOString();
  for (const k of DATA_KEYS) {
    const v = raw[k];
    if (v === undefined) continue;
    const def = base[k];
    let keep: unknown = v, drop: unknown;
    if (Array.isArray(def)) {
      if (!Array.isArray(v)) { drop = v; keep = undefined; }
      else {
        const ok = (x: unknown) => !!x && typeof x === 'object' && !Array.isArray(x) && typeof (x as { id?: unknown }).id === 'string';
        const badItems = v.filter((x) => !ok(x));
        if (badItems.length) { drop = badItems; keep = v.filter(ok); }
      }
    } else if (def && typeof def === 'object' && (!v || typeof v !== 'object' || Array.isArray(v))) { drop = v; keep = undefined; }
    if (drop === undefined) continue;
    bad.push(k);
    if (keep === undefined) delete raw[k]; else raw[k] = keep;
    if (k !== 'sessions') await idb.set(`quarantine:${k}:${stamp}`, drop).catch(() => undefined);
  }
  if (bad.length) {
    useData.setState({ loadError: null });
    setTimeout(() => {
      void import('./ui').then(({ toast }) => toast(`Some saved ${bad.join(', ')} data was damaged and couldn’t be loaded. A copy was kept aside; everything else is safe.`, { tone: 'error' }));
    }, 1200);
  }
}

/* Convenience factories ------------------------------------------- */

export function newSession(p: Partial<StudySession> & Pick<StudySession, 'start' | 'minutes'>): StudySession {
  const d = new Date(p.start);
  return {
    id: uid(), subjectId: null, label: '', source: 'manual',
    day: toDateStr(d), end: new Date(d.getTime() + p.minutes * 60_000).toISOString(),
    taskId: null, taskTitle: '', projectId: null, plannedMin: null, kind: 'focus', status: 'completed',
    ...p,
  };
}

export function newTask(p: Partial<Task> = {}): Task {
  return {
    id: uid(),
    title: '',
    description: '',
    due: null,
    time: null,
    priority: 'medium',
    status: 'todo',
    category: '',
    subjectId: null,
    projectId: null,
    subtasks: [],
    recurrence: 'none',
    myDay: null,
    estimateMin: null,
    scheduledDate: null,
    scheduledStart: null,
    createdAt: new Date().toISOString(),
    completedAt: null,
    order: Date.now(),
    goalId: null,
    milestoneId: null,
    ...p,
  };
}

export const isOverdue = (t: Task) => t.status !== 'done' && !!t.due && t.due < todayStr();

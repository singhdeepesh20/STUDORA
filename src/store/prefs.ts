import { create } from 'zustand';
import { ACCENT_TO_THEME, DEFAULT_DARK, DEFAULT_LIGHT, themeById, validTheme } from '@/lib/themes';

/** Appearance mode. Light/Dark/System pick which theme (lightTheme or darkTheme) is shown. */
export type Theme = 'light' | 'dark' | 'system';
export type Density = 'comfortable' | 'compact';
export type Radius = 'soft' | 'balanced' | 'sharp';
export type Effects = 'subtle' | 'reduced';
export type MotionPref = 'full' | 'reduced' | 'off';
export type Background = 'none' | 'paper' | 'grain' | 'theme';
export type Intensity = 'minimal' | 'balanced' | 'expressive';
export type AccentLevel = 'soft' | 'balanced' | 'bold';
export type Accent = 'forest' | 'ocean' | 'indigo' | 'plum' | 'amber' | 'graphite';
export type WidgetId =
  | 'stats' | 'plan' | 'schedule' | 'priorities' | 'weekly' | 'deadlines' | 'exams' | 'habits' | 'projects';

export const WIDGET_LABELS: Record<WidgetId, string> = {
  stats: 'Today at a glance',
  plan: 'Today’s focus & up next',
  priorities: 'Today’s tasks',
  weekly: 'This week',
  projects: 'Active projects',
  schedule: 'Schedule',
  deadlines: 'Upcoming deadlines',
  exams: 'Exams',
  habits: 'Habits',
};
/** Which dashboard column a widget lives in. */
export const WIDGET_COLUMN: Record<WidgetId, 'top' | 'main' | 'side'> = {
  stats: 'top', plan: 'main', priorities: 'main', weekly: 'main', projects: 'main',
  schedule: 'side', deadlines: 'side', exams: 'side', habits: 'side',
};

export interface Prefs {
  theme: Theme;
  /** @deprecated replaced by themes; kept only to migrate old preferences */
  accent: Accent;
  lightTheme: string;
  darkTheme: string;
  favThemes: string[];
  recentThemes: string[];
  density: Density;
  radius: Radius;
  effects: Effects;
  motion: MotionPref;
  background: Background;
  /** Decorative atmosphere strength (aesthetic themes). Never affects text or contrast. */
  intensity: Intensity;
  accentLevel: AccentLevel;
  /** Optional theme for the Focus Room only ('' = same as the app). */
  focusTheme: string;
  weekStartsOn: 0 | 1;
  timeFormat: '12' | '24';
  sidebarCollapsed: boolean;
  notifyFocus: boolean;
  notifyDue: boolean;
  focusSound: boolean;
  widgets: { id: WidgetId; visible: boolean }[];
  taskView: 'list' | 'board' | 'calendar';
  calendarView: 'day' | 'week' | 'month';
  sampleLoaded: boolean;
  lastBackup: string | null;
  /** Working hours used by the planner to compute available time */
  workStart: string;
  workEnd: string;
  /** Duration used when a task has no estimate */
  defaultTaskMin: number;
}

const KEY = 'studyline:prefs';

const DEFAULT_WIDGETS: Prefs['widgets'] = (
  ['stats', 'plan', 'priorities', 'weekly', 'projects', 'schedule', 'deadlines', 'exams', 'habits'] as WidgetId[]
).map((id) => ({ id, visible: id !== 'projects' }));

const defaults: Prefs = {
  theme: 'system',
  accent: 'forest',
  lightTheme: DEFAULT_LIGHT,
  darkTheme: DEFAULT_DARK,
  favThemes: [],
  recentThemes: [],
  density: 'comfortable',
  radius: 'balanced',
  effects: 'subtle',
  motion: 'full',
  background: 'none',
  intensity: 'balanced',
  accentLevel: 'balanced',
  focusTheme: '',
  weekStartsOn: 1,
  timeFormat: '12',
  sidebarCollapsed: false,
  notifyFocus: false,
  notifyDue: false,
  focusSound: true,
  widgets: DEFAULT_WIDGETS,
  taskView: 'list',
  calendarView: 'week',
  sampleLoaded: false,
  lastBackup: null,
  workStart: '09:00',
  workEnd: '21:00',
  defaultTaskMin: 30,
};

function load(): Prefs {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '{}') as Partial<Prefs>;
    const p = { ...defaults, ...raw };
    // Migrate the old accent setting to the closest theme, then validate everything theme-related.
    if (!raw.lightTheme && raw.accent && ACCENT_TO_THEME[raw.accent]) p.lightTheme = ACCENT_TO_THEME[raw.accent];
    p.lightTheme = validTheme(p.lightTheme, 'light');
    p.darkTheme = validTheme(p.darkTheme, 'dark');
    if (!['light', 'dark', 'system'].includes(p.theme)) p.theme = 'system';
    p.favThemes = Array.isArray(p.favThemes) ? p.favThemes.filter((id) => !!themeById(id)) : [];
    p.recentThemes = Array.isArray(p.recentThemes) ? p.recentThemes.filter((id) => !!themeById(id)).slice(0, 4) : [];
    if (!['comfortable', 'compact'].includes(p.density)) p.density = 'comfortable';
    if (!['soft', 'balanced', 'sharp'].includes(p.radius)) p.radius = 'balanced';
    if (!['subtle', 'reduced'].includes(p.effects)) p.effects = 'subtle';
    // v1 values: motion 'system' → 'full' (device reduced-motion still always applies); background solid/texture → none/paper.
    if ((p.motion as string) === 'system') p.motion = 'full';
    if (!['full', 'reduced', 'off'].includes(p.motion)) p.motion = 'full';
    if ((p.background as string) === 'solid') p.background = 'none';
    if ((p.background as string) === 'texture') p.background = 'paper';
    if (!['none', 'paper', 'grain', 'theme'].includes(p.background)) p.background = 'none';
    if (!['minimal', 'balanced', 'expressive'].includes(p.intensity)) p.intensity = 'balanced';
    if (!['soft', 'balanced', 'bold'].includes(p.accentLevel)) p.accentLevel = 'balanced';
    if (p.focusTheme && !themeById(p.focusTheme)) p.focusTheme = '';
    // Ensure any widget added in a later version appears.
    const known = new Set(p.widgets.map((w) => w.id));
    // Keep the user's order; insert widgets added in later versions at their default position.
    const list = p.widgets.filter((w) => w.id in WIDGET_LABELS);
    DEFAULT_WIDGETS.forEach((w, i) => { if (!known.has(w.id)) list.splice(Math.min(i, list.length), 0, w); });
    p.widgets = list;
    return p;
  } catch {
    return defaults;
  }
}

interface PrefsState extends Prefs {
  set: (p: Partial<Prefs>) => void;
  resetWidgets: () => void;
  replace: (p: Partial<Prefs>) => void;
}

export const usePrefs = create<PrefsState>()((set) => ({
  ...load(),
  set: (p) => set(p),
  resetWidgets: () => set({ widgets: DEFAULT_WIDGETS }),
  replace: (p) => set({ ...defaults, ...p }),
}));

export const pickPrefs = (s: PrefsState): Prefs => {
  const { set: _s, resetWidgets: _r, replace: _p, ...rest } = s;
  void _s; void _r; void _p;
  return rest;
};

const inDemo = () => { try { return sessionStorage.getItem('studora:demo') === '1' || new URLSearchParams(location.search).has('demo'); } catch { return false; } };
usePrefs.subscribe((s) => {
  if (!inDemo()) { try { localStorage.setItem(KEY, JSON.stringify(pickPrefs(s))); } catch { /* quota / private mode */ } }
  applyTheme(s);
});

/** Resolved (effective) dark mode, for UI that needs to react to system theme changes. */
export const useResolvedDark = create<{ dark: boolean }>()(() => ({ dark: document.documentElement.classList.contains('dark') }));

let mql: MediaQueryList | null = null;
let lastKey = '';
let switchTimer: ReturnType<typeof setTimeout> | undefined;

/**
 * The single place that applies appearance to the document. Sets data attributes that the
 * token CSS keys off, so switching never reloads and never flashes.
 */
export function applyTheme(p: Pick<Prefs, 'theme' | 'lightTheme' | 'darkTheme' | 'density' | 'radius' | 'effects' | 'motion' | 'background' | 'intensity' | 'accentLevel'>, opts: { animate?: boolean } = {}) {
  const root = document.documentElement;
  const dark = p.theme === 'dark' || (p.theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  const themeId = dark ? validTheme(p.darkTheme, 'dark') : validTheme(p.lightTheme, 'light');
  const key = [themeId, p.density, p.radius, p.effects, p.motion, p.background, p.intensity, p.accentLevel].join('|');
  if (key === lastKey) return;
  const themeChanged = lastKey.split('|')[0] !== themeId && lastKey !== '';
  lastKey = key;
  // Crossfade colours (skipped for reduced motion and on first paint).
  const reduce = p.motion !== 'full' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (themeChanged && opts.animate !== false && !reduce) {
    root.classList.add('theme-switching');
    clearTimeout(switchTimer);
    switchTimer = setTimeout(() => root.classList.remove('theme-switching'), 380);
  }
  root.dataset.theme = themeId;
  root.classList.toggle('dark', dark);
  root.dataset.density = p.density;
  root.dataset.radius = p.radius;
  root.dataset.effects = p.effects;
  root.dataset.motion = p.motion;
  root.dataset.bg = p.background;
  root.dataset.intensity = p.intensity;
  if (p.accentLevel === 'balanced') delete root.dataset.accentLevel; else root.dataset.accentLevel = p.accentLevel;
  delete root.dataset.accent;
  if (useResolvedDark.getState().dark !== dark) useResolvedDark.setState({ dark });
  const bg = getComputedStyle(root).getPropertyValue('--bg').trim().split(/\s+/).map(Number);
  if (bg.length === 3) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', `rgb(${bg.join(',')})`);
  if (!mql) {
    mql = window.matchMedia('(prefers-color-scheme: dark)');
    mql.addEventListener('change', () => applyTheme(usePrefs.getState()));
  }
}

/**
 * Apply a theme from the Studio: sets it for its mode and records it as recently used.
 * In System mode, if the device is currently showing the other mode, switch to the theme's
 * mode so the user actually sees what they applied. Returns true if the mode was switched.
 */
export function chooseTheme(id: string): boolean {
  const t = themeById(id);
  if (!t) return false;
  const s = usePrefs.getState();
  const recentThemes = [id, ...s.recentThemes.filter((x) => x !== id)].slice(0, 4);
  const showingDark = useResolvedDark.getState().dark;
  const visible = (t.mode === 'dark') === showingDark;
  const theme: Theme = s.theme === 'system' && visible ? 'system' : t.mode;
  s.set(t.mode === 'light' ? { lightTheme: id, theme, recentThemes } : { darkTheme: id, theme, recentThemes });
  return theme !== s.theme;
}

export const APPEARANCE_DEFAULTS: Partial<Prefs> = {
  theme: 'system', lightTheme: DEFAULT_LIGHT, darkTheme: DEFAULT_DARK,
  density: 'comfortable', radius: 'balanced', effects: 'subtle', motion: 'full', background: 'none',
  intensity: 'balanced', accentLevel: 'balanced', focusTheme: '',
};

import {
  LayoutDashboard, Sun, CalendarDays, CalendarClock, CheckSquare, FolderKanban, BookOpen, GraduationCap,
  Repeat, Timer, StickyNote, Wallet, BarChart3, Target, Settings, Info, Compass, LayoutGrid, type LucideIcon,
} from 'lucide-react';

export interface NavItem { to: string; label: string; icon: LucideIcon; key?: string; /** Only active on an exact match */ end?: boolean }
export const NAV: { group: string; items: NavItem[] }[] = [
  { group: 'Workspace', items: [
    { to: '/', label: 'Overview', icon: LayoutDashboard, key: '1' },
    { to: '/plan', label: 'Plan', icon: CalendarClock, key: '2' },
    { to: '/my-day', label: 'My Day', icon: Sun, key: '3' },
    { to: '/tasks', label: 'Tasks', icon: CheckSquare, key: '4' },
    { to: '/calendar', label: 'Calendar', icon: CalendarDays, key: '5' },
    { to: '/projects', label: 'Projects', icon: FolderKanban },
  ] },
  { group: 'Academics', items: [
    { to: '/study', label: 'Study Planner', icon: BookOpen, key: '6' },
    { to: '/exams', label: 'Exam Center', icon: GraduationCap, key: '7' },
    { to: '/focus', label: 'Focus Room', icon: Timer, key: '8' },
    { to: '/notes', label: 'Notes', icon: StickyNote, key: '9' },
  ] },
  { group: 'Life', items: [
    { to: '/habits', label: 'Habits', icon: Repeat },
    { to: '/finance', label: 'Finance', icon: Wallet },
  ] },
  { group: 'Vision', items: [
    { to: '/vision', label: 'Vision', icon: Compass, end: true },
    { to: '/vision/boards', label: 'Vision Boards', icon: LayoutGrid },
    { to: '/vision/goals', label: 'My Goals', icon: Target },
  ] },
  { group: 'Insights', items: [
    { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  ] },
];
export const SETTINGS_NAV: NavItem = { to: '/settings', label: 'Settings', icon: Settings };
export const ABOUT_NAV: NavItem = { to: '/about', label: 'About STUDORA', icon: Info };
export const ALL_NAV = [...NAV.flatMap((g) => g.items), SETTINGS_NAV, ABOUT_NAV];

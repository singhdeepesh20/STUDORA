import { lazy, Suspense, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, Link } from 'react-router-dom';
import { useData } from './store/data';
import { Layout } from './components/shell/Layout';
import { Logo } from './components/shell/Logo';
import { Onboarding } from './pages/Onboarding';

import Overview from './pages/Overview';

const MyDay = lazy(() => import('./pages/MyDay'));
const Planner = lazy(() => import('./pages/Planner'));
const Tasks = lazy(() => import('./pages/Tasks'));
const Calendar = lazy(() => import('./pages/Calendar'));
const Projects = lazy(() => import('./pages/Projects'));
const Study = lazy(() => import('./pages/Study'));
const Exams = lazy(() => import('./pages/Exams'));
const Habits = lazy(() => import('./pages/Habits'));
const Focus = lazy(() => import('./pages/Focus'));
const Notes = lazy(() => import('./pages/Notes'));
const Finance = lazy(() => import('./pages/Finance'));
const Analytics = lazy(() => import('./pages/Analytics'));
const VisionHome = lazy(() => import('./pages/vision/Home'));
const VisionGoals = lazy(() => import('./pages/vision/Goals'));
const GoalDetail = lazy(() => import('./pages/vision/GoalDetail'));
const VisionBoards = lazy(() => import('./pages/vision/Boards'));
const VisionBoard = lazy(() => import('./pages/vision/Board'));
const VisionMilestones = lazy(() => import('./pages/vision/Milestones'));
const VisionReflections = lazy(() => import('./pages/vision/Reflections'));
const Settings = lazy(() => import('./pages/Settings'));
const About = lazy(() => import('./pages/About'));
// Landing is only for first-time visitors — keep it (and its 3D scenes) out of the app bundle.
const Landing = lazy(() => import('./pages/Landing').then((m) => ({ default: m.Landing })));

function NotFound() {
  return (
    <div className="text-center py-24">
      <p className="text-sm text-muted">404</p>
      <h1 className="text-lg font-semibold mt-1">This page doesn’t exist</h1>
      <Link to="/" className="inline-block mt-4 text-sm text-primary font-medium hover:underline">Back to Overview</Link>
    </div>
  );
}

function Splash() {
  return (
    <div className="min-h-dvh flex flex-col items-center justify-center gap-4 animate-fade-in">
      <Logo size={40} />
      <div className="h-1 w-24 rounded-full bg-sunken overflow-hidden" role="progressbar" aria-label="Loading STUDORA">
        <div className="h-full w-1/2 rounded-full bg-accent animate-[shimmer_1.1s_var(--ease-in-out)_infinite]" />
      </div>
    </div>
  );
}

export function App() {
  const hydrated = useData((s) => s.hydrated);
  const onboarded = useData((s) => s.profile.onboarded);
  useEffect(() => {
    // Warm the most-used routes after first paint so navigation feels instant (and works offline).
    if (!hydrated) return;
    const t = setTimeout(() => { void import('./pages/Tasks'); void import('./pages/MyDay'); void import('./pages/Focus'); }, 1200);
    return () => clearTimeout(t);
  }, [hydrated]);

  const [stage, setStage] = useState<'landing' | 'setup'>('landing');
  useEffect(() => { window.scrollTo(0, 0); }, [stage]);

  if (!hydrated) return <Splash />;
  if (!onboarded) return stage === 'landing'
    ? <Suspense fallback={<Splash />}><Landing onStart={() => setStage('setup')} /></Suspense>
    : <Onboarding onBack={() => setStage('landing')} />;
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Overview />} />
          <Route path="my-day" element={<MyDay />} />
          <Route path="plan" element={<Planner />} />
          <Route path="tasks" element={<Tasks />} />
          <Route path="calendar" element={<Calendar />} />
          <Route path="projects" element={<Projects />} />
          <Route path="study" element={<Study />} />
          <Route path="exams" element={<Exams />} />
          <Route path="habits" element={<Habits />} />
          <Route path="focus" element={<Focus />} />
          <Route path="notes" element={<Notes />} />
          <Route path="finance" element={<Finance />} />
          <Route path="analytics" element={<Analytics />} />
          <Route path="goals" element={<Navigate to="/vision/goals" replace />} />
          <Route path="vision" element={<VisionHome />} />
          <Route path="vision/goals" element={<VisionGoals />} />
          <Route path="vision/goals/:id" element={<GoalDetail />} />
          <Route path="vision/boards" element={<VisionBoards />} />
          <Route path="vision/boards/:id" element={<VisionBoard />} />
          <Route path="vision/milestones" element={<VisionMilestones />} />
          <Route path="vision/reflections" element={<VisionReflections />} />
          <Route path="settings" element={<Settings />} />
          <Route path="about" element={<About />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

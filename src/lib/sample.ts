import { addDays, getDay, setHours, setMinutes, subDays } from 'date-fns';
import type { Data, Subject, Task, TopicStatus } from './types';
import { toDateStr, uid } from './utils';
import { newSession, newTask } from '@/store/data';
import { emptyData } from '@/store/defaults';
import { artRef, newBoard, newGoal, newItem, newMilestone } from './vision';

/** Deterministic pseudo-random so sample data looks natural but stable. */
function rng(seed: number) { return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646; }

export function buildSampleData(profile: Data['profile']): Data {
  const r = rng(42);
  const now = new Date();
  const d = (n: number) => toDateStr(addDays(now, n));
  const iso = (n: number, h = 10, m = 0) => setMinutes(setHours(addDays(now, n), h), m).toISOString();
  const data = emptyData();
  data.profile = profile;

  const mk = (name: string, color: string, hrs: number, chapters: [string, string[]][]): Subject => ({
    id: uid(), name, color, weeklyGoalHours: hrs, goal: '', createdAt: iso(-30),
    chapters: chapters.map(([title, topics]) => ({
      id: uid(), title,
      topics: topics.map((t) => {
        const x = r();
        const status: TopicStatus = x < 0.35 ? 'revised' : x < 0.65 ? 'learning' : 'not_started';
        return { id: uid(), title: t, status, revisions: status === 'revised' ? 1 : 0, lastRevised: status === 'revised' ? iso(-Math.floor(r() * 10)) : null };
      }),
    })),
  });
  const math = mk('Mathematics', '#2F6FB3', 8, [
    ['Calculus', ['Limits & continuity', 'Derivatives', 'Applications of derivatives', 'Integrals']],
    ['Linear Algebra', ['Matrices', 'Determinants', 'Eigenvalues']],
    ['Probability', ['Conditional probability', 'Random variables', 'Distributions']],
  ]);
  const phys = mk('Physics', '#D9822B', 6, [
    ['Mechanics', ['Kinematics', 'Newton’s laws', 'Work & energy', 'Rotational motion']],
    ['Thermodynamics', ['Laws of thermodynamics', 'Heat engines', 'Entropy']],
    ['Optics', ['Reflection', 'Refraction', 'Wave optics']],
  ]);
  const cs = mk('Computer Science', '#20B879', 6, [
    ['Data Structures', ['Arrays & strings', 'Linked lists', 'Trees', 'Graphs']],
    ['Algorithms', ['Sorting', 'Binary search', 'Dynamic programming']],
  ]);
  const eng = mk('English', '#6D5BD0', 3, [
    ['Literature', ['Poetry analysis', 'Short stories', 'Novel study']],
    ['Writing', ['Essay structure', 'Argumentative writing']],
  ]);
  data.subjects = [math, phys, cs, eng];

  const subj = [math, phys, cs, eng];
  // Weekly timetable
  const slots: [number, number, string, string][] = [[1, 0, '17:00', '18:30'], [1, 2, '19:00', '20:00'], [2, 1, '17:00', '18:30'], [3, 0, '17:00', '18:30'], [3, 3, '19:00', '19:45'], [4, 2, '17:00', '18:30'], [5, 1, '17:00', '18:00'], [6, 0, '10:00', '12:00'], [6, 2, '14:00', '15:30']];
  data.schedule = slots.map(([wd, si, start, end]) => ({ id: uid(), weekday: wd, subjectId: subj[si].id, start, end }));

  // Study sessions for the last 20 days
  for (let i = 140; i >= 1; i--) {
    const n = i > 20 ? Math.floor(r() * (r() < 0.25 ? 1 : 3.4)) : Math.floor(r() * 4);
    for (let k = 0; k < n; k++) {
      const s = subj[Math.floor(r() * subj.length)];
      const mins = [25, 25, 25, 50, 45, 30][Math.floor(r() * 6)];
      data.sessions.push(newSession({ subjectId: s.id, start: iso(-i, 9 + k * 3 + Math.floor(r() * 2), 0), minutes: mins, plannedMin: mins, source: r() > 0.3 ? 'timer' : 'manual', kind: mins === 25 ? 'focus' : 'custom' }));
    }
  }
  data.sessions.push(newSession({ subjectId: math.id, label: 'Morning practice', start: setMinutes(setHours(now, Math.max(0, now.getHours() - 2)), 0).toISOString(), minutes: 25, plannedMin: 25, source: 'timer' }));

  const proj1 = uid(), proj2 = uid();
  data.projects = [
    { id: proj1, name: 'Physics lab report', description: 'Pendulum experiment write-up with error analysis.', type: 'academic', status: 'active', priority: 'high', startDate: d(-10), deadline: d(6), color: '#D9822B', createdAt: iso(-10),
      milestones: [{ id: uid(), title: 'Collect data', date: d(-6), done: true }, { id: uid(), title: 'Draft analysis', date: d(2), done: false }, { id: uid(), title: 'Submit', date: d(6), done: false }] },
    { id: proj2, name: 'Portfolio website', description: 'Personal site to showcase projects for internship applications.', type: 'personal', status: 'active', priority: 'medium', startDate: d(-20), deadline: d(25), color: '#20B879', createdAt: iso(-20),
      milestones: [{ id: uid(), title: 'Design mockups', date: d(-8), done: true }, { id: uid(), title: 'Build pages', date: d(10), done: false }, { id: uid(), title: 'Deploy', date: d(25), done: false }] },
  ];

  const T = (p: Partial<Task>) => newTask({ createdAt: iso(-12), ...p });
  data.tasks = [
    T({ title: 'Complete calculus problem set 4', due: d(0), time: '18:00', priority: 'high', subjectId: math.id, category: 'Assignment', subtasks: [{ id: uid(), title: 'Q1–Q5', done: true }, { id: uid(), title: 'Q6–Q10', done: false }] }),
    T({ title: 'Read chapter 7 — Wave optics', due: d(0), priority: 'medium', subjectId: phys.id, category: 'Reading' }),
    T({ title: 'Review flashcards', due: d(0), priority: 'low', recurrence: 'daily', category: 'Revision' }),
    T({ title: 'Draft analysis section', due: d(2), priority: 'high', projectId: proj1, subjectId: phys.id, status: 'doing' }),
    T({ title: 'Make graphs for lab data', due: d(1), priority: 'medium', projectId: proj1, subjectId: phys.id }),
    T({ title: 'Implement BFS & DFS practice', due: d(3), priority: 'medium', subjectId: cs.id, category: 'Practice' }),
    T({ title: 'Essay outline: argumentative writing', due: d(4), priority: 'medium', subjectId: eng.id, category: 'Assignment' }),
    T({ title: 'Email professor about internship', due: d(-1), priority: 'urgent', category: 'Admin' }),
    T({ title: 'Build projects page', due: d(8), priority: 'medium', projectId: proj2, status: 'doing' }),
    T({ title: 'Write About section copy', priority: 'low', projectId: proj2 }),
    T({ title: 'Pay hostel mess fee', due: d(5), priority: 'high', category: 'Admin' }),
  ];
  // Completed history for charts
  const doneTitles = ['Linear algebra worksheet', 'Kinematics notes', 'Sorting algorithms quiz', 'Poetry annotation', 'Lab data collection', 'Matrix practice', 'Library book return', 'Design mockups review', 'Derivatives revision', 'Linked list exercises', 'Group study prep', 'Weekly planning'];
  doneTitles.forEach((title, i) => {
    const ago = 1 + Math.floor(r() * 12);
    data.tasks.push(T({ title, due: d(-ago), status: 'done', completedAt: iso(-ago, 15 + (i % 5)), subjectId: subj[i % 4].id }));
  });
  data.tasks.push(T({ title: 'Plan today', due: d(0), status: 'done', completedAt: setMinutes(setHours(now, Math.max(0, now.getHours() - 1)), 0).toISOString(), category: 'Routine' }));

  data.tasks.forEach((t, i) => { if (t.subjectId && i % 3 === 0) t.estimateMin = [60, 90, 120, 45][i % 4]; });
  data.sessions = data.sessions.map((s) => {
    const pool = data.tasks.filter((t) => t.subjectId === s.subjectId);
    if (!pool.length || r() < 0.3) return s;
    const t = pool[Math.floor(r() * pool.length)];
    return { ...s, taskId: t.id, taskTitle: t.title, projectId: t.projectId };
  });

  const toExam = (s: Subject) => ({ id: uid(), name: s.name, color: s.color, chapters: s.chapters.map((c) => ({ id: uid(), title: c.title, topics: c.topics.map((t) => ({ id: uid(), title: t.title, status: t.status })) })) });
  data.exams = [
    { id: uid(), name: 'Mid-semester examinations', date: d(18), time: '09:30', location: 'Main hall', notes: '', createdAt: iso(-15), subjects: [toExam(math), toExam(phys)],
      questions: [{ id: uid(), text: 'Derive the work-energy theorem', done: true }, { id: uid(), text: 'Prove the chain rule', done: false }, { id: uid(), text: 'Carnot efficiency numericals', done: false }],
      checklist: [{ id: uid(), text: 'Make formula sheet', done: true }, { id: uid(), text: 'Solve 2 past papers', done: false }, { id: uid(), text: 'Revise all derivations', done: false }, { id: uid(), text: 'Timed mock test', done: false }] },
    { id: uid(), name: 'DSA practical', date: d(9), time: '14:00', location: 'Lab 3', notes: 'Bring student ID', createdAt: iso(-8),
      subjects: [toExam(cs)], questions: [], checklist: [{ id: uid(), text: 'Practice 10 problems', done: false }] },
  ];

  data.events = [
    { id: uid(), title: 'Linear Algebra lecture', date: d(0), start: '09:00', end: '10:00', category: 'class', notes: '', location: 'Room 204' },
    { id: uid(), title: 'Physics tutorial', date: d(0), start: '11:30', end: '12:30', category: 'class', notes: '', location: 'Room 112' },
    { id: uid(), title: 'Study group — DSA', date: d(1), start: '16:00', end: '17:30', category: 'study', notes: '', location: 'Library' },
    { id: uid(), title: 'Lab report due', date: d(6), start: '23:00', end: null, category: 'assignment', notes: '', location: '' },
    { id: uid(), title: 'Career fair', date: d(4), start: '10:00', end: '13:00', category: 'personal', notes: '', location: 'Auditorium' },
    { id: uid(), title: 'English seminar', date: d(2), start: '14:00', end: '15:00', category: 'class', notes: '', location: '' },
  ];

  const habit = (name: string, category: string, color: string, rate: number, days = [0, 1, 2, 3, 4, 5, 6]) => {
    const log: string[] = [];
    for (let i = 60; i >= 1; i--) { const dt = subDays(now, i); if (days.includes(getDay(dt)) && r() < rate) log.push(toDateStr(dt)); }
    return { id: uid(), name, category, color, days, log, archived: false, createdAt: subDays(now, 60).toISOString() };
  };
  data.habits = [
    habit('Study 2 hours', 'Study', '#174D35', 0.75),
    habit('Morning walk', 'Health', '#20B879', 0.6),
    habit('Read 20 pages', 'Mind', '#6D5BD0', 0.55),
    habit('Solve 2 coding problems', 'Skills', '#2F6FB3', 0.7, [1, 2, 3, 4, 5]),
  ];
  data.habits[1].log.push(d(0));

  const nt = (title: string, body: string, subjectId: string | null, tags: string[], pinned = false) => ({
    id: uid(), title, body, subjectId, tags, pinned, links: [] as { id: string; title: string; url: string }[], kind: 'note' as const, date: null, createdAt: iso(-5), updatedAt: iso(-2),
  });
  data.notes = [
    { ...nt('Calculus formula sheet', 'd/dx sin x = cos x\nd/dx e^x = e^x\n∫ 1/x dx = ln|x| + C\n\nChain rule: (f∘g)′ = f′(g)·g′', math.id, ['formulas', 'exam'], true), links: [{ id: uid(), title: 'Khan Academy — Calculus', url: 'https://www.khanacademy.org/math/calculus-1' }] },
    nt('Lab report structure', '1. Aim\n2. Apparatus\n3. Theory\n4. Observations\n5. Error analysis\n6. Conclusion', phys.id, ['lab']),
    nt('Internship ideas', '- Frontend roles at early-stage startups\n- Research assistant in CS dept\n- Open-source programs', null, ['career']),
    { id: uid(), title: 'Journal', body: 'Finished the problem set early. Need to start revising optics before the mid-sems.', subjectId: null, tags: [], pinned: false, links: [], kind: 'journal', date: d(-1), createdAt: iso(-1, 21), updatedAt: iso(-1, 21) },
  ];

  const tx = (type: 'income' | 'expense', amount: number, category: string, n: number, note = '') => ({ id: uid(), type, amount, category, date: d(n), note });
  const dom = now.getDate() - 1; // days since 1st
  const back = (k: number) => -Math.min(dom, k);
  data.transactions = [
    tx('income', 8000, 'Allowance', back(30), 'Monthly allowance'),
    tx('income', 2500, 'Freelance', back(6), 'Logo design'),
    tx('expense', 1800, 'Food', back(20), 'Mess top-up'),
    tx('expense', 350, 'Transport', back(15), 'Metro card'),
    tx('expense', 640, 'Books & supplies', back(12), 'Physics reference book'),
    tx('expense', 199, 'Subscriptions', back(10), 'Music'),
    tx('expense', 420, 'Food', back(4), 'Dinner with friends'),
    tx('expense', 260, 'Entertainment', back(2), 'Movie'),
    tx('expense', 120, 'Food', 0, 'Coffee & snacks'),
  ];
  data.budget = { monthly: 7000, categories: { Food: 3000, Transport: 600, Entertainment: 800 } };
  data.savings = [{ id: uid(), name: 'New laptop', target: 45000, saved: 12500, deadline: d(150) }];

  const ms = (title: string, n: number | null, done = false) => newMilestone({ title, date: n === null ? null : d(n), done, completedAt: done ? iso(-6) : null });
  const career = newGoal({
    title: 'Land a summer internship', category: 'career', deadline: d(90), startDate: d(-20), createdAt: iso(-20), updatedAt: iso(-1), priority: 'high', status: 'in_progress',
    motivation: 'Real-world experience before final year, and a reason to finish my portfolio.', successCriteria: 'An offer for a software or robotics internship.',
    cover: artRef('summit', 'Mountain peak at sunrise'), progressMode: 'milestones', projectIds: [proj2],
    milestones: [ms('Polish my résumé', -5, true), ms('Finish portfolio website', 25), ms('Apply to 15 companies', 45), ms('Practise interviews', 70)],
  });
  const grades = newGoal({
    title: 'Score 8.5+ CGPA this semester', category: 'academic', deadline: d(120), startDate: d(-20), createdAt: iso(-20), updatedAt: iso(-2), priority: 'high', status: 'in_progress',
    motivation: 'Keep scholarship eligibility and prove to myself I can stay consistent.', successCriteria: 'Semester GPA of 8.5 or higher.',
    cover: artRef('library', 'Shelves of books'), progressMode: 'tasks', habitIds: [data.habits[0].id],
    milestones: [ms('Submit all assignments on time', null, true), ms('Finish mid-sem syllabus', 15), ms('Two mock tests per subject', 30)],
  });
  const fitness = newGoal({
    title: 'Build a steady fitness routine', category: 'fitness', deadline: d(60), startDate: d(-14), createdAt: iso(-14), updatedAt: iso(-3), status: 'in_progress',
    motivation: 'More energy for long study days.', successCriteria: 'Walk or train five days a week for two months.',
    cover: artRef('stride', 'Running track'), progressMode: 'habits', habitIds: [data.habits[1].id],
  });
  const reading = newGoal({
    title: 'Read twelve books this year', category: 'growth', deadline: d(200), startDate: d(-40), createdAt: iso(-40), updatedAt: iso(-8), priority: 'low', status: 'in_progress',
    successCriteria: 'Twelve finished books.', cover: artRef('bloom', 'Flowers'), progressMode: 'manual', progress: 25, habitIds: [data.habits[2].id],
  });
  career.activity.push({ id: uid(), at: iso(-5, 18), kind: 'milestone', text: 'Completed milestone “Polish my résumé”' });
  grades.activity.push({ id: uid(), at: iso(-6, 20), kind: 'milestone', text: 'Completed milestone “Submit all assignments on time”' });
  reading.activity.push({ id: uid(), at: iso(-8, 21), kind: 'progress', text: 'Progress set to 25%' });
  data.goals = [career, grades, fitness, reading];
  const link = (title: string, g: typeof career, m?: number) => { const t = data.tasks.find((x) => x.title === title); if (t) { t.goalId = g.id; t.milestoneId = m === undefined ? null : g.milestones[m].id; } };
  link('Email professor about internship', career, 2);
  link('Build projects page', career, 1);
  link('Write About section copy', career, 1);
  link('Complete calculus problem set 4', grades, 1);
  link('Read chapter 7 — Wave optics', grades, 1);
  link('Draft analysis section', grades);
  link('Make graphs for lab data', grades);

  const careerBoard = newBoard({
    name: 'Career & Future', description: 'Where I’m heading after graduation.', color: 'chart-1', layout: 'collage', categories: ['career', 'academic'], createdAt: iso(-18), updatedAt: iso(-1),
    cover: artRef('horizon', 'Open horizon'),
    items: [
      newItem('image', { image: artRef('summit', 'Mountain peak'), caption: 'Build things that matter', size: 'l', pinned: true }),
      newItem('goal', { goalId: career.id }),
      newItem('affirmation', { text: 'I learn fast and I finish what I start.' }),
      newItem('image', { image: artRef('city', 'City skyline at dusk'), caption: 'Work in a robotics lab', size: 'm' }),
      newItem('milestone', { goalId: career.id, milestoneId: career.milestones[1].id }),
      newItem('note', { text: 'Ship one small project every month. Done beats perfect.' }),
      newItem('goal', { goalId: grades.id }),
      newItem('reminder', { text: 'Career fair — bring printed résumés', date: d(4) }),
    ],
  });
  const lifeBoard = newBoard({
    name: 'My Dream Life', description: 'Calm mornings, strong body, curious mind.', color: 'chart-4', layout: 'columns', categories: ['fitness', 'growth', 'travel'], createdAt: iso(-12), updatedAt: iso(-3),
    cover: artRef('sunrise', 'Sunrise'),
    items: [
      newItem('image', { image: artRef('ocean', 'Calm sea'), caption: 'See the coast of Kerala', size: 'm', pinned: true }),
      newItem('goal', { goalId: fitness.id }),
      newItem('affirmation', { text: 'Small steps, every day.' }),
      newItem('image', { image: artRef('bloom', 'Wildflowers'), caption: 'Grow slowly, on purpose', size: 'm' }),
      newItem('goal', { goalId: reading.id }),
      newItem('image', { image: artRef('aurora', 'Northern lights'), caption: 'Someday: the northern lights', size: 'm' }),
    ],
  });
  career.boardId = careerBoard.id;
  fitness.boardId = lifeBoard.id;
  reading.boardId = lifeBoard.id;
  data.boards = [careerBoard, lifeBoard];
  return data;
}

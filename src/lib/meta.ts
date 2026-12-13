import type { EventCategory, GoalArea, GoalHorizon, Priority, ProjectStatus, ProjectType, Recurrence, TopicStatus } from './types';

export const PRIORITIES: { value: Priority; label: string; color: string; rank: number }[] = [
  { value: 'urgent', label: 'Urgent', color: '#C83B3B', rank: 4 },
  { value: 'high', label: 'High', color: '#D9822B', rank: 3 },
  { value: 'medium', label: 'Medium', color: '#2F6FB3', rank: 2 },
  { value: 'low', label: 'Low', color: '#8A968F', rank: 1 },
];
export const priorityMeta = (p: Priority) => PRIORITIES.find((x) => x.value === p)!;

export const RECURRENCE: { value: Recurrence; label: string }[] = [
  { value: 'none', label: 'Does not repeat' },
  { value: 'daily', label: 'Every day' },
  { value: 'weekdays', label: 'Every weekday' },
  { value: 'weekly', label: 'Every week' },
  { value: 'monthly', label: 'Every month' },
];

export const EVENT_CATEGORIES: { value: EventCategory; label: string; color: string }[] = [
  { value: 'class', label: 'Class', color: '#2F6FB3' },
  { value: 'study', label: 'Study', color: '#20B879' },
  { value: 'assignment', label: 'Assignment', color: '#D9822B' },
  { value: 'exam', label: 'Exam', color: '#C83B3B' },
  { value: 'personal', label: 'Personal', color: '#6D5BD0' },
  { value: 'other', label: 'Other', color: '#6B7280' },
];
export const eventMeta = (c: EventCategory) => EVENT_CATEGORIES.find((x) => x.value === c) ?? EVENT_CATEGORIES[5];

export const TOPIC_STATUS: { value: TopicStatus; label: string; short: string }[] = [
  { value: 'not_started', label: 'Not started', short: 'To do' },
  { value: 'learning', label: 'Learning', short: 'Learning' },
  { value: 'revised', label: 'Revised', short: 'Revised' },
];
export const nextTopicStatus = (s: TopicStatus): TopicStatus =>
  s === 'not_started' ? 'learning' : s === 'learning' ? 'revised' : 'not_started';

export const PROJECT_STATUS: { value: ProjectStatus; label: string }[] = [
  { value: 'planning', label: 'Planning' },
  { value: 'active', label: 'Active' },
  { value: 'on_hold', label: 'On hold' },
  { value: 'completed', label: 'Completed' },
];
export const PROJECT_TYPES: { value: ProjectType; label: string }[] = [
  { value: 'academic', label: 'Academic' },
  { value: 'internship', label: 'Internship' },
  { value: 'personal', label: 'Personal' },
  { value: 'skill', label: 'Skill roadmap' },
];

export const GOAL_HORIZONS: { value: GoalHorizon; label: string }[] = [
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'long', label: 'Long-term' },
];
export const GOAL_AREAS: { value: GoalArea; label: string }[] = [
  { value: 'academic', label: 'Academic' },
  { value: 'career', label: 'Career' },
  { value: 'personal', label: 'Personal' },
  { value: 'health', label: 'Health' },
];

export const EXPENSE_CATEGORIES = ['Food', 'Transport', 'Books & supplies', 'Rent & bills', 'Subscriptions', 'Entertainment', 'Shopping', 'Health', 'Other'];
export const INCOME_CATEGORIES = ['Allowance', 'Part-time job', 'Scholarship', 'Freelance', 'Gift', 'Other'];
export const HABIT_CATEGORIES = ['Study', 'Health', 'Mind', 'Skills', 'Routine', 'General'];

export const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'CAD', 'AUD', 'SGD', 'AED', 'JPY', 'NGN', 'PKR', 'BDT', 'LKR', 'NPR', 'KES', 'ZAR', 'BRL', 'MXN', 'PHP', 'IDR', 'MYR'];

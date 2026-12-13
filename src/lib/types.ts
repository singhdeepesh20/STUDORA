export type ID = string;
/** Local calendar date, yyyy-MM-dd */
export type DateStr = string;
/** 24h clock, HH:mm */
export type TimeStr = string;

export type Priority = 'low' | 'medium' | 'high' | 'urgent';
export type TaskStatus = 'todo' | 'doing' | 'done';
export type Recurrence = 'none' | 'daily' | 'weekdays' | 'weekly' | 'monthly';

export interface Subtask { id: ID; title: string; done: boolean }

export interface Task {
  id: ID;
  title: string;
  description: string;
  due: DateStr | null;
  time: TimeStr | null;
  priority: Priority;
  status: TaskStatus;
  category: string;
  subjectId: ID | null;
  projectId: ID | null;
  subtasks: Subtask[];
  recurrence: Recurrence;
  /** Pinned into today's priority list on My Day */
  myDay: DateStr | null;
  /** Optional time estimate in minutes */
  estimateMin: number | null;
  /** When the user plans to work on it (separate from the deadline) */
  scheduledDate: DateStr | null;
  scheduledStart: TimeStr | null;
  createdAt: string;
  completedAt: string | null;
  order: number;
  /** STUDORA Vision: the life goal (and optionally milestone) this task moves forward. */
  goalId: ID | null;
  milestoneId: ID | null;
}

export type TopicStatus = 'not_started' | 'learning' | 'revised';
export interface Topic { id: ID; title: string; status: TopicStatus; revisions: number; lastRevised: string | null }
export interface Chapter { id: ID; title: string; topics: Topic[] }

export interface Subject {
  id: ID;
  name: string;
  color: string;
  weeklyGoalHours: number;
  goal: string;
  chapters: Chapter[];
  createdAt: string;
}

export interface ScheduleSlot {
  id: ID;
  subjectId: ID;
  weekday: number; // 0 = Sunday
  start: TimeStr;
  end: TimeStr;
}

export interface ExamTopic { id: ID; title: string; status: TopicStatus }
export interface ExamChapter { id: ID; title: string; topics: ExamTopic[] }
export interface ExamSubject { id: ID; name: string; color: string; chapters: ExamChapter[] }
export interface CheckItem { id: ID; text: string; done: boolean }

export interface Exam {
  id: ID;
  name: string;
  date: DateStr;
  time: TimeStr | null;
  location: string;
  notes: string;
  subjects: ExamSubject[];
  questions: CheckItem[];
  checklist: CheckItem[];
  createdAt: string;
}

export type EventCategory = 'class' | 'study' | 'assignment' | 'exam' | 'personal' | 'other';
export interface CalEvent {
  id: ID;
  title: string;
  date: DateStr;
  start: TimeStr | null;
  end: TimeStr | null;
  category: EventCategory;
  notes: string;
  location: string;
}

export type ProjectStatus = 'planning' | 'active' | 'on_hold' | 'completed';
export type ProjectType = 'academic' | 'internship' | 'personal' | 'skill';
export interface Milestone { id: ID; title: string; date: DateStr | null; done: boolean }
export interface Project {
  id: ID;
  name: string;
  description: string;
  type: ProjectType;
  status: ProjectStatus;
  priority: Priority;
  startDate: DateStr | null;
  deadline: DateStr | null;
  color: string;
  milestones: Milestone[];
  createdAt: string;
}

export interface Habit {
  id: ID;
  name: string;
  category: string;
  color: string;
  /** Days of week the habit is scheduled (0 = Sunday). */
  days: number[];
  log: DateStr[];
  archived: boolean;
  createdAt: string;
}

export type SessionKind = 'focus' | 'custom';
/** `completed` counts toward focus time; `cancelled` (reset/skipped) is kept for history only. */
export type SessionStatus = 'completed' | 'cancelled';

/** A focus or logged study session. Persisted one record per session in the `focus_sessions` store. */
export interface StudySession {
  id: ID;
  subjectId: ID | null;
  label: string;
  /** ISO timestamp of session start */
  start: string;
  /** ISO timestamp of session end */
  end: string | null;
  /** Local calendar day of `start` (yyyy-MM-dd) — indexed */
  day: DateStr;
  /** Actual focused minutes (paused time excluded), 0.1-minute precision */
  minutes: number;
  plannedMin: number | null;
  source: 'timer' | 'manual';
  kind: SessionKind;
  status: SessionStatus;
  /** Linked planner task (indexed) plus a title snapshot in case the task is later deleted */
  taskId: ID | null;
  taskTitle: string;
  projectId: ID | null;
}

export interface LinkRef { id: ID; title: string; url: string }
export interface Note {
  id: ID;
  title: string;
  body: string;
  subjectId: ID | null;
  tags: string[];
  pinned: boolean;
  links: LinkRef[];
  kind: 'note' | 'journal';
  /** For journal entries: the day it belongs to */
  date: DateStr | null;
  createdAt: string;
  updatedAt: string;
}

export interface Transaction {
  id: ID;
  type: 'income' | 'expense';
  amount: number;
  category: string;
  date: DateStr;
  note: string;
}
export interface SavingsGoal { id: ID; name: string; target: number; saved: number; deadline: DateStr | null }

export type GoalHorizon = 'daily' | 'weekly' | 'monthly' | 'long';
/** Legacy coarse area (pre-Vision). Kept in sync with `category` for older views. */
export type GoalArea = 'academic' | 'career' | 'personal' | 'health';
export type GoalStatus = 'not_started' | 'in_progress' | 'paused' | 'completed' | 'archived';
/** How a goal's progress is calculated — never mixed into one blended number. */
export type ProgressMode = 'manual' | 'milestones' | 'tasks' | 'habits';

/**
 * A picture used by goals and boards. Binary uploads live in the `vision_assets` IndexedDB
 * store (`asset`), remote pictures are referenced by `url`, and `art` is a bundled illustration.
 * x/y are the focal point (0-100) used for object-position cropping.
 */
export interface ImageRef { kind: 'asset' | 'url' | 'art'; ref: string; alt: string; x: number; y: number }

export interface GoalMilestone extends Milestone {
  description: string;
  priority: Priority;
  notes: string;
  completedAt: string | null;
}
export type GoalActivityKind = 'created' | 'milestone' | 'progress' | 'status' | 'link' | 'edit' | 'reflection';
export interface GoalActivity { id: ID; at: string; kind: GoalActivityKind; text: string }
export interface GoalReflection { working: string; difficult: string; change: string; next: string; updatedAt: string | null }

export interface Goal {
  id: ID;
  title: string;
  description: string;
  horizon: GoalHorizon;
  area: GoalArea;
  /** Target date */
  deadline: DateStr | null;
  milestones: GoalMilestone[];
  /** Manual progress 0-100 (used when progressMode is 'manual') */
  progress: number;
  completedAt: string | null;
  createdAt: string;
  /** Preset category id (see VISION_CATEGORIES) or a custom label */
  category: string;
  cover: ImageRef | null;
  startDate: DateStr | null;
  priority: Priority;
  status: GoalStatus;
  progressMode: ProgressMode;
  motivation: string;
  successCriteria: string;
  notes: string;
  boardId: ID | null;
  habitIds: ID[];
  projectIds: ID[];
  activity: GoalActivity[];
  reflection: GoalReflection;
  updatedAt: string;
}

export type BoardItemType = 'image' | 'note' | 'affirmation' | 'quote' | 'goal' | 'milestone' | 'reminder';
export type BoardItemSize = 's' | 'm' | 'l' | 'w';
export interface BoardItem {
  id: ID;
  type: BoardItemType;
  text: string;
  /** Quote author, or image caption */
  caption: string;
  image: ImageRef | null;
  goalId: ID | null;
  milestoneId: ID | null;
  date: DateStr | null;
  pinned: boolean;
  size: BoardItemSize;
}
export type BoardLayout = 'collage' | 'grid' | 'columns';
export interface VisionBoard {
  id: ID;
  name: string;
  description: string;
  cover: ImageRef | null;
  /** A theme token name (e.g. 'chart-2'), so board colours follow the active theme */
  color: string;
  layout: BoardLayout;
  categories: string[];
  items: BoardItem[];
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface GoalReview {
  id: ID;
  kind: 'weekly' | 'monthly';
  /** Week start (yyyy-MM-dd) or month (yyyy-MM) */
  period: string;
  answers: Record<string, string>;
  createdAt: string;
  updatedAt: string;
}

export interface Profile {
  name: string;
  level: 'school' | 'college' | 'university' | 'aspirant' | 'other';
  institution: string;
  dailyStudyTargetMin: number;
  dailyFocusTargetMin: number;
  currency: string;
  onboarded: boolean;
}

export interface Budget { monthly: number; categories: Record<string, number> }

/** One record per calendar day: the Daily Reset (morning plan + evening review). */
export interface DayPlan {
  id: DateStr; // the date itself — one plan per day
  intention: string;
  /** Up to three most important task ids for the day */
  top: ID[];
  focusGoalMin: number | null;
  plannedAt: string | null;
  review: { achievement: string; wentWell: string; improve: string } | null;
  reviewedAt: string | null;
}

export interface Data {
  version: number;
  profile: Profile;
  tasks: Task[];
  subjects: Subject[];
  schedule: ScheduleSlot[];
  exams: Exam[];
  events: CalEvent[];
  projects: Project[];
  habits: Habit[];
  sessions: StudySession[];
  notes: Note[];
  transactions: Transaction[];
  budget: Budget;
  savings: SavingsGoal[];
  goals: Goal[];
  days: DayPlan[];
  boards: VisionBoard[];
  reviews: GoalReview[];
}

export type CollectionKey =
  | 'tasks' | 'subjects' | 'schedule' | 'exams' | 'events' | 'projects'
  | 'habits' | 'sessions' | 'notes' | 'transactions' | 'savings' | 'goals' | 'days' | 'boards' | 'reviews';

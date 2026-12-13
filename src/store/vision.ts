import type { BoardItem, Goal, GoalActivityKind, GoalMilestone, GoalStatus, Task, VisionBoard } from '@/lib/types';
import { activity, newBoard, statusLabel } from '@/lib/vision';
import { scheduleAssetCleanup } from '@/lib/assets';
import { todayStr, uid } from '@/lib/utils';
import { newTask, useData } from './data';

/**
 * STUDORA Vision actions. Everything goes through the existing `useData` store, so persistence,
 * cross-tab sync, demo mode and backups work unchanged. Tasks are created with the existing task
 * factory — no parallel task, habit or project records are ever made.
 */
const S = () => useData.getState();
const stamp = () => new Date().toISOString();
const goal = (id: string) => S().goals.find((g) => g.id === id);

export function updateGoal(id: string, patch: Partial<Goal> | ((g: Goal) => Partial<Goal>), log?: { kind: GoalActivityKind; text: string }) {
  S().update('goals', id, (g) => {
    const p = typeof patch === 'function' ? patch(g) : patch;
    const act = log ? [...g.activity, activity(log.kind, log.text)].slice(-200) : g.activity;
    return { ...p, activity: act, updatedAt: stamp() };
  });
}

export function setGoalStatus(id: string, status: GoalStatus) {
  const g = goal(id);
  if (!g || g.status === status) return;
  updateGoal(id, { status, completedAt: status === 'completed' ? stamp() : status === 'archived' ? g.completedAt : null }, { kind: 'status', text: `Status changed to ${statusLabel(status)}` });
}

export function setManualProgress(id: string, value: number) {
  const g = goal(id);
  if (!g) return;
  const v = Math.max(0, Math.min(100, Math.round(value)));
  // Collapse rapid slider changes into one activity entry.
  const last = g.activity[g.activity.length - 1];
  const recent = last?.kind === 'progress' && Date.now() - Date.parse(last.at) < 120_000;
  S().update('goals', id, (x) => ({
    progress: v, updatedAt: stamp(),
    status: x.status === 'not_started' && v > 0 ? 'in_progress' : x.status,
    activity: [...(recent ? x.activity.slice(0, -1) : x.activity), activity('progress', `Progress set to ${v}%`)].slice(-200),
  }));
}

export function setMilestones(id: string, milestones: GoalMilestone[], log?: { kind: GoalActivityKind; text: string }) {
  updateGoal(id, { milestones }, log);
}

export function toggleMilestone(goalId: string, msId: string) {
  const g = goal(goalId);
  const m = g?.milestones.find((x) => x.id === msId);
  if (!g || !m) return;
  const done = !m.done;
  updateGoal(goalId, (x) => ({
    milestones: x.milestones.map((y) => (y.id === msId ? { ...y, done, completedAt: done ? stamp() : null } : y)),
    status: done && x.status === 'not_started' ? 'in_progress' : x.status,
  }), { kind: 'milestone', text: done ? `Completed milestone “${m.title}”` : `Reopened milestone “${m.title}”` });
}

export function moveMilestone(goalId: string, msId: string, dir: -1 | 1) {
  const g = goal(goalId);
  if (!g) return;
  const i = g.milestones.findIndex((m) => m.id === msId);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= g.milestones.length) return;
  const list = [...g.milestones];
  [list[i], list[j]] = [list[j], list[i]];
  updateGoal(goalId, { milestones: list });
}

export function removeMilestone(goalId: string, msId: string) {
  const g = goal(goalId);
  const m = g?.milestones.find((x) => x.id === msId);
  if (!g || !m) return;
  useData.setState((s) => ({ tasks: s.tasks.map((t) => (t.milestoneId === msId ? { ...t, milestoneId: null } : t)) }));
  updateGoal(goalId, { milestones: g.milestones.filter((x) => x.id !== msId) }, { kind: 'edit', text: `Removed milestone “${m.title}”` });
}

/* Task links ------------------------------------------------------------- */

export function linkTask(taskId: string, goalId: string | null, milestoneId: string | null = null) {
  const t = S().tasks.find((x) => x.id === taskId);
  if (!t) return;
  S().update('tasks', taskId, { goalId, milestoneId: goalId ? milestoneId : null });
  if (goalId && t.goalId !== goalId) updateGoal(goalId, {}, { kind: 'link', text: `Linked task “${t.title}”` });
  if (!goalId && t.goalId) updateGoal(t.goalId, {}, { kind: 'link', text: `Unlinked task “${t.title}”` });
}

/** Create a real planner task attached to a goal (and optionally a milestone). */
export function createGoalTask(goalId: string, title: string, extra: Partial<Task> = {}): Task {
  const t = newTask({ title: title.trim(), goalId, ...extra });
  S().add('tasks', t);
  updateGoal(goalId, (g) => ({ status: g.status === 'not_started' ? 'in_progress' : g.status }), { kind: 'link', text: `Added task “${t.title}”` });
  return t;
}

/** Put an existing task on today's list (My Day). Never moves its deadline. */
export const addToToday = (taskId: string) => S().update('tasks', taskId, { myDay: todayStr() });

export function linkHabit(goalId: string, habitId: string, on: boolean) {
  const h = S().habits.find((x) => x.id === habitId);
  updateGoal(goalId, (g) => ({ habitIds: on ? [...new Set([...g.habitIds, habitId])] : g.habitIds.filter((x) => x !== habitId) }),
    h ? { kind: 'link', text: `${on ? 'Linked' : 'Unlinked'} habit “${h.name}”` } : undefined);
}
export function linkProject(goalId: string, projectId: string, on: boolean) {
  const p = S().projects.find((x) => x.id === projectId);
  updateGoal(goalId, (g) => ({ projectIds: on ? [...new Set([...g.projectIds, projectId])] : g.projectIds.filter((x) => x !== projectId) }),
    p ? { kind: 'link', text: `${on ? 'Linked' : 'Unlinked'} project “${p.name}”` } : undefined);
}

/** Delete a goal. Linked tasks are kept (just unlinked); board cards that showed it are removed. */
export function deleteGoal(id: string) {
  useData.setState((s) => ({
    goals: s.goals.filter((g) => g.id !== id),
    tasks: s.tasks.map((t) => (t.goalId === id ? { ...t, goalId: null, milestoneId: null } : t)),
    boards: s.boards.map((b) => (b.items.some((i) => i.goalId === id) ? { ...b, items: b.items.filter((i) => i.goalId !== id), updatedAt: stamp() } : b)),
  }));
  scheduleAssetCleanup();
}

/* Boards ----------------------------------------------------------------- */

export function updateBoard(id: string, patch: Partial<VisionBoard> | ((b: VisionBoard) => Partial<VisionBoard>)) {
  S().update('boards', id, (b) => ({ ...(typeof patch === 'function' ? patch(b) : patch), updatedAt: stamp() }));
}
export function setItems(boardId: string, fn: (items: BoardItem[]) => BoardItem[]) {
  updateBoard(boardId, (b) => ({ items: fn(b.items) }));
}
export function duplicateBoard(id: string): VisionBoard | undefined {
  const b = S().boards.find((x) => x.id === id);
  if (!b) return;
  const copy = newBoard({ ...b, id: uid(), name: `${b.name} (copy)`, archived: false, items: b.items.map((i) => ({ ...i, id: uid() })), createdAt: stamp(), updatedAt: stamp() });
  S().add('boards', copy);
  return copy;
}
export function deleteBoard(id: string) {
  useData.setState((s) => ({
    boards: s.boards.filter((b) => b.id !== id),
    goals: s.goals.map((g) => (g.boardId === id ? { ...g, boardId: null } : g)),
  }));
  scheduleAssetCleanup();
}

import { format } from 'date-fns';
import type { Goal, GoalReview, VisionBoard } from './types';
import { cleanBoard, cleanGoal, cleanReview } from './vision';
import { exportAssets, importAssets, parseAssetExports, referencedAssets, scheduleAssetCleanup, type AssetExport } from './assets';
import { download } from './utils';
import { flushData, useData } from '@/store/data';

/**
 * STUDORA Vision export format (schema 1):
 *  { app: 'studora', kind: 'vision', schema, exportedAt,
 *    goals, boards, reviews,             — the Vision records
 *    taskLinks: [{ taskId, goalId, milestoneId, title }]  — goal↔task relationships
 *    assets: [{ id, type, name, w, h, createdAt, data }] — uploaded images as data URLs }
 * Images linked by URL are kept as links; bundled illustrations need nothing extra.
 */
export const VISION_SCHEMA = 1;
export interface TaskLink { taskId: string; goalId: string; milestoneId: string | null; title: string }
export interface VisionFile { app: 'studora'; kind: 'vision'; schema: number; exportedAt: string; goals: Goal[]; boards: VisionBoard[]; reviews: GoalReview[]; taskLinks: TaskLink[]; assets: AssetExport[] }

export async function exportVision() {
  await flushData();
  const s = useData.getState();
  const file: VisionFile = {
    app: 'studora', kind: 'vision', schema: VISION_SCHEMA, exportedAt: new Date().toISOString(),
    goals: s.goals, boards: s.boards, reviews: s.reviews,
    taskLinks: s.tasks.filter((t) => t.goalId).map((t) => ({ taskId: t.id, goalId: t.goalId!, milestoneId: t.milestoneId, title: t.title })),
    assets: await exportAssets(referencedAssets(s)),
  };
  download(`studora-vision-${format(new Date(), 'yyyy-MM-dd-HHmm')}.json`, JSON.stringify(file));
  return file;
}

export interface VisionImportPlan {
  goals: Goal[]; boards: VisionBoard[]; reviews: GoalReview[]; taskLinks: TaskLink[]; assets: AssetExport[];
  counts: { goals: number; boards: number; reviews: number; images: number; dupGoals: number; dupBoards: number; dupReviews: number; links: number; unmatchedLinks: number; droppedRelations: number };
  exportedAt: string | null;
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => isObj(x) && typeof x.id === 'string' && x.id.length <= 64) : []);

/** Parse and validate a Vision export. Throws a readable error for anything malformed. */
export async function readVisionFile(file: File): Promise<VisionImportPlan> {
  if (file.size > 300 * 1024 * 1024) throw new Error('That file is too large.');
  let raw: unknown;
  try { raw = JSON.parse(await file.text()); } catch { throw new Error('This file isn’t valid JSON.'); }
  if (!isObj(raw) || raw.app !== 'studora') throw new Error('This isn’t a STUDORA export.');
  // Accept a full STUDORA backup too: Vision records live under `data`.
  const src = raw.kind === 'vision' ? raw : isObj(raw.data) ? { ...raw.data, assets: raw.assets } as Record<string, unknown> : null;
  if (!src) throw new Error('This file doesn’t contain STUDORA Vision data.');
  if (typeof raw.schema === 'number' && raw.kind === 'vision' && raw.schema > VISION_SCHEMA) throw new Error('This export was made by a newer version of STUDORA.');

  const goals = list(src.goals).map(cleanGoal);
  const boards = list(src.boards).map(cleanBoard);
  const reviews = list(src.reviews).map(cleanReview).filter((r): r is GoalReview => !!r);
  const assets = parseAssetExports(src.assets);
  let taskLinks: TaskLink[] = Array.isArray(src.taskLinks)
    ? src.taskLinks.filter(isObj).filter((l) => typeof l.taskId === 'string' && typeof l.goalId === 'string').map((l) => ({ taskId: l.taskId as string, goalId: l.goalId as string, milestoneId: typeof l.milestoneId === 'string' ? l.milestoneId : null, title: String(l.title ?? '') }))
    : list(src.tasks).filter((t) => typeof t.goalId === 'string').map((t) => ({ taskId: t.id as string, goalId: t.goalId as string, milestoneId: typeof t.milestoneId === 'string' ? t.milestoneId : null, title: String(t.title ?? '') }));
  if (!goals.length && !boards.length && !reviews.length) throw new Error('No goals, boards or reflections were found in this file.');

  // Validate relationships against this device's data and the file itself.
  const s = useData.getState();
  const goalIds = new Set([...goals, ...s.goals].map((g) => g.id));
  const habitIds = new Set(s.habits.map((h) => h.id));
  const projectIds = new Set(s.projects.map((p) => p.id));
  const boardIds = new Set([...boards, ...s.boards].map((b) => b.id));
  let dropped = 0;
  const fixedGoals = goals.map((g) => {
    const h = g.habitIds.filter((x) => habitIds.has(x)), p = g.projectIds.filter((x) => projectIds.has(x));
    const b = g.boardId && boardIds.has(g.boardId) ? g.boardId : null;
    dropped += g.habitIds.length - h.length + g.projectIds.length - p.length + (g.boardId && !b ? 1 : 0);
    return { ...g, habitIds: h, projectIds: p, boardId: b };
  });
  const fixedBoards = boards.map((b) => ({ ...b, items: b.items.filter((i) => (i.type === 'goal' || i.type === 'milestone' ? !!i.goalId && goalIds.has(i.goalId) : true)) }));
  dropped += boards.reduce((a, b, i) => a + b.items.length - fixedBoards[i].items.length, 0);
  const taskIds = new Set(s.tasks.map((t) => t.id));
  const before = taskLinks.length;
  taskLinks = taskLinks.filter((l) => goalIds.has(l.goalId));
  const existing = { g: new Set(s.goals.map((x) => x.id)), b: new Set(s.boards.map((x) => x.id)), r: new Set(s.reviews.map((x) => `${x.kind}:${x.period}`)) };

  return {
    goals: fixedGoals, boards: fixedBoards, reviews, taskLinks, assets,
    exportedAt: typeof raw.exportedAt === 'string' ? raw.exportedAt : null,
    counts: {
      goals: goals.length, boards: boards.length, reviews: reviews.length, images: assets.length,
      dupGoals: goals.filter((g) => existing.g.has(g.id)).length, dupBoards: boards.filter((b) => existing.b.has(b.id)).length,
      dupReviews: reviews.filter((r) => existing.r.has(`${r.kind}:${r.period}`)).length,
      links: taskLinks.filter((l) => taskIds.has(l.taskId)).length, unmatchedLinks: taskLinks.filter((l) => !taskIds.has(l.taskId)).length + (before - taskLinks.length),
      droppedRelations: dropped,
    },
  };
}

/**
 * Apply an import. `merge` keeps everything already here and only adds records that aren't
 * (duplicates by id — and reviews by period — are skipped). `replace` swaps all Vision data for
 * the file's; tasks, habits and the rest of STUDORA are never touched beyond goal links.
 */
export async function applyVisionImport(p: VisionImportPlan, mode: 'merge' | 'replace') {
  const s = useData.getState();
  const taskIds = new Set(s.tasks.map((t) => t.id));
  if (mode === 'replace') {
    const ids = new Set(p.goals.map((g) => g.id));
    useData.setState({
      goals: p.goals, boards: p.boards, reviews: p.reviews,
      tasks: s.tasks.map((t) => {
        const l = p.taskLinks.find((x) => x.taskId === t.id);
        if (l) return { ...t, goalId: l.goalId, milestoneId: l.milestoneId };
        return t.goalId && !ids.has(t.goalId) ? { ...t, goalId: null, milestoneId: null } : t;
      }),
    });
    await importAssets(p.assets, { skipExisting: false });
    scheduleAssetCleanup();
  } else {
    const g0 = new Set(s.goals.map((x) => x.id)), b0 = new Set(s.boards.map((x) => x.id)), r0 = new Set(s.reviews.map((x) => `${x.kind}:${x.period}`));
    const newGoals = p.goals.filter((g) => !g0.has(g.id));
    const newIds = new Set(newGoals.map((g) => g.id));
    useData.setState({
      goals: [...s.goals, ...newGoals],
      boards: [...s.boards, ...p.boards.filter((b) => !b0.has(b.id))],
      reviews: [...s.reviews, ...p.reviews.filter((r) => !r0.has(`${r.kind}:${r.period}`))],
      // Only fill links for newly added goals, and never steal a task already linked elsewhere.
      tasks: s.tasks.map((t) => {
        const l = p.taskLinks.find((x) => x.taskId === t.id && newIds.has(x.goalId));
        return l && !t.goalId ? { ...t, goalId: l.goalId, milestoneId: l.milestoneId } : t;
      }),
    });
    await importAssets(p.assets, { skipExisting: true });
  }
  return { linked: p.taskLinks.filter((l) => taskIds.has(l.taskId)).length };
}

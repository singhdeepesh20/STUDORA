import type { Data } from './types';
import { getData, flushData, useData } from '@/store/data';
import { normalize } from '@/store/defaults';
import { pickPrefs, usePrefs, type Prefs } from '@/store/prefs';
import { download } from './utils';
import { format } from 'date-fns';
import { exportAssets, importAssets, parseAssetExports, type AssetExport } from './assets';

/** schema 2 adds `assets`: uploaded Vision images as data URLs, so a backup is complete on its own. */
export interface BackupFile { app: 'studora'; schema: number; exportedAt: string; data: Data; prefs?: Partial<Prefs>; assets?: AssetExport[] }

export async function exportBackup() {
  await flushData();
  const file: BackupFile = { app: 'studora', schema: 2, exportedAt: new Date().toISOString(), data: getData(), prefs: pickPrefs(usePrefs.getState()), assets: await exportAssets() };
  download(`studora-backup-${format(new Date(), 'yyyy-MM-dd-HHmm')}.json`, JSON.stringify(file, null, 2));
  usePrefs.getState().set({ lastBackup: file.exportedAt });
}

export async function readBackup(file: File): Promise<{ data: Data; prefs?: Partial<Prefs>; assets: AssetExport[]; summary: string }> {
  if (file.size > 300 * 1024 * 1024) throw new Error('That file is too large to be a STUDORA backup.');
  let raw: unknown;
  try { raw = JSON.parse(await file.text()); } catch { throw new Error('This file isn’t valid JSON.'); }
  const obj = raw as Partial<BackupFile>;
  if (obj && typeof obj === 'object' && 'app' in obj && obj.app !== 'studora' && (obj.app as unknown as string) !== 'studyline') throw new Error('This backup was made by a different app.');
  const data = normalize(raw);
  const assets = parseAssetExports((obj as Partial<BackupFile>)?.assets);
  const summary = `${data.tasks.length} tasks, ${data.subjects.length} subjects, ${data.notes.length} notes, ${data.habits.length} habits, ${data.sessions.length} study sessions, ${data.goals.length} goals, ${data.boards.length} vision boards${assets.length ? `, ${assets.length} images` : ''}`;
  const prefs = obj && typeof obj === 'object' && obj.prefs && typeof obj.prefs === 'object' ? obj.prefs : undefined;
  return { data, prefs, assets, summary };
}

export async function applyBackup(b: { data: Data; prefs?: Partial<Prefs>; assets?: AssetExport[] }) {
  const data = { ...b.data, profile: { ...b.data.profile, onboarded: true } };
  await useData.getState().replaceAll(data);
  if (b.assets?.length) await importAssets(b.assets, { skipExisting: false });
  if (b.prefs) {
    const { theme, accent, weekStartsOn, timeFormat, widgets, taskView, calendarView, focusSound } = b.prefs;
    usePrefs.getState().set(Object.fromEntries(Object.entries({ theme, accent, weekStartsOn, timeFormat, widgets, taskView, calendarView, focusSound }).filter(([, v]) => v !== undefined)) as Partial<Prefs>);
  }
  usePrefs.getState().set({ sampleLoaded: false });
}

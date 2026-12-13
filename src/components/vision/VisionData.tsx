import { useEffect, useRef, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { Download, HardDrive, Loader2, ShieldCheck, Trash2, Upload } from 'lucide-react';
import { useData } from '@/store/data';
import { toast } from '@/store/ui';
import { cleanUnusedAssets, fmtBytes, listAssets, referencedAssets } from '@/lib/assets';
import { applyVisionImport, exportVision, readVisionFile, type VisionImportPlan } from '@/lib/visionBackup';
import { Button, Modal, Segmented } from '../ui';

export function VisionDataModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const demo = useData((s) => s.demo);
  const goals = useData((s) => s.goals);
  const boards = useData((s) => s.boards);
  const [stats, setStats] = useState<{ count: number; bytes: number; unused: number; quota: number | null; usage: number | null } | null>(null);
  const [plan, setPlan] = useState<VisionImportPlan | null>(null);
  const [mode, setMode] = useState<'merge' | 'replace'>('merge');
  const [busy, setBusy] = useState<'' | 'export' | 'import' | 'read' | 'clean'>('');
  const [err, setErr] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const refresh = async () => {
    const all = await listAssets();
    const refs = referencedAssets({ goals, boards });
    let quota: number | null = null, usage: number | null = null;
    try { const e = await navigator.storage?.estimate?.(); quota = e?.quota ?? null; usage = e?.usage ?? null; } catch { /* ignore */ }
    setStats({ count: all.length, bytes: all.reduce((s, a) => s + a.size, 0), unused: all.filter((a) => !refs.has(a.id)).length, quota, usage });
  };
  useEffect(() => { if (open) { setPlan(null); setErr(''); setMode('merge'); void refresh(); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = async (f: File | undefined) => {
    if (!f) return;
    setBusy('read'); setErr('');
    try { setPlan(await readVisionFile(f)); } catch (e) { setErr(e instanceof Error ? e.message : 'Could not read that file.'); setPlan(null); }
    finally { setBusy(''); if (fileRef.current) fileRef.current.value = ''; }
  };
  const c = plan?.counts;

  return (
    <Modal open={open} onClose={onClose} title="Vision data" size="lg" description="Back up, restore and manage your goals, boards, reflections and images.">
      <div className="space-y-5">
        <div className="flex gap-3 rounded-xl bg-sunken/60 p-3.5">
          <ShieldCheck size={18} className="text-primary shrink-0 mt-0.5" />
          <p className="text-[13px] text-muted leading-relaxed">
            Everything in STUDORA Vision is stored privately in <b className="text-ink font-medium">this browser on this device</b> — nothing is uploaded or synced.
            Clearing site data or switching devices loses it unless you export a copy. {demo && <b className="text-ink font-medium">You’re in the demo, so changes here aren’t saved.</b>}
          </p>
        </div>

        <section className="space-y-2">
          <h3 className="text-[13.5px] font-semibold">Export</h3>
          <p className="text-xs text-muted">One JSON file with every goal, milestone, board, reflection and task link. Uploaded images are included inside the file, so it can get large.</p>
          <Button icon={busy === 'export' ? Loader2 : Download} disabled={!!busy} onClick={async () => {
            setBusy('export');
            try { const f = await exportVision(); toast(`Exported ${f.goals.length} goals, ${f.boards.length} boards and ${f.assets.length} images`, { tone: 'success' }); }
            catch { toast('Export failed', { tone: 'error' }); } finally { setBusy(''); }
          }}>Export Vision data</Button>
        </section>

        <section className="space-y-2 border-t border-line pt-5">
          <h3 className="text-[13.5px] font-semibold">Import</h3>
          <p className="text-xs text-muted">Accepts a Vision export or a full STUDORA backup. You’ll see a preview before anything changes.</p>
          <input ref={fileRef} type="file" accept="application/json,.json" className="sr-only" id="vision-import" onChange={(e) => void pick(e.target.files?.[0])} />
          {!plan && <label htmlFor="vision-import" className="inline-flex items-center gap-2 h-9 px-3.5 rounded-md border border-line bg-surface text-[13.5px] font-medium cursor-pointer hover:bg-hover-surface shadow-btn">
            {busy === 'read' ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}Choose file…</label>}
          {err && <p className="text-[13px] text-danger" role="alert">{err}</p>}
          {plan && c && (
            <div className="rounded-xl border border-line p-4 space-y-3 animate-fade-in">
              <p className="text-[13px] font-medium">Preview{plan.exportedAt && <span className="text-muted font-normal"> · exported {format(parseISO(plan.exportedAt), 'd MMM yyyy, HH:mm')}</span>}</p>
              <ul className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                {[['Goals', c.goals, c.dupGoals], ['Boards', c.boards, c.dupBoards], ['Reflections', c.reviews, c.dupReviews], ['Images', c.images, 0]].map(([l, n, dup]) => (
                  <li key={l as string} className="rounded-lg bg-sunken/60 py-2.5">
                    <p className="text-[18px] font-semibold num">{n}</p><p className="text-xs text-muted">{l}{(dup as number) > 0 ? ` · ${dup} already here` : ''}</p>
                  </li>
                ))}
              </ul>
              <ul className="text-xs text-muted space-y-0.5">
                <li>{c.links} task link{c.links === 1 ? '' : 's'} match tasks on this device{c.unmatchedLinks ? `; ${c.unmatchedLinks} refer to tasks that aren’t here and will be skipped` : ''}.</li>
                {c.droppedRelations > 0 && <li>{c.droppedRelations} link{c.droppedRelations === 1 ? '' : 's'} to habits, projects or goals that don’t exist here will be dropped.</li>}
              </ul>
              <Segmented size="sm" value={mode} onChange={setMode} options={[{ value: 'merge', label: 'Add new only (keep mine)' }, { value: 'replace', label: 'Replace my Vision data' }]} className="max-w-full overflow-x-auto" />
              <p className="text-xs text-muted">{mode === 'merge' ? 'Anything already here is kept as-is; duplicates are skipped.' : 'Your current goals, boards and reflections are replaced. Tasks and habits stay, only their goal links change.'}</p>
              <div className="flex justify-end gap-2">
                <Button size="sm" onClick={() => setPlan(null)}>Cancel</Button>
                <Button size="sm" variant={mode === 'replace' ? 'danger' : 'primary'} loading={busy === 'import'} onClick={async () => {
                  setBusy('import');
                  try { await applyVisionImport(plan, mode); toast('Vision data imported', { tone: 'success' }); setPlan(null); void refresh(); }
                  catch { toast('Import failed — nothing was changed', { tone: 'error' }); } finally { setBusy(''); }
                }}>{mode === 'replace' ? 'Replace and import' : 'Import'}</Button>
              </div>
            </div>
          )}
        </section>

        <section className="space-y-2 border-t border-line pt-5">
          <h3 className="text-[13.5px] font-semibold flex items-center gap-2"><HardDrive size={14} />Image storage</h3>
          {!stats ? <p className="text-xs text-muted">Checking…</p> : (
            <>
              <p className="text-[13px] text-muted">
                <b className="text-ink font-medium num">{stats.count}</b> uploaded image{stats.count === 1 ? '' : 's'} using <b className="text-ink font-medium num">{fmtBytes(stats.bytes)}</b>
                {stats.unused > 0 && <> · {stats.unused} no longer used</>}
                {stats.usage !== null && stats.quota !== null && <> · STUDORA uses {fmtBytes(stats.usage)} of {fmtBytes(stats.quota)} available to this site</>}
              </p>
              <Button size="sm" icon={Trash2} disabled={!stats.unused || busy === 'clean'} onClick={async () => {
                setBusy('clean');
                const r = await cleanUnusedAssets(0);
                toast(r.removed ? `Removed ${r.removed} unused image${r.removed === 1 ? '' : 's'} (${fmtBytes(r.bytes)})` : 'No unused images', { tone: 'success' });
                setBusy(''); void refresh();
              }}>Remove unused images</Button>
            </>
          )}
        </section>
      </div>
    </Modal>
  );
}

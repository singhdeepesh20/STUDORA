import { useEffect, useState } from 'react';
import type { Data, ImageRef } from './types';
import { idb } from './db';
import { uid } from './utils';
import { useData } from '@/store/data';

/**
 * Vision image storage. Uploaded pictures are downscaled in the browser and stored as Blobs in
 * the `vision_assets` IndexedDB store — never as Base64 in localStorage. Demo mode keeps them in
 * memory only.
 */
export interface AssetRecord { id: string; blob: Blob; type: string; name: string; size: number; w: number; h: number; createdAt: string }
export interface AssetExport { id: string; type: string; name: string; w: number; h: number; createdAt: string; data: string }

const MAX_INPUT = 25 * 1024 * 1024;
const MAX_EDGE = 1800;
const memory = new Map<string, AssetRecord>();
const urls = new Map<string, string>();
const listeners = new Set<() => void>();
const isDemo = () => useData.getState().demo;

export const ACCEPT = 'image/png,image/jpeg,image/webp,image/gif,image/avif';

/** Decode, downscale (longest edge ≤ 1800px) and re-encode an uploaded image. GIFs are kept as-is to preserve animation. */
export async function prepareImage(file: File): Promise<{ blob: Blob; w: number; h: number }> {
  if (!/^image\/(png|jpe?g|webp|gif|avif)$/i.test(file.type)) throw new Error('Choose a PNG, JPEG, WebP, GIF or AVIF image.');
  if (file.size > MAX_INPUT) throw new Error('That image is over 25 MB. Try a smaller one.');
  let bmp: ImageBitmap;
  try { bmp = await createImageBitmap(file); } catch { throw new Error('This image couldn’t be read. It may be damaged.'); }
  const { width, height } = bmp;
  if (file.type === 'image/gif' && file.size < 6 * 1024 * 1024) { bmp.close(); return { blob: file, w: width, h: height }; }
  const scale = Math.min(1, MAX_EDGE / Math.max(width, height));
  const w = Math.round(width * scale), h = Math.round(height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  const enc = (type: string) => new Promise<Blob | null>((r) => canvas.toBlob(r, type, 0.86));
  const blob = (await enc('image/webp')) ?? (await enc('image/jpeg'));
  if (!blob) throw new Error('This browser couldn’t process the image.');
  // Keep the original if re-encoding made it bigger and no resize was needed.
  return { blob: scale === 1 && file.size < blob.size && file.type !== 'image/png' ? file : blob, w, h };
}

export async function saveAsset(blob: Blob, meta: { name: string; w: number; h: number }, id = uid()): Promise<string> {
  const rec: AssetRecord = { id, blob, type: blob.type || 'image/jpeg', name: meta.name.slice(0, 120), size: blob.size, w: meta.w, h: meta.h, createdAt: new Date().toISOString() };
  if (isDemo()) memory.set(id, rec);
  else await idb.assetPut(rec);
  notify();
  return id;
}

async function getAsset(id: string): Promise<AssetRecord | undefined> {
  if (memory.has(id)) return memory.get(id);
  if (isDemo()) return undefined;
  try { return await idb.assetGet<AssetRecord>(id); } catch { return undefined; }
}

export async function deleteAssets(ids: string[]) {
  if (!ids.length) return;
  for (const id of ids) { memory.delete(id); const u = urls.get(id); if (u) { URL.revokeObjectURL(u); urls.delete(id); } }
  if (!isDemo()) await idb.assetDelete(ids).catch(() => undefined);
  notify();
}

function notify() { for (const l of listeners) l(); }
export function onAssetsChange(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }

/** Object URL for a stored asset; `null` while loading, `false` if missing. */
export function useAssetUrl(id: string | null): string | null | false {
  const [url, setUrl] = useState<string | null | false>(() => (id ? urls.get(id) ?? null : false));
  useEffect(() => {
    if (!id) { setUrl(false); return; }
    let live = true;
    const load = () => {
      const cached = urls.get(id);
      if (cached) { setUrl(cached); return; }
      void getAsset(id).then((rec) => {
        if (!live) return;
        if (!rec) { setUrl(false); return; }
        const u = urls.get(id) ?? URL.createObjectURL(rec.blob);
        urls.set(id, u);
        setUrl(u);
      });
    };
    load();
    const off = onAssetsChange(load);
    return () => { live = false; off(); };
  }, [id]);
  return url;
}

/** Every asset id referenced by goals and boards. */
export function referencedAssets(d: Pick<Data, 'goals' | 'boards'>): Set<string> {
  const out = new Set<string>();
  const add = (r: ImageRef | null) => { if (r?.kind === 'asset') out.add(r.ref); };
  for (const g of d.goals) add(g.cover);
  for (const b of d.boards) { add(b.cover); for (const i of b.items) add(i.image); }
  return out;
}

export async function listAssets(): Promise<AssetRecord[]> {
  if (isDemo()) return [...memory.values()];
  try { return (await idb.assetAll<AssetRecord>()) ?? []; } catch { return []; }
}

/**
 * Remove stored images nothing refers to any more. Images uploaded in the last 10 minutes are
 * skipped so a picture that's mid-way through being added is never deleted.
 */
export async function cleanUnusedAssets(minAgeMs = 10 * 60_000): Promise<{ removed: number; bytes: number }> {
  const refs = referencedAssets(useData.getState());
  const all = await listAssets();
  const cutoff = Date.now() - minAgeMs;
  const stale = all.filter((a) => !refs.has(a.id) && Date.parse(a.createdAt) < cutoff);
  await deleteAssets(stale.map((a) => a.id));
  return { removed: stale.length, bytes: stale.reduce((s, a) => s + a.size, 0) };
}
/** Fire-and-forget cleanup after a delete; waits for the change to settle first. */
export const scheduleAssetCleanup = () => { setTimeout(() => { void cleanUnusedAssets(); }, 1500); };

/* Export / import: images travel inside the JSON as data URLs ----------- */

const blobToDataUrl = (b: Blob) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result as string); r.onerror = () => rej(r.error); r.readAsDataURL(b); });
function dataUrlToBlob(u: string): Blob {
  const m = /^data:(image\/(?:png|jpeg|webp|gif|avif));base64,([A-Za-z0-9+/=]+)$/.exec(u);
  if (!m) throw new Error('Invalid image data');
  const bin = atob(m[2]);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: m[1] });
}

export async function exportAssets(ids?: Set<string>): Promise<AssetExport[]> {
  const all = await listAssets();
  const out: AssetExport[] = [];
  for (const a of all) if (!ids || ids.has(a.id)) out.push({ id: a.id, type: a.type, name: a.name, w: a.w, h: a.h, createdAt: a.createdAt, data: await blobToDataUrl(a.blob) });
  return out;
}

/** Validate exported image entries; malformed ones are skipped, not fatal. */
export function parseAssetExports(raw: unknown): AssetExport[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((a): a is AssetExport => !!a && typeof a === 'object' && typeof a.id === 'string' && /^[\w-]{4,64}$/.test(a.id)
    && typeof a.data === 'string' && /^data:image\/(png|jpeg|webp|gif|avif);base64,/.test(a.data) && a.data.length < 40_000_000);
}

export async function importAssets(list: AssetExport[], opts: { skipExisting: boolean }): Promise<number> {
  const existing = new Set((await listAssets()).map((a) => a.id));
  let n = 0;
  for (const a of list) {
    if (opts.skipExisting && existing.has(a.id)) continue;
    try {
      const blob = dataUrlToBlob(a.data);
      await saveAsset(blob, { name: String(a.name ?? 'image'), w: Number(a.w) || 0, h: Number(a.h) || 0 }, a.id);
      n++;
    } catch { /* skip a corrupt image rather than failing the whole import */ }
  }
  return n;
}

export const fmtBytes = (b: number) => (b < 1024 ? `${b} B` : b < 1024 ** 2 ? `${(b / 1024).toFixed(0)} KB` : `${(b / 1024 ** 2).toFixed(1)} MB`);

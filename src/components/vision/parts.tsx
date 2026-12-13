import { useEffect, useRef, useState, type ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { ImageOff, ImagePlus, Link2, Loader2, Palette, Trash2, Upload } from 'lucide-react';
import type { Goal, GoalStatus, ImageRef } from '@/lib/types';
import { ACCEPT, prepareImage, saveAsset, useAssetUrl } from '@/lib/assets';
import { categoryMeta, statusLabel, tokenColor, type ProgressInfo } from '@/lib/vision';
import { cn, safeUrl } from '@/lib/utils';
import { Button, Field, Input, Modal, Segmented } from '../ui';
import { ART, ArtPiece } from './Art';

/* Image ---------------------------------------------------------------- */

export function VisionImage({ image, className, fallback = 'path', rounded = true }: { image: ImageRef | null; className?: string; fallback?: string; rounded?: boolean }) {
  const assetUrl = useAssetUrl(image?.kind === 'asset' ? image.ref : null);
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [image?.ref]);
  const pos = { objectPosition: `${image?.x ?? 50}% ${image?.y ?? 50}%` };
  // Callers often pass `absolute inset-0`; only default to `relative` otherwise (both would conflict).
  const wrap = cn(!/\b(absolute|fixed)\b/.test(className ?? '') && 'relative', 'overflow-hidden bg-sunken', rounded && 'rounded-[inherit]', className);
  if (!image || image.kind === 'art') {
    return <div className={wrap} role={image?.alt ? 'img' : undefined} aria-label={image?.alt || undefined}><ArtPiece id={image?.ref ?? fallback} /></div>;
  }
  const src = image.kind === 'asset' ? assetUrl : image.ref;
  if (broken || src === false) {
    return (
      <div className={cn(wrap, 'flex flex-col items-center justify-center gap-1.5 text-muted text-xs')} role="img" aria-label={image.alt || 'Image unavailable'}>
        <ImageOff size={18} /><span>{image.kind === 'url' ? 'Image link unavailable' : 'Image not found'}</span>
      </div>
    );
  }
  if (!src) return <div className={cn(wrap, 'skeleton')} />;
  return (
    <div className={wrap}>
      <img src={src} alt={image.alt} loading="lazy" decoding="async" referrerPolicy="no-referrer" draggable={false}
        onError={() => setBroken(true)} className="absolute inset-0 h-full w-full object-cover" style={pos} />
    </div>
  );
}

/* Image picker ---------------------------------------------------------- */

type Source = 'upload' | 'gallery' | 'link';
export function ImagePicker({ open, onClose, value, onChange, title = 'Choose an image', caption }: {
  open: boolean; onClose: () => void; value: ImageRef | null; onChange: (v: ImageRef | null, caption?: string) => void; title?: string;
  caption?: { value: string; label?: string };
}) {
  const [src, setSrc] = useState<Source>('gallery');
  const [draft, setDraft] = useState<ImageRef | null>(value);
  const [cap, setCap] = useState('');
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!open) return;
    setDraft(value); setCap(caption?.value ?? ''); setErr(''); setBusy(false);
    setSrc(value?.kind === 'asset' ? 'upload' : value?.kind === 'url' ? 'link' : 'gallery');
    setUrl(value?.kind === 'url' ? value.ref : '');
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    setBusy(true); setErr('');
    try {
      const { blob, w, h } = await prepareImage(f);
      const id = await saveAsset(blob, { name: f.name, w, h });
      setDraft({ kind: 'asset', ref: id, alt: draft?.alt || f.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').slice(0, 120), x: 50, y: 50 });
    } catch (e) { setErr(e instanceof Error ? e.message : 'Could not add that image.'); }
    finally { setBusy(false); if (fileRef.current) fileRef.current.value = ''; }
  };
  const useLink = () => {
    const u = safeUrl(url.trim());
    if (!u || !/^https:\/\//i.test(u)) { setErr('Use a full https:// link to an image.'); return; }
    setErr('');
    setDraft({ kind: 'url', ref: u, alt: draft?.alt ?? '', x: 50, y: 50 });
  };
  const setFocus = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draft || draft.kind === 'art') return;
    const r = e.currentTarget.getBoundingClientRect();
    setDraft({ ...draft, x: Math.round(((e.clientX - r.left) / r.width) * 100), y: Math.round(((e.clientY - r.top) / r.height) * 100) });
  };

  return (
    <Modal open={open} onClose={onClose} title={title} size="lg"
      footer={<>
        {value && <Button variant="ghost" icon={Trash2} className="mr-auto text-danger" onClick={() => { onChange(null, cap); onClose(); }}>Remove image</Button>}
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="primary" disabled={!draft || busy} onClick={() => { onChange(draft, cap.trim()); onClose(); }}>Use image</Button>
      </>}>
      <div className="space-y-4">
        <Segmented value={src} onChange={(v) => { setSrc(v); setErr(''); }} options={[
          { value: 'gallery', label: 'Gallery', icon: Palette }, { value: 'upload', label: 'Upload', icon: Upload }, { value: 'link', label: 'Link', icon: Link2 },
        ]} />
        {src === 'gallery' && (
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2" role="radiogroup" aria-label="Built-in illustrations">
            {ART.map((a) => (
              <button key={a.id} type="button" role="radio" aria-checked={draft?.kind === 'art' && draft.ref === a.id} aria-label={a.label}
                onClick={() => setDraft({ kind: 'art', ref: a.id, alt: a.label, x: 50, y: 50 })}
                className={cn('group relative aspect-[4/3] rounded-lg overflow-hidden border-2 transition-[border-color,transform] duration-btn',
                  draft?.kind === 'art' && draft.ref === a.id ? 'border-primary' : 'border-transparent hover:-translate-y-px')}>
                <ArtPiece id={a.id} />
                <span className="absolute inset-x-0 bottom-0 px-2 py-1 text-[11px] font-medium text-left bg-surface/85 text-ink">{a.label}</span>
              </button>
            ))}
          </div>
        )}
        {src === 'upload' && (
          <div>
            <input ref={fileRef} type="file" accept={ACCEPT} className="sr-only" id="vision-upload" onChange={(e) => void onFile(e.target.files?.[0])} />
            <label htmlFor="vision-upload"
              onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void onFile(e.dataTransfer.files?.[0]); }}
              className="flex flex-col items-center justify-center gap-2 h-32 rounded-xl border-2 border-dashed border-line hover:border-primary/50 hover:bg-hover-surface cursor-pointer text-center px-4 transition-colors">
              {busy ? <Loader2 size={20} className="animate-spin text-primary" /> : <ImagePlus size={20} className="text-primary" />}
              <span className="text-[13.5px] font-medium">{busy ? 'Preparing image…' : 'Choose a photo or drop it here'}</span>
              <span className="text-xs text-muted">Stays on this device. Large photos are resized to save space.</span>
            </label>
          </div>
        )}
        {src === 'link' && (
          <div className="flex gap-2">
            <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…/image.jpg" aria-label="Image link" inputMode="url"
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); useLink(); } }} />
            <Button onClick={useLink}>Preview</Button>
          </div>
        )}
        {err && <p className="text-[13px] text-danger" role="alert">{err}</p>}

        {draft && (
          <div className="grid sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-4 pt-1">
            <div>
              <p className="eyebrow mb-1.5">Preview</p>
              <div onPointerDown={setFocus} className={cn('relative aspect-[4/3] rounded-xl overflow-hidden border border-line', draft.kind !== 'art' && 'cursor-crosshair')}>
                <VisionImage image={draft} className="absolute inset-0" />
                {draft.kind !== 'art' && <span className="absolute h-4 w-4 -ml-2 -mt-2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgb(0_0_0/.4)] pointer-events-none" style={{ left: `${draft.x}%`, top: `${draft.y}%` }} />}
              </div>
              {draft.kind !== 'art' && <p className="text-xs text-muted mt-1.5">Tap the preview to choose what stays in frame when it’s cropped.</p>}
            </div>
            <div className="space-y-3">
              <Field label="Alt text" hint="Describes the image for screen readers.">{(id) => <Input id={id} value={draft.alt} maxLength={200} onChange={(e) => setDraft({ ...draft, alt: e.target.value })} placeholder="e.g. Mountain summit at sunrise" />}</Field>
              {caption && <Field label={caption.label ?? 'Caption'}>{(id) => <Input id={id} value={cap} maxLength={160} onChange={(e) => setCap(e.target.value)} placeholder="Optional" />}</Field>}
              {draft.kind === 'url' && <p className="text-xs text-muted">Linked images load from their website each time and may disappear if it changes. Upload a copy to keep it for good.</p>}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}

/* Progress, status, category -------------------------------------------- */

export function GoalProgress({ info, color = 'primary', compact }: { info: ProgressInfo; color?: string; compact?: boolean }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-xs mb-1.5">
        <span className="text-muted truncate" title={info.detail}>{compact ? info.label : info.detail}</span>
        <span className="num font-semibold text-ink">{info.empty ? '—' : `${info.value}%`}</span>
      </div>
      <div className="h-1.5 rounded-full bg-sunken overflow-hidden" role="progressbar" aria-valuenow={info.value} aria-valuemin={0} aria-valuemax={100} aria-label={`Progress, ${info.label.toLowerCase()}`}>
        <div className="h-full rounded-full transition-[width] duration-reveal ease-out" style={{ width: `${info.empty ? 0 : info.value}%`, background: tokenColor(color) }} />
      </div>
    </div>
  );
}

const STATUS_TONE: Record<GoalStatus, string> = {
  not_started: 'bg-sunken text-muted', in_progress: 'bg-soft text-primary', paused: 'bg-warn/10 text-warn',
  completed: 'bg-success/10 text-success', archived: 'bg-sunken text-faint',
};
export function StatusPill({ status, className }: { status: GoalStatus; className?: string }) {
  return <span className={cn('inline-flex items-center h-5 px-2 rounded-full text-[11px] font-medium whitespace-nowrap', STATUS_TONE[status], className)}>{statusLabel(status)}</span>;
}
export function CategoryChip({ category, className }: { category: string; className?: string }) {
  const m = categoryMeta(category);
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-[11.5px] font-medium text-muted', className)}>
      <span className="h-2 w-2 rounded-full shrink-0" style={{ background: tokenColor(m.color) }} />{m.label}
    </span>
  );
}
export const goalColor = (g: Goal) => categoryMeta(g.category).color;

/* Section navigation ------------------------------------------------------ */

const TABS = [
  { to: '/vision', label: 'Overview', end: true },
  { to: '/vision/boards', label: 'Vision Boards' },
  { to: '/vision/goals', label: 'My Goals' },
  { to: '/vision/milestones', label: 'Milestones' },
  { to: '/vision/reflections', label: 'Reflections' },
];
export function VisionTabs() {
  return (
    <nav aria-label="STUDORA Vision" className="-mx-4 px-4 lg:mx-0 lg:px-0 mb-6 overflow-x-auto scroll-thin">
      <div className="inline-flex gap-1 border-b border-line min-w-full">
        {TABS.map((t) => (
          <NavLink key={t.to} to={t.to} end={t.end}
            className={({ isActive }) => cn('relative h-10 px-3 inline-flex items-center text-[13.5px] whitespace-nowrap transition-colors duration-micro',
              isActive ? 'text-ink font-medium after:absolute after:inset-x-2 after:-bottom-px after:h-0.5 after:rounded-full after:bg-primary' : 'text-muted hover:text-ink')}>
            {t.label}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}

export function VisionHeader({ title, subtitle, actions, eyebrow = 'STUDORA Vision' }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode; eyebrow?: string }) {
  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-4">
        <div className="min-w-0">
          <p className="eyebrow text-primary tracking-[0.16em]">{eyebrow}</p>
          <h1 className="text-[22px] leading-8 font-semibold tracking-[-0.01em] mt-1">{title}</h1>
          {subtitle && <p className="text-[13.5px] text-muted mt-0.5">{subtitle}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      <VisionTabs />
    </>
  );
}

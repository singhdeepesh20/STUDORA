import { useEffect, useMemo, useState } from 'react';
import { Check, ChevronDown, Monitor, Moon, Search, Star, Sun, RotateCcw, Sparkles, Timer } from 'lucide-react';
import { THEMES, themeById, type ThemeMeta } from '@/lib/themes';
import { usePrefs, useResolvedDark, chooseTheme, APPEARANCE_DEFAULTS, type Prefs } from '@/store/prefs';
import { toast } from '@/store/ui';
import { cn } from '@/lib/utils';
import { Button, Empty, Segmented } from './ui';
import { AtmosphereMini } from './Atmosphere';

type Filter = 'all' | 'aesthetic' | 'classic' | 'dark' | 'favorites';

/**
 * A miniature of the real interface rendered inside the theme's own token scope (data-theme),
 * so the preview is exactly what the theme looks like — plus its atmosphere motif.
 */
export function ThemePreview({ theme, className, atmosphere = true }: { theme: ThemeMeta; className?: string; atmosphere?: boolean }) {
  return (
    <div data-theme={theme.id} className={cn(theme.mode === 'dark' && 'dark', 'relative flex overflow-hidden bg-bg text-ink select-none', className)} aria-hidden="true">
      <div className="w-[26%] bg-sidebar border-r border-line px-2 py-2.5 space-y-2 relative z-[1]">
        <div className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-[3px] bg-primary" /><span className="h-1.5 w-8 rounded-full bg-ink/70" /></div>
        <div className="space-y-1 pt-1">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className={cn('flex items-center gap-1.5 h-[11px] px-1 rounded-[3px]', i === 1 && 'bg-nav')}>
              <span className={cn('h-1.5 w-1.5 rounded-[2px]', i === 1 ? 'bg-primary' : 'bg-faint/70')} />
              <span className={cn('h-1 rounded-full', i === 1 ? 'w-8 bg-ink/80' : 'w-6 bg-muted/45')} />
            </div>
          ))}
        </div>
      </div>
      <div className="flex-1 min-w-0 p-2.5 space-y-2 relative">
        {atmosphere && <AtmosphereMini kind={theme.atmosphere} />}
        <div className="flex items-center justify-between relative z-[1]">
          <div className="space-y-1"><p className="text-[9px] leading-none font-semibold" style={{ fontFamily: 'var(--font-display)' }}>Good morning</p><span className="block h-1 w-10 rounded-full bg-muted/50" /></div>
          <span className="h-3.5 w-9 rounded-[4px] bg-primary" />
        </div>
        <div className="flex gap-1.5 relative z-[1]">
          <div className="flex-1 bg-surface border border-line rounded-[5px] p-1.5 space-y-1.5 shadow-card">
            {[true, false, false].map((done, i) => (
              <div key={i} className="flex items-center gap-1.5">
                <span className={cn('h-2 w-2 rounded-full border shrink-0 flex items-center justify-center', done ? 'bg-accent border-accent' : 'border-muted/60')}>
                  {done && <Check size={6} strokeWidth={4} className="text-white" />}
                </span>
                <span className={cn('h-1 rounded-full', done ? 'w-10 bg-faint/70' : i === 1 ? 'w-14 bg-ink/75' : 'w-11 bg-ink/60')} />
              </div>
            ))}
            <div className="h-1 rounded-full bg-sunken overflow-hidden"><div className="h-full w-[62%] bg-accent rounded-full" /></div>
          </div>
          <div className="w-[40%] bg-surface border border-line rounded-[5px] p-1.5 shadow-card">
            <div className="grid grid-cols-7 gap-[2px]">
              {Array.from({ length: 21 }, (_, i) => (
                <span key={i} className={cn('aspect-square rounded-[2px]', i === 10 ? 'bg-primary' : 'bg-sunken')}
                  style={i % 5 === 2 || i === 14 ? { background: `rgb(var(--heat-${(i % 4) + 1}))` } : undefined} />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** The theme's colour identity: its own palette, read from its token scope. */
function Swatches({ theme, size = 14 }: { theme: ThemeMeta; size?: number }) {
  return (
    <span data-theme={theme.id} className="inline-flex -space-x-1" aria-hidden="true">
      {['bg', 'brand-3', 'brand-2', 'brand-1', 'primary'].map((k) => (
        <span key={k} className="rounded-full ring-2 ring-surface" style={{ width: size, height: size, background: `rgb(var(--${k}))` }} />
      ))}
    </span>
  );
}

function ThemeCard({ theme, active, assigned, fav, previewing, onPreview, onApply, onFav }: {
  theme: ThemeMeta; active: boolean; assigned: boolean; fav: boolean; previewing: boolean; onPreview: () => void; onApply: () => void; onFav: () => void;
}) {
  return (
    <div data-previewing={previewing} className={cn('studio-card group relative rounded-xl border bg-surface p-1.5 transition-[border-color,box-shadow,transform] duration-btn ease-out',
      previewing ? 'border-primary/60 ring-2 ring-primary/25' : active ? 'border-primary/35' : 'border-line hover:border-muted/40 hover:-translate-y-px hover:shadow-[0_10px_24px_-14px_rgb(var(--shadow)/.35)]')}>
      <button type="button" onClick={onPreview} onDoubleClick={onApply} role="radio" aria-checked={previewing}
        aria-label={`Preview ${theme.name}${theme.tagline ? ` — ${theme.tagline}` : ''}. ${theme.description}`} className="block w-full text-left rounded-lg focus-visible:outline-offset-4">
        <ThemePreview theme={theme} className="h-[118px] rounded-lg border border-line/60" />
        <div className="flex items-start gap-2 px-1.5 pt-2.5 pb-1">
          <div className="min-w-0 flex-1">
            <p className="text-[13.5px] font-medium flex items-center gap-1.5 flex-wrap">
              {theme.name}
              {active && <span className="inline-flex items-center gap-1 h-[18px] px-1.5 rounded bg-soft text-primary text-[10px] font-semibold"><Check size={10} strokeWidth={3} className="animate-check" />In use</span>}
              {!active && assigned && <span className="h-[18px] px-1.5 rounded bg-sunken text-muted text-[10px] font-medium inline-flex items-center">Your {theme.mode} theme</span>}
            </p>
            <p className="text-xs text-muted mt-0.5 leading-snug line-clamp-2">{theme.tagline ? <span className="text-ink/80">{theme.tagline}. </span> : null}{theme.description}</p>
          </div>
          <div className="flex flex-col items-end gap-1.5 shrink-0 mt-0.5">
            <Swatches theme={theme} size={11} />
            <span className="text-[10px] uppercase tracking-[0.08em] text-faint inline-flex items-center gap-1">{theme.mode === 'dark' ? <Moon size={10} /> : <Sun size={10} />}{theme.mode}</span>
          </div>
        </div>
      </button>
      <button type="button" onClick={onFav} aria-pressed={fav} aria-label={fav ? `Remove ${theme.name} from favorites` : `Add ${theme.name} to favorites`}
        data-tip={fav ? 'Favorited' : 'Favorite'}
        className={cn('absolute top-3 right-3 z-[2] h-7 w-7 rounded-md flex items-center justify-center bg-surface/90 border border-line transition-[opacity,color] duration-micro',
          fav ? 'text-warn opacity-100' : 'text-muted opacity-0 group-hover:opacity-100 focus-visible:opacity-100 max-sm:opacity-100')}>
        <Star size={14} fill={fav ? 'currentColor' : 'none'} />
      </button>
    </div>
  );
}

function OptionRow<T extends string>({ label, hint, value, onChange, options }: { label: string; hint?: string; value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }) {
  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 py-3">
      <div className="min-w-0"><p className="text-[13.5px]">{label}</p>{hint && <p className="text-xs text-muted">{hint}</p>}</div>
      <Segmented size="sm" value={value} onChange={onChange} options={options} className="max-w-full overflow-x-auto" />
    </div>
  );
}

function Section({ title, eyebrow, children, count }: { title: string; eyebrow?: string; children: React.ReactNode; count: number }) {
  return (
    <section className="space-y-3">
      <div className="flex items-end justify-between gap-3">
        <div>{eyebrow && <p className="eyebrow text-primary tracking-[0.16em]">{eyebrow}</p>}<h3 className="text-[15px] font-semibold mt-0.5">{title}</h3></div>
        <span className="text-xs text-muted num">{count} theme{count === 1 ? '' : 's'}</span>
      </div>
      {children}
    </section>
  );
}

export function ThemeStudio() {
  const prefs = usePrefs();
  const dark = useResolvedDark((s) => s.dark);
  const activeId = dark ? prefs.darkTheme : prefs.lightTheme;
  const [previewId, setPreviewId] = useState(activeId);
  const [filter, setFilter] = useState<Filter>('all');
  const [q, setQ] = useState('');
  const [more, setMore] = useState(false);
  useEffect(() => { setPreviewId(activeId); }, [activeId]);
  const preview = themeById(previewId) ?? themeById(activeId)!;

  const apply = (id: string) => {
    const t = themeById(id)!;
    const switched = chooseTheme(id);
    toast(switched ? `${t.name} applied — switched to ${t.mode} appearance` : `${t.name} applied`, { tone: 'success' });
  };
  const toggleFav = (id: string) => prefs.set({ favThemes: prefs.favThemes.includes(id) ? prefs.favThemes.filter((x) => x !== id) : [...prefs.favThemes, id] });

  const match = (t: ThemeMeta) => {
    const ql = q.trim().toLowerCase();
    return !ql || [t.name, t.tagline ?? '', t.description, t.mode, t.collection].some((x) => x.toLowerCase().includes(ql));
  };
  const groups = useMemo(() => {
    const aesthetic = THEMES.filter((t) => t.collection === 'aesthetic' && match(t));
    const classic = THEMES.filter((t) => t.collection === 'classic' && t.mode === 'light' && match(t));
    const darkT = THEMES.filter((t) => t.mode === 'dark' && match(t));
    const favs = THEMES.filter((t) => prefs.favThemes.includes(t.id) && match(t));
    return { aesthetic, classic, dark: darkT, favorites: favs };
  }, [q, prefs.favThemes]); // eslint-disable-line react-hooks/exhaustive-deps

  const card = (t: ThemeMeta) => (
    <ThemeCard key={t.id} theme={t} active={t.id === activeId} previewing={t.id === previewId}
      assigned={t.id === (t.mode === 'light' ? prefs.lightTheme : prefs.darkTheme)} fav={prefs.favThemes.includes(t.id)}
      onPreview={() => setPreviewId(t.id)} onApply={() => apply(t.id)} onFav={() => toggleFav(t.id)} />
  );
  const grid = (list: ThemeMeta[]) => <div role="radiogroup" aria-label="Themes" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">{list.map(card)}</div>;
  const recents = prefs.recentThemes.map(themeById).filter(Boolean) as ThemeMeta[];
  const isDefault = (Object.keys(APPEARANCE_DEFAULTS) as (keyof Prefs)[]).every((k) => prefs[k] === APPEARANCE_DEFAULTS[k]);
  const lightName = themeById(prefs.lightTheme)?.name;
  const darkName = themeById(prefs.darkTheme)?.name;
  const isApplied = preview.id === activeId;

  return (
    <div className="space-y-8">
      {/* Studio preview */}
      <section className="rounded-2xl border border-line overflow-hidden grid lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]" aria-label="Theme preview">
        <div className="relative bg-sunken/40 p-4 sm:p-6 flex items-center">
          <div key={preview.id} className="w-full animate-fade-in studio-card" data-previewing="true">
            <ThemePreview theme={preview} className="h-[210px] sm:h-[250px] rounded-xl border border-line shadow-pop [&_p]:text-[11px]" />
          </div>
        </div>
        <div className="p-5 sm:p-6 flex flex-col">
          <p className="eyebrow">{preview.collection === 'aesthetic' ? 'Aesthetic Studio' : preview.mode === 'dark' ? 'Dark theme' : 'Classic'}{!isApplied && ' · Previewing'}</p>
          <h3 className="text-[24px] leading-tight font-semibold tracking-[-0.02em] mt-1.5" data-theme={preview.id} style={{ fontFamily: 'var(--font-display)', color: 'rgb(var(--primary))' }}>{preview.name}</h3>
          {preview.tagline && <p className="text-[13.5px] font-medium mt-1">{preview.tagline}</p>}
          <p className="text-[13.5px] text-muted mt-2 leading-relaxed">{preview.description}</p>
          <div className="flex items-center gap-3 mt-4"><Swatches theme={preview} size={20} /><span className="text-xs text-muted">{preview.atmosphere !== 'none' ? 'Includes an animated atmosphere' : 'Clean — no decoration'}</span></div>
          <div className="flex flex-wrap gap-2 mt-auto pt-6">
            <Button variant="primary" icon={isApplied ? Check : Sparkles} disabled={isApplied} onClick={() => apply(preview.id)}>{isApplied ? 'Applied' : 'Apply theme'}</Button>
            <Button icon={Timer} onClick={() => { prefs.set({ focusTheme: prefs.focusTheme === preview.id ? '' : preview.id }); toast(prefs.focusTheme === preview.id ? 'Focus Room follows the app theme again' : `Focus Room will use ${preview.name}`, { tone: 'success' }); }}>
              {prefs.focusTheme === preview.id ? 'Remove from Focus Room' : 'Use in Focus Room'}
            </Button>
            <Button variant="ghost" icon={Star} onClick={() => toggleFav(preview.id)} aria-pressed={prefs.favThemes.includes(preview.id)}>{prefs.favThemes.includes(preview.id) ? 'Favorited' : 'Favorite'}</Button>
          </div>
        </div>
      </section>

      {/* Mode */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <p className="text-[13.5px] font-medium">Mode</p>
          <p className="text-xs text-muted mt-0.5">
            {prefs.theme === 'system' ? <>Follows your device: <b className="font-medium text-ink">{lightName}</b> in light, <b className="font-medium text-ink">{darkName}</b> in dark.</>
              : prefs.theme === 'light' ? <>Always light — using <b className="font-medium text-ink">{lightName}</b>.</> : <>Always dark — using <b className="font-medium text-ink">{darkName}</b>.</>}
          </p>
        </div>
        <Segmented value={prefs.theme} onChange={(theme) => prefs.set({ theme })}
          options={[{ value: 'light', label: 'Light', icon: Sun }, { value: 'dark', label: 'Dark', icon: Moon }, { value: 'system', label: 'System', icon: Monitor }]} />
      </div>

      {/* Browse */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
          <Segmented size="sm" value={filter} onChange={setFilter} className="max-w-full overflow-x-auto"
            options={[{ value: 'all', label: 'All' }, { value: 'aesthetic', label: 'Aesthetic' }, { value: 'classic', label: 'Classic' }, { value: 'dark', label: 'Dark' }, { value: 'favorites', label: `Favorites${prefs.favThemes.length ? ` ${prefs.favThemes.length}` : ''}` }]} />
          <div className="relative sm:ml-auto sm:w-56">
            <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
            <input className="input h-8 pl-8 text-[13px]" placeholder="Search themes or moods" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search themes" />
          </div>
        </div>
        {recents.length > 1 && filter === 'all' && !q && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="eyebrow mr-1">Recently used</span>
            {recents.map((t) => (
              <button key={t.id} type="button" onClick={() => setPreviewId(t.id)}
                className={cn('inline-flex items-center gap-2 h-7 pl-1.5 pr-2.5 rounded-md border text-xs transition-colors duration-micro', t.id === activeId ? 'border-primary/50 bg-soft text-primary' : 'border-line hover:bg-hover-surface')}>
                <Swatches theme={t} size={10} />{t.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {(() => {
        const all = filter === 'all';
        const sections: [Filter, string, string | undefined, ThemeMeta[]][] = [
          ['aesthetic', 'Aesthetic Collection', 'STUDORA Aesthetic Studio', groups.aesthetic],
          ['classic', 'Classic Themes', undefined, groups.classic],
          ['dark', 'Dark Themes', undefined, groups.dark],
          ['favorites', 'Favorites', undefined, groups.favorites],
        ];
        const visible = sections.filter(([k]) => (all ? k !== 'favorites' : k === filter));
        if (visible.every(([, , , l]) => l.length === 0)) return (
          <div className="rounded-xl border border-dashed border-line">
            <Empty compact icon={filter === 'favorites' ? Star : Search} title={filter === 'favorites' && !q ? 'No favorites yet' : 'No themes match'} body={filter === 'favorites' && !q ? 'Tap the star on any theme to keep it here.' : 'Try a mood like “dreamy”, “luxury” or “dark”.'} />
          </div>
        );
        return <div className="space-y-8">{visible.filter(([, , , l]) => l.length).map(([k, title, eyebrow, l]) => <Section key={k} title={title} eyebrow={eyebrow} count={l.length}>{grid(l)}</Section>)}</div>;
      })()}
      <p className="text-xs text-muted -mt-4">Click a theme to preview it here, then Apply. Double-click applies straight away. Light themes set your light look and dark themes your dark look; System switches between them with your device.</p>

      {/* Personalize */}
      <div className="rounded-xl border border-line">
        <button type="button" onClick={() => setMore((v) => !v)} aria-expanded={more} className="w-full flex items-center justify-between gap-3 px-4 h-12 text-left">
          <span><span className="text-[13.5px] font-medium">Personalize</span><span className="text-xs text-muted ml-2 hidden sm:inline">Atmosphere, motion, texture, accent, density and more</span></span>
          <ChevronDown size={16} className={cn('text-muted transition-transform duration-btn', more && 'rotate-180')} />
        </button>
        {more && (
          <div className="px-4 pb-3 border-t border-line divide-y divide-line animate-fade-in">
            <OptionRow label="Aesthetic intensity" hint="How much decorative atmosphere aesthetic themes show. Never changes text or contrast." value={prefs.intensity} onChange={(intensity) => prefs.set({ intensity })}
              options={[{ value: 'minimal', label: 'Minimal' }, { value: 'balanced', label: 'Balanced' }, { value: 'expressive', label: 'Expressive' }]} />
            <OptionRow label="Motion" hint="Reduced keeps quick feedback only. Your device’s reduced-motion setting always applies." value={prefs.motion} onChange={(motion) => prefs.set({ motion })}
              options={[{ value: 'full', label: 'Full' }, { value: 'reduced', label: 'Reduced' }, { value: 'off', label: 'Off' }]} />
            <OptionRow label="Background texture" value={prefs.background} onChange={(background) => prefs.set({ background })}
              options={[{ value: 'none', label: 'None' }, { value: 'paper', label: 'Paper' }, { value: 'grain', label: 'Grain' }, { value: 'theme', label: 'Theme' }]} />
            <OptionRow label="Accent intensity" hint="Tints highlights and selections; text stays at AA contrast." value={prefs.accentLevel} onChange={(accentLevel) => prefs.set({ accentLevel })}
              options={[{ value: 'soft', label: 'Soft' }, { value: 'balanced', label: 'Balanced' }, { value: 'bold', label: 'Bold' }]} />
            <OptionRow label="Interface density" value={prefs.density} onChange={(density) => prefs.set({ density })}
              options={[{ value: 'comfortable', label: 'Comfortable' }, { value: 'compact', label: 'Compact' }]} />
            <OptionRow label="Corner style" value={prefs.radius} onChange={(radius) => prefs.set({ radius })}
              options={[{ value: 'soft', label: 'Soft' }, { value: 'balanced', label: 'Balanced' }, { value: 'sharp', label: 'Sharp' }]} />
            <OptionRow label="Visual effects" value={prefs.effects} onChange={(effects) => prefs.set({ effects })}
              options={[{ value: 'subtle', label: 'Subtle shadows' }, { value: 'reduced', label: 'Reduced' }]} />
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 py-3">
              <div><p className="text-[13.5px]">Focus Room theme</p><p className="text-xs text-muted">A separate look just for deep work.</p></div>
              <select className="input h-8 w-auto text-[13px]" value={prefs.focusTheme} onChange={(e) => prefs.set({ focusTheme: e.target.value })} aria-label="Focus Room theme">
                <option value="">Same as app</option>
                {THEMES.map((t) => <option key={t.id} value={t.id}>{t.name}{t.mode === 'dark' ? ' (dark)' : ''}</option>)}
              </select>
            </div>
            <div className="flex items-center justify-between gap-3 pt-3">
              <p className="text-xs text-muted">Favorites are kept when you reset.</p>
              <Button size="sm" icon={RotateCcw} disabled={isDefault} onClick={() => { prefs.set({ ...APPEARANCE_DEFAULTS }); toast('Appearance reset to default', { tone: 'success' }); }}>Reset to default</Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/** Back-compat export. */
export const ThemeGallery = ThemeStudio;

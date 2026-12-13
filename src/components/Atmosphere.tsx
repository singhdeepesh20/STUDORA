import { memo, type CSSProperties } from 'react';
import type { Atmosphere as Kind } from '@/lib/themes';

/**
 * Decorative atmosphere for the Aesthetic Studio themes.
 * - Purely decorative (aria-hidden, pointer-events: none) and drawn in the page margins.
 * - Only transform/opacity animations; paused when the tab is hidden; off for Reduced/Off motion.
 * - Deterministic positions (no randomness) so it renders identically every time.
 * Classes: `.xp` = only at Expressive intensity, `.dsk` = desktop only.
 */

const c1 = 'rgb(var(--brand-1))';
const c2 = 'rgb(var(--brand-2))';
const c3 = 'rgb(var(--brand-3))';
const ink = 'rgb(var(--primary))';
const d = (s: number): CSSProperties => ({ animationDelay: `${s}s` });

/** 4-point sparkle centred at (0,0). */
const Sparkle = ({ x, y, s = 1, delay = 0, cls = '', fill = c1 }: { x: number; y: number; s?: number; delay?: number; cls?: string; fill?: string }) => (
  <path className={`tw ${cls}`} style={d(delay)} transform={`translate(${x} ${y}) scale(${s})`} fill={fill}
    d="M0 -7 C1 -2 2 -1 7 0 C2 1 1 2 0 7 C-1 2 -2 1 -7 0 C-2 -1 -1 -2 0 -7Z" />
);
const Cloud = ({ w = 160, fill = c2, op = 0.55 }: { w?: number; fill?: string; op?: number }) => (
  <svg width={w} height={w * 0.45} viewBox="0 0 160 72" aria-hidden="true">
    <path fill={fill} opacity={op} d="M30 64h104a22 22 0 0 0 2-44 30 30 0 0 0-56-8 24 24 0 0 0-38 14A22 22 0 0 0 30 64Z" />
  </svg>
);
const Leaf = ({ x, y, r, s = 1 }: { x: number; y: number; r: number; s?: number }) => (
  <ellipse cx={x} cy={y} rx={9 * s} ry={4 * s} transform={`rotate(${r} ${x} ${y})`} fill={c1} opacity=".55" />
);

function Coquette({ mini }: { mini?: boolean }) {
  if (mini) return (
    <svg className="atmo-mini" style={{ right: 6, top: 4 }} width="70" height="44" viewBox="0 0 70 44" aria-hidden="true">
      <Bow x={48} y={14} s={0.55} />
      <Sparkle x={14} y={12} s={0.6} delay={0.4} /><Sparkle x={26} y={30} s={0.45} delay={1.6} fill={c2} />
    </svg>
  );
  return (
    <>
      <svg className="dsk" style={{ right: '4vw', top: 64 }} width="230" height="150" viewBox="0 0 230 150">
        {/* pearl strand */}
        {Array.from({ length: 11 }, (_, i) => { const t = i / 10; const x = 10 + t * 200; const y = 22 + Math.sin(t * Math.PI) * 46; return <circle key={i} cx={x} cy={y} r={4.2 - Math.abs(t - 0.5) * 2.4} fill={c3} stroke={c2} strokeWidth=".8" />; })}
        <Bow x={110} y={70} s={1} />
        <Sparkle x={36} y={98} delay={0} /><Sparkle x={196} y={104} s={0.7} delay={1.8} fill={c2} /><Sparkle x={160} y={20} s={0.55} delay={3.1} />
      </svg>
      <svg style={{ left: 'max(24px, 20vw)', bottom: '9vh' }} width="140" height="90" viewBox="0 0 140 90">
        <Sparkle x={20} y={40} s={0.8} delay={0.9} /><Sparkle x={90} y={20} s={0.5} delay={2.4} fill={c2} />
        <g className="xp"><Sparkle x={120} y={70} s={0.65} delay={3.6} /><Sparkle x={56} y={76} s={0.45} delay={1.2} fill={c2} /></g>
      </svg>
    </>
  );
}
const Bow = ({ x, y, s }: { x: number; y: number; s: number }) => (
  <g className="bob" style={{ ['--r' as string]: '-4deg' }} transform={`translate(${x} ${y}) scale(${s})`} fill="none" stroke={c1} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M0 0 C-14 -16 -30 -10 -26 2 C-22 14 -8 8 0 0Z" fill={c3} />
    <path d="M0 0 C14 -16 30 -10 26 2 C22 14 8 8 0 0Z" fill={c3} />
    <path d="M-1 2 C-6 14 -10 24 -14 32" /><path d="M1 2 C6 14 10 24 14 32" />
    <circle cx="0" cy="0" r="3.6" fill={c1} stroke="none" />
  </g>
);

function CloudNine({ mini }: { mini?: boolean }) {
  if (mini) return (
    <div className="atmo-mini absolute inset-x-0 top-1 h-10 overflow-hidden" aria-hidden="true">
      <div className="drift absolute" style={{ left: 30, top: 2, animationDuration: '14s' }}><Cloud w={56} /></div>
      <div className="drift absolute" style={{ left: 120, top: 14, animationDuration: '18s' }}><Cloud w={40} fill={c1} op={0.35} /></div>
    </div>
  );
  return (
    <>
      <div className="float absolute rounded-full" style={{ width: '38vw', height: '38vw', right: '-12vw', top: '-14vw', background: `radial-gradient(closest-side, ${c3}, transparent)` }} />
      <div className="float absolute rounded-full dsk" style={{ width: '30vw', height: '30vw', left: '12vw', bottom: '-14vw', background: `radial-gradient(closest-side, rgb(var(--brand-2) / .35), transparent)`, animationDelay: '-12s' }} />
      <div className="drift absolute" style={{ right: '14vw', top: 74 }}><Cloud w={170} /></div>
      <div className="drift absolute dsk" style={{ right: '34vw', top: 110, animationDuration: '95s', animationDelay: '-30s' }}><Cloud w={110} fill={c1} op={0.28} /></div>
      <div className="drift absolute xp" style={{ left: '30vw', bottom: '12vh', animationDuration: '120s' }}><Cloud w={140} op={0.4} /></div>
    </>
  );
}

function SugarPop({ mini }: { mini?: boolean }) {
  const stickers = (
    <>
      <g className="bob" style={{ ['--r' as string]: '12deg', ...d(0) }} transform="translate(30 30)"><path d="M0 -14 L4 -4 L14 -4 L6 3 L9 13 L0 7 L-9 13 L-6 3 L-14 -4 L-4 -4Z" fill={c2} stroke="white" strokeWidth="3" strokeLinejoin="round" paintOrder="stroke" /></g>
      <g className="bob" style={{ ['--r' as string]: '-18deg', ...d(1.4) }} transform="translate(92 22)"><rect x="-16" y="-7" width="32" height="14" rx="7" fill={c1} stroke="white" strokeWidth="3" paintOrder="stroke" /></g>
      <g className="bob" style={{ ...d(2.6) }} transform="translate(64 70)">{[0, 72, 144, 216, 288].map((a) => <circle key={a} cx={Math.cos((a * Math.PI) / 180) * 7} cy={Math.sin((a * Math.PI) / 180) * 7} r="5.5" fill={c3} stroke={c1} strokeWidth="1.2" />)}<circle r="4" fill={c2} /></g>
    </>
  );
  if (mini) return <svg className="atmo-mini" style={{ right: 2, top: 0 }} width="120" height="90" viewBox="0 0 120 90" aria-hidden="true"><g transform="scale(.55) translate(70 10)">{stickers}</g></svg>;
  return (
    <>
      <svg className="dsk" style={{ right: '5vw', top: 70 }} width="130" height="100" viewBox="0 0 130 100">{stickers}</svg>
      <svg style={{ left: 'max(24px, 22vw)', bottom: '8vh' }} width="120" height="70" viewBox="0 0 120 70">
        <g className="bob" style={{ ['--r' as string]: '-8deg', ...d(0.8) }} transform="translate(24 34)"><circle r="11" fill="none" stroke={c2} strokeWidth="4" /></g>
        <path className="bob xp" style={d(2)} d="M50 44 q8 -14 16 0 t16 0 t16 0" fill="none" stroke={c1} strokeWidth="4" strokeLinecap="round" />
      </svg>
    </>
  );
}

const Sprig = ({ flip, scale = 1 }: { flip?: boolean; scale?: number }) => (
  <g transform={`scale(${flip ? -scale : scale} ${scale})`}>
    <g className="sway">
      <path d="M0 140 C4 100 -6 60 10 0" fill="none" stroke={c1} strokeWidth="2" opacity=".6" />
      <Leaf x={-8} y={112} r={-30} s={1.3} /><Leaf x={12} y={94} r={30} s={1.2} /><Leaf x={-6} y={70} r={-38} s={1.1} />
      <Leaf x={14} y={50} r={34} s={1} /><Leaf x={0} y={28} r={-28} s={0.9} /><Leaf x={14} y={10} r={20} s={0.7} />
    </g>
  </g>
);
function Bloom({ mini }: { mini?: boolean }) {
  if (mini) return <svg className="atmo-mini" style={{ right: 8, bottom: -6 }} width="40" height="70" viewBox="-20 0 40 140" aria-hidden="true"><Sprig /></svg>;
  return (
    <>
      <svg style={{ right: '4vw', bottom: 0 }} width="120" height="230" viewBox="-40 -10 80 150"><Sprig scale={1.4} /></svg>
      <svg className="dsk" style={{ right: '11vw', bottom: 0 }} width="70" height="140" viewBox="-40 0 80 140"><g style={d(-3)}><Sprig flip scale={0.9} /></g></svg>
      <svg className="dsk" style={{ right: '3vw', top: 64 }} width="90" height="120" viewBox="-40 0 80 140"><g transform="rotate(180 0 70)"><Sprig scale={0.8} /></g></svg>
      <svg className="xp" style={{ left: 'max(24px, 20vw)', bottom: 0 }} width="80" height="160" viewBox="-40 0 80 140"><Sprig flip /></svg>
    </>
  );
}

function Champagne({ mini }: { mini?: boolean }) {
  const hairline = (w: string, extra: CSSProperties) => (
    <div className="absolute overflow-hidden" style={{ height: 1, width: w, background: `linear-gradient(90deg, transparent, rgb(var(--brand-1) / .55), transparent)`, ...extra }}>
      <div className="sheen absolute inset-y-0 w-1/3" style={{ background: 'linear-gradient(90deg, transparent, rgb(255 250 235 / .95), transparent)' }} />
    </div>
  );
  if (mini) return <div className="atmo-mini absolute inset-0" aria-hidden="true">{hairline('70%', { left: '15%', top: 6 })}<svg style={{ right: 10, top: 2 }} width="10" height="10" viewBox="-5 -5 10 10"><path d="M0 -4 L4 0 L0 4 L-4 0Z" fill={c1} /></svg></div>;
  return (
    <>
      {hairline('46vw', { right: '3vw', top: 66 })}
      <svg className="dsk" style={{ right: '3vw', top: 76 }} width="120" height="120" viewBox="0 0 120 120" fill="none" stroke="rgb(var(--brand-1) / .55)" strokeWidth="1">
        <path d="M118 2 H60 M118 2 V60" /><path d="M110 10 H76 M110 10 V44" opacity=".6" />
        <path className="tw" style={d(1)} d="M96 24 L100 28 L96 32 L92 28Z" fill={c1} stroke="none" />
      </svg>
      {hairline('30vw', { left: 'max(24px, 20vw)', bottom: '7vh' })}
      <svg className="xp" style={{ left: 'max(24px, 20vw)', bottom: 'calc(7vh + 10px)' }} width="16" height="16" viewBox="-8 -8 16 16"><path className="tw" style={d(2.4)} d="M0 -6 L6 0 L0 6 L-6 0Z" fill={c2} /></svg>
    </>
  );
}

function Starlight({ mini }: { mini?: boolean }) {
  const stars: [number, number, number, number][] = [[20, 40, 0.5, 0], [70, 18, 0.35, 1.2], [130, 54, 0.45, 2.1], [170, 22, 0.3, 3.3], [205, 70, 0.4, 0.6], [100, 92, 0.3, 2.8], [44, 104, 0.38, 1.7], [230, 30, 0.28, 4.1]];
  if (mini) return (
    <svg className="atmo-mini" style={{ right: 6, top: 4 }} width="80" height="44" viewBox="0 0 80 44" aria-hidden="true">
      <Moon x={62} y={18} s={0.5} /><Sparkle x={18} y={12} s={0.4} delay={0.3} /><Sparkle x={38} y={30} s={0.3} delay={1.4} fill={c2} />
    </svg>
  );
  return (
    <>
      <svg style={{ right: '4vw', top: 62 }} width="260" height="130" viewBox="0 0 260 130">
        <polyline className="draw dsk" pathLength={1} points="20,40 70,18 130,54 170,22 205,70" fill="none" stroke="rgb(var(--brand-1) / .25)" strokeWidth=".8" />
        {stars.map(([x, y, s, dl], i) => <Sparkle key={i} x={x} y={y} s={s} delay={dl} fill={i % 2 ? c2 : c1} cls={i > 5 ? 'xp' : ''} />)}
        <Moon x={236} y={92} s={1} />
      </svg>
      <svg className="dsk" style={{ left: 'max(24px, 20vw)', bottom: '8vh' }} width="160" height="70" viewBox="0 0 160 70">
        {[[16, 30, 0.4, 0.5], [70, 12, 0.3, 2.2], [120, 46, 0.35, 1.4], [150, 18, 0.25, 3.5]].map(([x, y, s, dl], i) => <Sparkle key={i} x={x} y={y} s={s} delay={dl} fill={c2} cls={i > 1 ? 'xp' : ''} />)}
      </svg>
    </>
  );
}
const Moon = ({ x, y, s }: { x: number; y: number; s: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <defs><mask id={`m${x}${y}`}><rect x="-30" y="-30" width="60" height="60" fill="white" /><circle cx="9" cy="-7" r="18" fill="black" /></mask></defs>
    <circle r="20" fill={c2} opacity=".75" mask={`url(#m${x}${y})`} />
  </g>
);

function Peach({ mini }: { mini?: boolean }) {
  const blob = (size: string, pos: CSSProperties, color: string, delay = 0) => (
    <div className="float absolute rounded-full" style={{ width: size, height: size, background: `radial-gradient(closest-side, ${color}, transparent)`, animationDelay: `${delay}s`, ...pos }} />
  );
  if (mini) return <div className="atmo-mini absolute inset-0 overflow-hidden" aria-hidden="true">{blob('90px', { right: -20, top: -30 }, 'rgb(var(--brand-2) / .6)')}{blob('70px', { left: 40, bottom: -30 }, 'rgb(var(--brand-1) / .35)', -6)}</div>;
  return (
    <>
      {blob('42vw', { right: '-14vw', top: '-16vw' }, 'rgb(var(--brand-2) / .45)')}
      {blob('34vw', { left: '10vw', bottom: '-18vw' }, 'rgb(var(--brand-1) / .22)', -14)}
      <div className="xp">{blob('22vw', { right: '18vw', bottom: '-8vw' }, 'rgb(var(--brand-3))', -24)}</div>
    </>
  );
}

function Cherry({ mini }: { mini?: boolean }) {
  const cherries = (
    <g fill="none" strokeLinecap="round">
      <path d="M14 4 C18 14 10 26 6 34" stroke={ink} strokeWidth="1.4" opacity=".7" /><path d="M14 4 C16 16 22 24 28 30" stroke={ink} strokeWidth="1.4" opacity=".7" />
      <path d="M14 4 C22 0 28 4 30 8 C24 10 18 8 14 4Z" fill={c2} opacity=".7" />
      <circle cx="6" cy="38" r="6" fill={ink} opacity=".85" /><circle cx="28" cy="34" r="6" fill={c1} opacity=".9" />
    </g>
  );
  if (mini) return <svg className="atmo-mini" style={{ right: 10, top: 4 }} width="36" height="46" viewBox="0 0 36 46" aria-hidden="true">{cherries}</svg>;
  return (
    <>
      <svg style={{ right: '4vw', top: 66 }} width="200" height="160" viewBox="0 0 200 160" fill="none">
        <path className="draw" pathLength={1} d="M2 2 H198" stroke="rgb(var(--brand-1) / .5)" strokeWidth="1" />
        <path className="draw dsk" pathLength={1} d="M198 2 V158" stroke="rgb(var(--brand-1) / .3)" strokeWidth="1" style={d(0.4)} />
        <g className="bob" style={{ ['--r' as string]: '6deg' }} transform="translate(150 20)">{cherries}</g>
      </svg>
      <svg className="dsk" style={{ left: 'max(24px, 20vw)', bottom: '5vh' }} width="240" height="120" viewBox="0 0 240 120">
        <text x="0" y="104" fontFamily="var(--font-display)" fontStyle="italic" fontSize="120" fill="rgb(var(--brand-1) / .07)">Muse</text>
        <path className="draw xp" pathLength={1} d="M4 112 H236" stroke="rgb(var(--brand-1) / .35)" strokeWidth="1" style={d(0.8)} />
      </svg>
    </>
  );
}

const MAP: Record<Exclude<Kind, 'none'>, (p: { mini?: boolean }) => JSX.Element> = {
  coquette: Coquette, cloudnine: CloudNine, sugarpop: SugarPop, bloom: Bloom, champagne: Champagne, starlight: Starlight, peach: Peach, cherry: Cherry,
};

/** Full-page layer (rendered once, behind the app). */
export const AtmosphereLayer = memo(function AtmosphereLayer({ kind }: { kind: Kind }) {
  if (kind === 'none') return null;
  const C = MAP[kind];
  return <div className="atmo" aria-hidden="true" key={kind}><C /></div>;
});

/** Miniature version for Theme Studio cards (animates only while hovered or previewed). */
export function AtmosphereMini({ kind }: { kind: Kind }) {
  if (kind === 'none') return null;
  const C = MAP[kind];
  return <C mini />;
}

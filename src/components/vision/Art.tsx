import { useId, type ReactNode } from 'react';

/**
 * Bundled inspiration illustrations. Pure SVG drawn with theme tokens, so each piece re-colours
 * itself for every theme and nothing is downloaded at runtime.
 */
export const ART: { id: string; label: string }[] = [
  { id: 'summit', label: 'Summit' },
  { id: 'sunrise', label: 'Sunrise' },
  { id: 'horizon', label: 'Horizon' },
  { id: 'ocean', label: 'Ocean' },
  { id: 'city', label: 'City lights' },
  { id: 'library', label: 'Library' },
  { id: 'stride', label: 'Stride' },
  { id: 'bloom', label: 'Bloom' },
  { id: 'orbit', label: 'Orbit' },
  { id: 'aurora', label: 'Aurora' },
  { id: 'path', label: 'The path' },
  { id: 'desk', label: 'Study desk' },
];

const c = (t: string, a = 1) => `rgb(var(--${t}) / ${a})`;

function Frame({ children, sky, id }: { children: ReactNode; sky: [string, string]; id: string }) {
  return (
    <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full block" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={sky[0]} /><stop offset="1" stopColor={sky[1]} /></linearGradient>
      </defs>
      <rect width="400" height="300" fill={`url(#${id}-sky)`} />
      {children}
    </svg>
  );
}

export function ArtPiece({ id }: { id: string }) {
  const u = useId().replace(/:/g, '');
  switch (id) {
    case 'summit': return (
      <Frame id={u} sky={[c('brand-3', 0.9), c('soft')]}>
        <circle cx="280" cy="95" r="34" fill={c('brand-2', 0.9)} />
        <path d="M0 300 L120 120 L180 200 L250 90 L400 300Z" fill={c('primary', 0.85)} />
        <path d="M250 90 L222 133 L240 128 L255 140 L268 122 L282 130Z" fill={c('bg', 0.9)} />
        <path d="M0 300 L70 210 L140 260 L230 190 L400 280 L400 300Z" fill={c('primary', 1)} />
      </Frame>
    );
    case 'sunrise': return (
      <Frame id={u} sky={[c('brand-2', 0.55), c('brand-3', 0.85)]}>
        <circle cx="200" cy="215" r="70" fill={c('brand-1', 0.85)} />
        {[0, 1, 2, 3].map((i) => <rect key={i} x="0" y={226 + i * 16} width="400" height="7" fill={c('bg', 0.55)} />)}
        <rect x="0" y="236" width="400" height="64" fill={c('brand-3', 0.35)} />
      </Frame>
    );
    case 'horizon': return (
      <Frame id={u} sky={[c('soft'), c('brand-3', 0.6)]}>
        <path d="M0 210 Q100 180 200 205 T400 195 V300 H0Z" fill={c('brand-2', 0.55)} />
        <path d="M0 240 Q120 215 240 238 T400 230 V300 H0Z" fill={c('primary', 0.75)} />
        <path d="M60 300 L200 238 L340 300Z" fill={c('bg', 0.35)} />
        <circle cx="300" cy="110" r="22" fill={c('brand-1', 0.7)} />
      </Frame>
    );
    case 'ocean': return (
      <Frame id={u} sky={[c('brand-3', 0.7), c('soft')]}>
        <circle cx="110" cy="100" r="28" fill={c('bg', 0.9)} />
        {[0, 1, 2, 3, 4].map((i) => (
          <path key={i} d={`M0 ${170 + i * 26} q50 -16 100 0 t100 0 t100 0 t100 0 V300 H0Z`} fill={c(i % 2 ? 'primary' : 'brand-1', 0.25 + i * 0.14)} />
        ))}
      </Frame>
    );
    case 'city': return (
      <Frame id={u} sky={[c('primary', 0.9), c('brand-1', 0.65)]}>
        <circle cx="320" cy="70" r="16" fill={c('bg', 0.85)} />
        {[[20, 150, 50], [75, 110, 40], [120, 170, 60], [185, 90, 46], [235, 140, 52], [292, 120, 44], [340, 165, 60]].map(([x, top, w], i) => (
          <g key={i}>
            <rect x={x} y={top} width={w} height={300 - top} fill={c('ink', 0.55 + (i % 3) * 0.12)} />
            {Array.from({ length: 6 }, (_, j) => <rect key={j} x={x + 8 + (j % 2) * (w / 2 - 4)} y={top + 14 + Math.floor(j / 2) * 22} width="7" height="9" fill={c('brand-3', j % 3 === 0 ? 0.25 : 0.9)} />)}
          </g>
        ))}
      </Frame>
    );
    case 'library': return (
      <Frame id={u} sky={[c('soft'), c('brand-3', 0.6)]}>
        {[0, 1, 2].map((row) => (
          <g key={row}>
            <rect x="40" y={88 + row * 72} width="320" height="6" fill={c('ink', 0.45)} />
            {Array.from({ length: 14 }, (_, i) => {
              const h = 40 + ((i * 7 + row * 5) % 4) * 6;
              const tones = ['primary', 'brand-1', 'brand-2', 'accent', 'chart-4'];
              return <rect key={i} x={46 + i * 22} y={88 + row * 72 - h} width="18" height={h} rx="2" fill={c(tones[(i + row) % tones.length], 0.55 + ((i + row) % 3) * 0.15)} />;
            })}
          </g>
        ))}
      </Frame>
    );
    case 'stride': return (
      <Frame id={u} sky={[c('brand-3', 0.8), c('soft')]}>
        {[0, 1, 2, 3].map((i) => <ellipse key={i} cx="200" cy="330" rx={330 - i * 50} ry={190 - i * 32} fill="none" stroke={c(i % 2 ? 'bg' : 'primary', i % 2 ? 0.8 : 0.55)} strokeWidth="14" />)}
        <circle cx="300" cy="80" r="24" fill={c('brand-2', 0.85)} />
      </Frame>
    );
    case 'bloom': return (
      <Frame id={u} sky={[c('soft'), c('brand-3', 0.5)]}>
        {[[90, 190, 1], [200, 150, 1.4], [310, 200, 1.1]].map(([x, y, s], i) => (
          <g key={i} transform={`translate(${x} ${y}) scale(${s})`}>
            <path d={`M0 0 C -4 40 4 80 0 ${130 / s}`} stroke={c('primary', 0.8)} strokeWidth="3" fill="none" />
            <path d="M0 40 q24 -8 30 -28 q-24 2 -30 28Z" fill={c('primary', 0.6)} />
            {Array.from({ length: 6 }, (_, k) => <ellipse key={k} cx="0" cy="-16" rx="10" ry="18" fill={c(i === 1 ? 'brand-1' : 'brand-2', 0.75)} transform={`rotate(${k * 60})`} />)}
            <circle r="8" fill={c('bg', 0.95)} />
          </g>
        ))}
      </Frame>
    );
    case 'orbit': return (
      <Frame id={u} sky={[c('primary', 0.85), c('brand-1', 0.7)]}>
        {[60, 100, 140].map((r, i) => <circle key={r} cx="200" cy="150" r={r} fill="none" stroke={c('bg', 0.25 + i * 0.1)} strokeWidth="1.5" />)}
        <circle cx="200" cy="150" r="28" fill={c('brand-3', 0.95)} />
        <circle cx="260" cy="150" r="9" fill={c('bg', 0.95)} />
        <circle cx="130" cy="210" r="12" fill={c('brand-2', 0.95)} />
        <circle cx="300" cy="65" r="6" fill={c('bg', 0.9)} />
      </Frame>
    );
    case 'aurora': return (
      <Frame id={u} sky={[c('ink', 0.92), c('primary', 0.7)]}>
        {[[40, 'chart-3'], [80, 'brand-3'], [120, 'chart-2']].map(([y, t], i) => (
          <path key={i} d={`M-20 ${(y as number) + 60} C 80 ${(y as number) - 10}, 200 ${(y as number) + 90}, 420 ${(y as number) + 10}`} stroke={c(t as string, 0.55)} strokeWidth={26 - i * 6} fill="none" strokeLinecap="round" />
        ))}
        {[[50, 30], [150, 60], [330, 40], [270, 90], [90, 110]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1.8" fill={c('bg', 0.9)} />)}
        <path d="M0 300 L70 230 L120 260 L190 210 L260 255 L330 220 L400 260 V300Z" fill={c('ink', 0.95)} />
      </Frame>
    );
    case 'path': return (
      <Frame id={u} sky={[c('brand-3', 0.6), c('soft')]}>
        <path d="M0 200 Q200 170 400 205 V300 H0Z" fill={c('primary', 0.5)} />
        <path d="M170 300 C 190 260, 230 240, 205 205 C 190 185, 215 175, 210 168" stroke={c('bg', 0.95)} strokeWidth="22" fill="none" strokeLinecap="round" />
        <circle cx="210" cy="120" r="30" fill={c('brand-1', 0.6)} />
      </Frame>
    );
    case 'desk': return (
      <Frame id={u} sky={[c('soft'), c('brand-3', 0.45)]}>
        <rect x="250" y="40" width="110" height="130" rx="6" fill={c('bg', 0.85)} stroke={c('ink', 0.2)} />
        <circle cx="305" cy="105" r="30" fill={c('brand-2', 0.5)} />
        <rect x="0" y="210" width="400" height="90" fill={c('primary', 0.55)} />
        <rect x="70" y="170" width="120" height="40" rx="4" fill={c('brand-1', 0.85)} />
        <rect x="80" y="150" width="100" height="20" rx="3" fill={c('chart-4', 0.75)} />
        <path d="M230 210 l10 -60 l16 0 l10 60Z" fill={c('ink', 0.55)} />
        <circle cx="248" cy="138" r="16" fill={c('brand-3', 0.95)} />
      </Frame>
    );
    default: return <Frame id={u} sky={[c('soft'), c('brand-3', 0.5)]}><circle cx="200" cy="150" r="40" fill={c('primary', 0.4)} /></Frame>;
  }
}

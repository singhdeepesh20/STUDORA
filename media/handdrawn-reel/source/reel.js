/* STUDORA — hand-drawn Instagram reel.
 * A tiny stroke-animation engine: every illustration is an original ink path revealed along its own
 * stroke (dash offset), a drawn hand follows the exact pen tip, text is hand-lettered left→right, and
 * the sketches hand over to real STUDORA screens. renderAt(t) is a pure function of time. */
let __resolveReady; window.ready = new Promise((r) => { __resolveReady = r; });
(async () => {
  // Lettering is measured while authoring, so fonts must be ready first.
  await document.fonts.load('700 60px Inter'); await document.fonts.load('700 60px Noteworthy'); await document.fonts.ready;
  const P = new URLSearchParams(location.search);
  const CAP = P.get('cap') || '../cap';
  const NS = 'http://www.w3.org/2000/svg';
  const W = 1080, H = 1920;
  const INK = '#1E2320', FOREST = '#174D35', MINT = '#20C982', SOFT = '#E9F5ED', PAPER = '#FBF9F4', RED = '#D9534F';
  const root = document.getElementById('root');
  const mk = (tag, attrs = {}, parent = root) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); parent.appendChild(e); return e; };

  /* ---------- maths ---------- */
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const lerp = (a, b, k) => a + (b - a) * k;
  const seg = (t, a, b) => clamp((t - a) / (b - a));
  const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
  const outCubic = (k) => 1 - Math.pow(1 - k, 3);
  const outBack = (k) => { const c = 1.6; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };
  let s0 = 20241212; const rand = () => { s0 = (s0 * 16807) % 2147483647; return (s0 - 1) / 2147483646; };
  const J = (a) => (rand() * 2 - 1) * a;

  /* ---------- hand-drawn path builders ---------- */
  function catmull(pts, closed = false) {
    if (pts.length < 2) return '';
    const p = closed ? [pts[pts.length - 1], ...pts, pts[0], pts[1]] : [pts[0], ...pts, pts[pts.length - 1]];
    let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
    for (let i = 1; i < p.length - 2; i++) {
      const [x0, y0] = p[i - 1], [x1, y1] = p[i], [x2, y2] = p[i + 1], [x3, y3] = p[i + 2];
      d += ` C${(x1 + (x2 - x0) / 6).toFixed(1)} ${(y1 + (y2 - y0) / 6).toFixed(1)} ${(x2 - (x3 - x1) / 6).toFixed(1)} ${(y2 - (y3 - y1) / 6).toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
    }
    return d;
  }
  const line = (x1, y1, x2, y2, j = 1.8) => {
    const len = Math.hypot(x2 - x1, y2 - y1), n = Math.max(2, Math.round(len / 45));
    const nx = -(y2 - y1) / (len || 1), ny = (x2 - x1) / (len || 1);
    const pts = []; for (let i = 0; i <= n; i++) { const k = i / n, o = i === 0 || i === n ? J(j * 0.4) : J(j); pts.push([lerp(x1, x2, k) + nx * o, lerp(y1, y2, k) + ny * o]); }
    return catmull(pts);
  };
  const circle = (cx, cy, r, { a0 = -100, over = 22, j = 0.03, ry } = {}) => {
    const pts = [], n = Math.max(14, Math.round(r / 5)), span = 360 + over;
    for (let i = 0; i <= n; i++) { const a = ((a0 + (span * i) / n) * Math.PI) / 180, rr = r * (1 + J(j)); pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * (ry ? (rr * ry) / r : rr)]); }
    return catmull(pts);
  };
  const arc = (cx, cy, r, a0, a1, j = 0.02) => { const pts = [], n = Math.max(6, Math.round((Math.abs(a1 - a0) * r) / 900)); for (let i = 0; i <= n; i++) { const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180, rr = r * (1 + J(j)); pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); } return catmull(pts); };
  const poly = (pts, j = 1.5, closed = false) => { const q = pts.map(([x, y]) => [x + J(j), y + J(j)]); if (closed) q.push([q[0][0] + J(j), q[0][1] + J(j)]); return catmull(q); };
  const rect = (x, y, w, h, r = 10, j = 1.6) => { // one continuous stroke, starting top-left, slight overshoot
    const pts = [[x + r, y], [x + w / 2, y + J(j)], [x + w - r, y], [x + w, y + r], [x + w + J(j), y + h / 2], [x + w, y + h - r], [x + w - r, y + h], [x + w / 2, y + h + J(j)], [x + r, y + h], [x, y + h - r], [x + J(j), y + h / 2], [x, y + r], [x + r + 8, y - 1]];
    return catmull(pts.map(([a, b]) => [a + J(j * 0.5), b + J(j * 0.5)]));
  };
  const rot = (pts, cx, cy, deg) => { const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); return pts.map(([x, y]) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c]); };
  const rectPts = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];

  /* ---------- scene graph ---------- */
  const defs = mk('defs');
  // paper: warm base + fibre noise + soft vignette
  mk('rect', { width: W, height: H, fill: PAPER });
  const pf = mk('filter', { id: 'paper', x: 0, y: 0, width: '100%', height: '100%' }, defs);
  mk('feTurbulence', { type: 'fractalNoise', baseFrequency: '0.85 0.6', numOctaves: 3, seed: 4 }, pf);
  mk('feColorMatrix', { values: '0 0 0 0 0.35  0 0 0 0 0.31  0 0 0 0 0.26  0 0 0 0.55 -0.12' }, pf);
  mk('rect', { width: W, height: H, filter: 'url(#paper)', opacity: 0.55 });
  const vg = mk('radialGradient', { id: 'vig', cx: '50%', cy: '45%', r: '75%' }, defs);
  mk('stop', { offset: '60%', 'stop-color': '#000', 'stop-opacity': 0 }, vg); mk('stop', { offset: '100%', 'stop-color': '#3a2c1c', 'stop-opacity': 0.13 }, vg);
  // line boil: a subtle, stepped wobble like re-drawn animation frames
  const boil = mk('filter', { id: 'boil', x: '-5%', y: '-5%', width: '110%', height: '110%' }, defs);
  const turb = mk('feTurbulence', { type: 'fractalNoise', baseFrequency: 0.022, numOctaves: 2, seed: 1, result: 'n' }, boil);
  mk('feDisplacementMap', { in: 'SourceGraphic', in2: 'n', scale: 2.6, xChannelSelector: 'R', yChannelSelector: 'G' }, boil);

  const world = mk('g');
  const ink = mk('g', { filter: 'url(#boil)' }, world);
  const uiLayer = mk('g', {}, world);      // real STUDORA screens (never boiled)
  const ink2 = mk('g', { filter: 'url(#boil)' }, world); // ink drawn over the UI (phone frame)
  const capLayer = mk('g', { filter: 'url(#boil)' });
  mk('rect', { width: W, height: H, fill: 'url(#vig)', 'pointer-events': 'none' });
  const handLayer = mk('g');

  /* ---------- timeline primitives ---------- */
  const strokes = [];   // drawn paths
  const moves = [];     // hand-only motions (writing, reveals, hovering)
  const anims = [];     // group transforms / opacity
  const dabs = [];      // fills that pop in
  const sounds = [];    // cue sheet for the audio
  let T = 0, G = ink;
  const at = (t) => { T = t; }; const wait = (d) => { T += d; };
  const group = (parent = G, attrs = {}) => mk('g', attrs, parent);

  let PACE = 1, GAPK = 1; // scene-level tempo for the drawing hand
  function draw(d, { w = 6, color = INK, dur, speed = 2100, gap = 0.035, start, parent, op = 1, dash } = {}) {
    speed *= PACE; gap *= GAPK;
    const el = mk('path', { d, fill: 'none', stroke: color, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: op }, parent || G);
    const len = el.getTotalLength();
    const t0 = start ?? T, du = dur ?? clamp(len / speed, 0.07, 1.4);
    strokes.push({ el, len, t0, dur: du, dash });
    sounds.push({ t: t0, kind: color === INK ? 'marker' : 'marker2', dur: du, len });
    if (start === undefined) T = t0 + du + gap;
    return el;
  }
  function dab(el, t, d = 0.18) { el.style.opacity = 0; dabs.push({ el, t, d }); sounds.push({ t, kind: 'dab' }); }
  function anim(el, cx, cy, keys) { anims.push({ el, cx, cy, keys }); }   // keys: [t, {x,y,r,s,o}]
  function write(str, x, y, { size = 70, color = INK, dur, anchor = 'middle', hand = true, start, parent, font = 'hand', weight = 700, ls = 0 } = {}) {
    const g = mk('g', {}, parent || G);
    const tx = mk('text', { x, y, 'font-size': size, fill: color, 'text-anchor': anchor, class: font === 'hand' ? 'hand-font' : 'ui-font', 'font-weight': weight, 'letter-spacing': ls }, g);
    tx.textContent = str;
    const bb = tx.getBBox();
    const id = 'c' + Math.round(rand() * 1e9);
    const cp = mk('clipPath', { id }, defs);
    const r = mk('rect', { x: bb.x - 10, y: bb.y - 30, width: 0, height: bb.height + 60 }, cp);
    tx.setAttribute('clip-path', `url(#${id})`);
    const t0 = start ?? T, du = dur ?? Math.max(0.35, str.length * 0.05);
    strokes.push({ textRect: r, bb, t0, dur: du });
    if (hand) moves.push({ t0, dur: du, at: (k) => ({ x: bb.x + bb.width * k, y: bb.y + bb.height * 0.78 + Math.sin(k * str.length * 2.4) * size * 0.16 }) });
    sounds.push({ t: t0, kind: hand ? 'pencil' : 'quick', dur: du });
    if (start === undefined) T = t0 + du + 0.06;
    return g;
  }
  const hover = (x, y, dur) => { const t0 = T; moves.push({ t0, dur, at: (k) => ({ x: x + Math.sin(k * 7) * 14, y: y - 40 + Math.cos(k * 5) * 10 }) }); T += dur; };

  /* ---------- the character (same proportions everywhere) ---------- */
  function student(cx, deskY, mood) {
    const hx = cx, hy = deskY - 300, r = 64;
    draw(line(cx - 330, deskY, cx + 330, deskY, 2.4), { w: 7 });                                  // desk top
    draw(line(cx - 290, deskY + 4, cx - 300, deskY + 230), { w: 6 }); draw(line(cx + 290, deskY + 4, cx + 300, deskY + 230), { w: 6 });
    draw(circle(hx, hy, r, { a0: -60, over: 16 }), { w: 6 });                                    // head
    draw(catmull([[hx - r - 4, hy - 6], [hx - 52, hy - 52], [hx - 10, hy - 74], [hx + 30, hy - 70], [hx + 62, hy - 40], [hx + r + 2, hy - 4], [hx + 36, hy - 34], [hx + 4, hy - 30], [hx - 26, hy - 40], [hx - r + 2, hy - 2]]), { w: 6 }); // hair
    if (mood === 'stressed') {
      draw(circle(hx - 22, hy + 4, 8, { over: 0 }), { w: 4 }); draw(circle(hx + 22, hy + 4, 8, { over: 0 }), { w: 4 });
      draw(catmull([[hx - 16, hy + 36], [hx - 8, hy + 30], [hx, hy + 37], [hx + 8, hy + 30], [hx + 16, hy + 36]]), { w: 4 });   // wobbly mouth
      draw(line(hx - 34, hy - 18, hx - 12, hy - 12, 1), { w: 4 }); draw(line(hx + 34, hy - 18, hx + 12, hy - 12, 1), { w: 4 }); // worried brows
    } else {
      draw(arc(hx - 22, hy + 6, 9, 200, 340), { w: 4 }); draw(arc(hx + 22, hy + 6, 9, 200, 340), { w: 4 });     // calm eyes
      draw(arc(hx, hy + 20, 20, 25, 155), { w: 4 });                                                            // smile
    }
    draw(line(hx - 18, hy + r - 2, hx - 22, hy + r + 26), { w: 5 }); draw(line(hx + 18, hy + r - 2, hx + 22, hy + r + 26), { w: 5 }); // neck
    draw(catmull([[hx - 22, hy + r + 26], [hx - 90, hy + r + 44], [hx - 132, hy + r + 92], [hx - 146, deskY - 8]]), { w: 6 });          // torso left
    draw(catmull([[hx + 22, hy + r + 26], [hx + 90, hy + r + 44], [hx + 132, hy + r + 92], [hx + 146, deskY - 8]]), { w: 6 });          // torso right
    if (mood === 'stressed') { // hands on head
      draw(catmull([[hx - 120, hy + r + 80], [hx - 150, hy + 40], [hx - 110, hy - 26], [hx - 72, hy - 22]]), { w: 6 });
      draw(catmull([[hx + 120, hy + r + 80], [hx + 150, hy + 40], [hx + 110, hy - 26], [hx + 72, hy - 22]]), { w: 6 });
    } else {   // forearms resting on the desk, writing
      draw(catmull([[hx - 120, hy + r + 80], [hx - 140, deskY - 40], [hx - 60, deskY - 18], [hx - 10, deskY - 20]]), { w: 6 });
      draw(catmull([[hx + 120, hy + r + 80], [hx + 140, deskY - 40], [hx + 80, deskY - 22], [hx + 40, deskY - 24]]), { w: 6 });
    }
    return { hx, hy, r };
  }

  /* ---------- the drawing hand (holding a STUDORA-green marker) ---------- */
  const hand = mk('g', {}, handLayer);
  const handArt = mk('g', { transform: 'rotate(-34)' }, hand);
  const HS = 'stroke-linejoin="round" stroke-linecap="round"';
  handArt.innerHTML = `
    <g filter="url(#boil)">
      <path d="M-7 18 L0 0 L7 18 Z" fill="${INK}"/>
      <rect x="-11" y="16" width="22" height="20" rx="3" fill="#0E1512"/>
      <rect x="-15" y="34" width="30" height="230" rx="8" fill="${FOREST}" stroke="${INK}" stroke-width="4"/>
      <rect x="-15" y="34" width="30" height="16" fill="${MINT}"/>
      <path d="M-34 92 C-46 112 -46 150 -30 168 C-10 186 30 188 52 172 C70 160 74 132 66 112 C60 96 44 84 26 86 C16 87 8 92 2 100 C-6 88 -22 84 -34 92 Z" fill="#F3D9C4" stroke="${INK}" stroke-width="5" ${HS}/>
      <path d="M-30 126 C-14 122 6 126 18 136" fill="none" stroke="${INK}" stroke-width="4" ${HS}/>
      <path d="M-28 148 C-12 146 8 150 24 160" fill="none" stroke="${INK}" stroke-width="4" ${HS}/>
      <path d="M30 96 C44 70 62 64 74 70 C82 76 78 92 66 106" fill="#F3D9C4" stroke="${INK}" stroke-width="5" ${HS}/>
      <path d="M-30 168 C-20 230 20 290 90 330 L170 250 C120 220 80 190 64 160" fill="#F3D9C4" stroke="${INK}" stroke-width="5" ${HS}/>
      <path d="M78 318 L160 238 L330 410 L250 490 Z" fill="${SOFT}" stroke="${INK}" stroke-width="5" ${HS}/>
      <path d="M96 336 L176 256" stroke="${INK}" stroke-width="4" ${HS}/>
    </g>`;
  const REST = { x: 1300, y: 2250 };

  /* ===================================================================== */
  /* STORY                                                                  */
  /* ===================================================================== */
  const capY = 300;
  const caption = (str, t, { y = capY, size = 76, color = INK, dur = 0.42 } = {}) => {
    const g = write(str, W / 2, y, { size, color, hand: false, start: t, dur, parent: capLayer });
    return g;
  };
  const capOut = (g, t0, t1) => anim(g, W / 2, capY, [[t0, { o: 1 }], [t1, { o: 0 }]]);

  /* --- Scene 1 · hook (0–3s): a student, and everything at once --- */
  const pageChaos = group(ink); G = pageChaos;
  at(0.0);
  PACE = 2.9; GAPK = 0.3; // the hook: the whole chaotic scene lands in ~3 s
  const stu = (() => { const g = group(); G = g; const s = student(540, 1180, 'stressed'); G = pageChaos; return { g, ...s }; })();
  // fast props, one stroke at a time
  const props = {};
  const prop = (name, cx, cy, fn) => { const g = group(); G = g; fn(cx, cy); G = pageChaos; props[name] = { g, cx, cy }; return g; };
  prop('paper1', 205, 600, (x, y) => { draw(poly(rot(rectPts(x - 60, y - 75, 120, 150), x, y, -18), 1.4, true), { w: 5, speed: 3600 }); for (let i = 0; i < 3; i++) draw(poly(rot([[x - 38, y - 40 + i * 32], [x + 38, y - 40 + i * 32]], x, y, -18), 1), { w: 4, speed: 4000, gap: 0.01 }); });
  prop('clock', 190, 880, (x, y) => { draw(circle(x, y, 66), { w: 6, speed: 3600 }); draw(line(x, y, x, y - 44, 0.5), { w: 6 }); draw(line(x, y, x + 32, y + 10, 0.5), { w: 6 }); });
  prop('phone', 905, 1010, (x, y) => { draw(poly(rot(rectPts(x - 48, y - 86, 96, 172), x, y, 12), 1.2, true), { w: 5, speed: 3600 }); });
  prop('paper2', 875, 590, (x, y) => { draw(poly(rot(rectPts(x - 62, y - 78, 124, 156), x, y, 16), 1.4, true), { w: 5, speed: 3600 }); for (let i = 0; i < 3; i++) draw(poly(rot([[x - 40, y - 42 + i * 32], [x + 40, y - 42 + i * 32]], x, y, 16), 1), { w: 4, speed: 4200, gap: 0.01 }); });
  prop('calendar', 215, 1350, (x, y) => { draw(rect(x - 90, y - 70, 180, 150, 10), { w: 5, speed: 3800 }); draw(line(x - 90, y - 34, x + 90, y - 34, 1), { w: 4, speed: 4500 }); for (let i = 0; i < 3; i++) draw(poly([[x - 60 + i * 50, y - 8], [x - 40 + i * 50, y + 14]], 0.6), { w: 4, color: RED, speed: 5000, gap: 0.005 }); });
  prop('checklist', 860, 1350, (x, y) => { for (let i = 0; i < 3; i++) { draw(rect(x - 80, y - 60 + i * 46, 26, 26, 4, 1), { w: 4, speed: 5000, gap: 0.005 }); draw(line(x - 40, y - 47 + i * 46, x + 70, y - 47 + i * 46, 1.5), { w: 4, speed: 5200, gap: 0.005 }); } });
  // notification badges on the phone pop in
  { const g = props.phone.g; for (let i = 0; i < 3; i++) { const c = mk('circle', { cx: 905 + 30 - i * 6, cy: 1010 - 74 + i * 44, r: 16, fill: RED }, g); dab(c, 2.35 + i * 0.12); const ex = mk('text', { x: 905 + 30 - i * 6, y: 1010 - 66 + i * 44, 'font-size': 22, fill: '#fff', 'text-anchor': 'middle', class: 'ui-font', 'font-weight': 800 }, g); ex.textContent = '!'; dab(ex, 2.35 + i * 0.12); } }
  const c1 = caption('POV: you have your', 0.25, { y: 250, size: 74 });
  const c1b = caption('entire life to manage.', 0.6, { y: 340, size: 74 });
  capOut(c1, 2.95, 3.25); capOut(c1b, 2.95, 3.25);

  /* --- Scene 2 · chaos (3–8s) --- */
  PACE = 1.25; GAPK = 0.7;
  at(Math.max(T, 3.05));
  { const { hx, hy } = stu; G = stu.g;
    draw(catmull([[hx + 80, hy - 70], [hx + 92, hy - 52], [hx + 82, hy - 40], [hx + 76, hy - 52], [hx + 80, hy - 70]]), { w: 4, color: '#3B82C4' });  // sweat
    draw(catmull([[hx - 40, hy - 120], [hx - 10, hy - 150], [hx + 30, hy - 130], [hx + 10, hy - 104], [hx - 14, hy - 118], [hx + 6, hy - 132], [hx + 14, hy - 120]]), { w: 5 }); // overwhelm spiral
    G = pageChaos; }
  // never-ending to-do list unrolls off the page
  prop('todo', 860, 1350, () => {});
  { const g = props.checklist.g; G = g; for (let i = 3; i < 13; i++) { draw(rect(780, 1290 + i * 46, 26, 26, 4, 1), { w: 4, speed: 9000, gap: 0 }); draw(line(820, 1303 + i * 46, 930, 1303 + i * 46, 1.5), { w: 4, speed: 9000, gap: 0 }); } G = pageChaos; }
  // books pile up on the desk
  prop('books', 360, 1180, (x, y) => { for (let i = 0; i < 4; i++) draw(rect(x - 70 + J(10), y - 34 - i * 34, 140 + J(14), 30, 6, 1.2), { w: 5, speed: 4200, gap: 0.02 }); });
  // the clock speeds up
  anim(props.clock.g.children[1], 190, 880, [[3.4, { r: 0 }], [7.6, { r: 1440 }]]);
  anim(props.clock.g.children[2], 190, 880, [[3.4, { r: 0 }], [7.6, { r: 240 }]]);
  sounds.push({ t: 3.4, kind: 'tickfast', dur: 4.2 });
  // a half-finished assignment
  prop('assign', 640, 1150, (x, y) => { draw(poly(rot(rectPts(x - 70, y - 40, 140, 70), x, y, -4), 1, true), { w: 5, speed: 4000 }); });
  write('Assignm—', 640, 1130, { size: 30, color: INK, dur: 0.35, parent: props.assign.g });
  // the study streak fades away
  prop('streak', 940, 760, (x, y) => { draw(catmull([[x, y + 40], [x - 30, y + 10], [x - 18, y - 30], [x - 2, y - 6], [x + 8, y - 46], [x + 32, y - 6], [x + 28, y + 24], [x, y + 40]]), { w: 5, color: '#E07A2B', speed: 3000 }); });
  write('3 day streak', 940, 840, { size: 30, dur: 0.4, parent: props.streak.g, color: '#E07A2B' });
  anim(props.streak.g, 940, 790, [[6.6, { o: 1, s: 1 }], [7.4, { o: 0.12, s: 0.85 }]]);
  sounds.push({ t: 6.6, kind: 'erase', dur: 0.8 });
  const c2 = caption('100 plans.', 4.1, { y: 290, size: 92 });
  const c3 = caption('0 consistency.', 5.6, { y: 400, size: 92, color: RED });
  capOut(c2, 7.7, 8.0); capOut(c3, 7.7, 8.0);

  /* --- Scene 3 · the turning point (8–12s) --- */
  PACE = 1; GAPK = 1;
  at(8.0);
  hover(560, 640, 0.45);                                                     // the hand pauses
  { const g = group(); G = g; const bx = 540, by = 640;                     // green lightbulb above the head
    draw(circle(bx, by, 40, { a0: 120, over: -60 }), { w: 6, color: FOREST });
    draw(line(bx - 18, by + 36, bx - 16, by + 64, 0.6), { w: 6, color: FOREST }); draw(line(bx + 18, by + 36, bx + 16, by + 64, 0.6), { w: 6, color: FOREST });
    draw(line(bx - 16, by + 66, bx + 16, by + 66, 0.5), { w: 6, color: FOREST });
    for (const a of [-150, -110, -70, -30]) { const rr = (a * Math.PI) / 180; draw(line(bx + Math.cos(rr) * 58, by + Math.sin(rr) * 58, bx + Math.cos(rr) * 82, by + Math.sin(rr) * 82, 0.5), { w: 5, color: MINT, speed: 3000 }); }
    const glow = mk('circle', { cx: bx, cy: by, r: 34, fill: MINT, opacity: 0.25 }, g); dab(glow, 9.0, 0.3);
    G = pageChaos; sounds.push({ t: 9.0, kind: 'ding' });
  }
  at(9.2);
  const q1 = write('What if everything', W / 2, 260, { size: 72, color: FOREST, dur: 0.75, parent: capLayer });
  const q2 = write('was in one place?', W / 2, 352, { size: 72, color: FOREST, dur: 0.7, parent: capLayer });
  capOut(q1, 11.9, 12.2); capOut(q2, 11.9, 12.2);
  // the green line sweeps across the paper and everything falls into order
  at(10.75);
  const sweepY = 1560;
  draw(line(-40, sweepY, 1120, sweepY - 6, 3), { w: 10, color: MINT, dur: 1.05, parent: pageChaos });
  sounds.push({ t: 10.75, kind: 'sweep', dur: 1.05 });
  const neat = { paper1: [140, 1700], paper2: [260, 1700], clock: [380, 1700], calendar: [500, 1700], books: [620, 1700], phone: [740, 1700], checklist: [860, 1700], assign: [960, 1700], streak: [1040, 1700] };
  for (const [k, [tx, ty]] of Object.entries(neat)) {
    const p = props[k]; if (!p) continue;
    const pass = 10.75 + clamp(p.cx / 1080) * 1.05;
    anim(p.g, p.cx, p.cy, [[pass, { x: 0, y: 0, s: 1, r: 0, o: k === 'streak' ? 0.12 : 1 }], [pass + 0.55, { x: tx - p.cx, y: ty - p.cy, s: 0.42, r: 0, o: 1 }], [12.05, { x: tx - p.cx, y: ty - p.cy, s: 0.42, o: 1 }], [12.4, { x: tx - p.cx, y: ty - p.cy + 40, s: 0.42, o: 0 }]]);
  }
  anim(stu.g, 540, 1000, [[11.3, { o: 1, s: 1 }], [12.2, { o: 0, s: 0.96 }]]);
  anim(pageChaos, 540, 1000, [[12.1, { o: 1 }], [12.45, { o: 0 }]]);
  sounds.push({ t: 11.2, kind: 'shuffle', dur: 0.8 });

  /* --- Scene 4 · STUDORA appears (12–22s) --- */
  const pageApp = group(ink); G = pageApp;
  at(12.35);
  const L = { x: 440, y: 760, s: 200 };
  const logoSq = draw(rect(L.x, L.y, L.s, L.s, 46, 1.2), { w: 9, color: FOREST, dur: 0.5 });
  const logoFill = mk('rect', { x: L.x, y: L.y, width: L.s, height: L.s, rx: 46, fill: FOREST }, pageApp); dab(logoFill, 12.9, 0.2);
  const lg = group(pageApp);
  const sc = L.s / 64;
  const arcA = draw(`M${L.x + 44.5 * sc} ${L.y + 25.5 * sc} A${14 * sc} ${14 * sc} 0 0 0 ${L.x + 19 * sc} ${L.y + 27 * sc}`, { w: 15, color: '#fff', dur: 0.22, parent: lg });
  const arcB = draw(`M${L.x + 19.5 * sc} ${L.y + 38.5 * sc} A${14 * sc} ${14 * sc} 0 0 0 ${L.x + 45 * sc} ${L.y + 37 * sc}`, { w: 15, color: '#fff', dur: 0.22, parent: lg });
  const d1 = mk('circle', { cx: L.x + 45 * sc, cy: L.y + 25.5 * sc, r: 4 * sc, fill: MINT }, lg); dab(d1, 13.42);
  const d2 = mk('circle', { cx: L.x + 19 * sc, cy: L.y + 38.5 * sc, r: 4 * sc, fill: MINT }, lg); dab(d2, 13.5);
  const word = write('STUDORA', W / 2, 1080, { size: 88, color: FOREST, dur: 0.5, parent: pageApp, font: 'ui', weight: 700, ls: 18 });
  // the logo becomes the phone that holds the real app
  const PH = { x: 278, y: 470, w: 524, h: 1093, r: 74 };
  const SCR = { x: PH.x + 20, y: PH.y + 20, w: PH.w - 40, h: PH.h - 40 }; // 484 × 1053 ≈ 390:844
  const morphT = [14.05, 14.75];
  const phoneFrame = mk('rect', { x: L.x, y: L.y, width: L.s, height: L.s, rx: 46, fill: 'none', stroke: INK, 'stroke-width': 7 }, ink2);
  anim(lg, 540, 860, [[13.85, { o: 1 }], [14.15, { o: 0 }]]); anim(word, 540, 1060, [[13.85, { o: 1 }], [14.15, { o: 0, y: 30 }]]);
  anim(logoSq, 540, 860, [[13.95, { o: 1 }], [14.1, { o: 0 }]]);
  sounds.push({ t: morphT[0], kind: 'morph', dur: 0.7 });

  // phone screen: sketch → real UI, five times
  const clip = mk('clipPath', { id: 'screen' }, defs); mk('rect', { x: SCR.x, y: SCR.y, width: SCR.w, height: SCR.h, rx: 56 }, clip);
  const screenG = mk('g', { 'clip-path': 'url(#screen)' }, uiLayer);
  const screenBg = mk('rect', { x: SCR.x, y: SCR.y, width: SCR.w, height: SCR.h, fill: '#fff' }, screenG);
  const k = SCR.w / 390;
  const items = [];
  const screenItem = (name, t0, sketch, { imgs, sy = 0, cap, frameEvery = 0.5 } = {}) => {
    const tg = group(ink2); G = tg; at(t0); sketch(); const sketchEnd = T; G = pageApp;
    const rev = [sketchEnd + 0.05, sketchEnd + 0.5];
    const list = (imgs || [name]).map((n) => mk('image', { href: `${CAP}/mobile/${n}.png`, x: SCR.x, y: SCR.y - sy * k, width: SCR.w, height: SCR.w * (n.endsWith('tall') ? 7200 / 1170 : 2532 / 1170), preserveAspectRatio: 'xMidYMin meet', opacity: 0 }, screenG));
    const cid = 'rv' + items.length; const cp = mk('clipPath', { id: cid }, defs); const poly0 = mk('polygon', { points: '' }, cp);
    list.forEach((im) => im.setAttribute('clip-path', `url(#${cid})`));
    moves.push({ t0: rev[0], dur: rev[1] - rev[0], at: (q) => { const rows = 4, rr = Math.min(rows - 1e-6, q * rows), row = Math.floor(rr), f = rr - row; const y = SCR.y + 40 + (row + f) * (SCR.h - 80) / rows; const x = row % 2 === 0 ? lerp(SCR.x + 40, SCR.x + SCR.w - 40, f) : lerp(SCR.x + SCR.w - 40, SCR.x + 40, f); return { x, y }; } });
    sounds.push({ t: rev[0], kind: 'reveal', dur: rev[1] - rev[0] });
    items.push({ tg, list, poly: poly0, rev, frameEvery });
    return rev[1];
  };
  // sketches drawn inside the phone (screen coordinates)
  const sx = (v) => SCR.x + v * k, sy2 = (v) => SCR.y + v * k;
  const skTasks = () => { draw(line(sx(24), sy2(70), sx(220), sy2(70)), { w: 6, speed: 4200 }); for (let i = 0; i < 4; i++) { draw(rect(sx(26), sy2(140 + i * 90), 36, 36, 6, 1), { w: 5, speed: 5200, gap: 0.01 }); draw(line(sx(82), sy2(158 + i * 90), sx(330), sy2(158 + i * 90), 1.6), { w: 5, speed: 5200, gap: 0.01 }); } draw(poly([[sx(30), sy2(156)], [sx(40), sy2(168)], [sx(56), sy2(144)]], 0.6), { w: 6, color: MINT, speed: 2000 }); };
  const skCal = () => { draw(rect(sx(24), sy2(120), 342, 300, 14), { w: 5, speed: 5200 }); draw(line(sx(24), sy2(180), sx(366), sy2(180), 1), { w: 4, speed: 6000 }); for (let i = 1; i < 4; i++) draw(line(sx(24 + i * 85.5), sy2(180), sx(24 + i * 85.5), sy2(420), 1), { w: 3, speed: 7000, gap: 0 }); for (let i = 1; i < 3; i++) draw(line(sx(24), sy2(180 + i * 80), sx(366), sy2(180 + i * 80), 1), { w: 3, speed: 7000, gap: 0 }); draw(poly([[sx(130), sy2(220)], [sx(142), sy2(234)], [sx(164), sy2(204)]], 0.6), { w: 6, color: MINT, speed: 2000 }); };
  const skTimer = () => { draw(circle(sx(195), sy2(280), 110 * k), { w: 6, speed: 3800 }); draw(arc(sx(195), sy2(280), 128 * k, -90, 120), { w: 9, color: MINT, speed: 3200 }); draw(line(sx(195), sy2(280), sx(195), sy2(205), 0.6), { w: 6, speed: 3000 }); };
  const skChart = () => { draw(poly([[sx(30), sy2(150)], [sx(30), sy2(420)], [sx(360), sy2(420)]], 1), { w: 5, speed: 5200 }); [120, 200, 90, 240, 170, 260].forEach((h, i) => draw(rect(sx(60 + i * 50), sy2(420 - h), 30, h * k, 4, 1), { w: 4, color: i === 5 ? MINT : INK, speed: 6500, gap: 0.005 })); };
  const skHeat = () => { for (let r = 0; r < 4; r++) for (let c = 0; c < 7; c++) { const on = rand() > 0.45; const x = sx(50 + c * 44), y = sy2(560 + r * 44); draw(rect(x, y, 30, 30, 5, 0.8), { w: 4, color: on ? MINT : INK, dur: 0.034, gap: 0 }); } };
  // Beats are chained: each sketch starts only after the previous real screen has been revealed and held.
  PACE = 1.6;
  const beat = []; let cursorT = 14.8;
  const add = (name, fn, opt = {}, hold = 0.45) => { const start = cursorT; const end = screenItem(name, start, fn, opt); beat.push({ start, end }); cursorT = end + hold; };
  add('tasks-list', skTasks);
  add('calendar', skCal);
  add('tick', skTimer, { imgs: ['tick-00', 'tick-02', 'tick-04', 'tick-06', 'tick-08'] }, 0.9);
  add('analytics-tall', skChart, { sy: 110 });
  add('insights-tall', skHeat, { sy: 250 }, 0.5);
  PACE = 1;
  const c4 = caption('Plan your day.', 14.7, { y: 330, size: 80 }); capOut(c4, beat[2].start - 0.3, beat[2].start);
  const c5 = caption('Focus on what matters.', beat[2].start, { y: 330, size: 74 }); capOut(c5, beat[3].start - 0.3, beat[3].start);
  const c6 = caption('See your progress.', beat[3].start, { y: 330, size: 80 }); capOut(c6, cursorT - 0.1, cursorT + 0.2);

  /* --- Scene 5 · the transformation (22–28s) --- */
  const appOut = [cursorT, cursorT + 0.5];
  anim(pageApp, 540, 1000, [[appOut[0], { o: 1 }], [appOut[1], { o: 0 }]]);
  sounds.push({ t: appOut[0], kind: 'paper', dur: 0.6 });
  const pageCalm = group(ink); G = pageCalm;
  const calmT = appOut[1] - 0.1; at(calmT);
  const calm = (() => { const g = group(); G = g; const s = student(540, 1200, 'calm'); G = pageCalm; return { g, ...s }; })();
  // an organised desk: open notebook, neat books, a phone showing STUDORA, a sprout
  draw(poly([[460, 1180], [540, 1168], [620, 1180]], 1), { w: 5 });
  draw(rect(300, 1120, 120, 26, 6, 1), { w: 5, speed: 4200, gap: 0.01 }); draw(rect(306, 1094, 108, 26, 6, 1), { w: 5, speed: 4200, gap: 0.01 }); draw(rect(312, 1068, 96, 26, 6, 1), { w: 5, speed: 4200 });
  draw(rect(690, 1078, 64, 104, 12, 1), { w: 5, speed: 4200 }); const pg = mk('rect', { x: 706, y: 1110, width: 32, height: 32, rx: 8, fill: FOREST }, pageCalm); dab(pg, T);
  draw(catmull([[820, 1180], [822, 1120], [808, 1094]]), { w: 5, color: FOREST }); draw(catmull([[822, 1130], [846, 1104], [858, 1112]]), { w: 5, color: MINT });
  // calm clock and a calendar with ticks
  draw(circle(200, 760, 62), { w: 5, speed: 3600 }); draw(line(200, 760, 200, 720, 0.5), { w: 5 }); draw(line(200, 760, 236, 760, 0.5), { w: 5 });
  draw(rect(800, 690, 170, 140, 10), { w: 5, speed: 4200 }); draw(line(800, 726, 970, 726, 1), { w: 4 });
  for (let i = 0; i < 3; i++) draw(poly([[830 + i * 48, 770], [840 + i * 48, 782], [858 + i * 48, 756]], 0.6), { w: 6, color: MINT, speed: 2600, gap: 0.01 });
  // green checkmarks bloom around the student
  const ticks = [[300, 560], [780, 520], [140, 1000], [950, 980], [250, 1480], [830, 1460]];
  at(Math.max(T, calmT + 2.2));
  for (const [x, y] of ticks) { draw(circle(x, y, 40, { over: 10 }), { w: 6, color: MINT, speed: 4200, gap: 0 }); draw(poly([[x - 18, y], [x - 4, y + 15], [x + 20, y - 16]], 0.8), { w: 8, color: FOREST, speed: 2800, gap: 0.04 }); sounds.push({ t: T - 0.05, kind: 'pop' }); }
  const calmEnd = T + 0.7; // hold the finished, calm scene for a beat
  const c7 = caption('Less chaos.', calmT + 0.35, { y: 270, size: 92 });
  const c8 = caption('More progress.', calmT + 1.6, { y: 385, size: 92, color: FOREST });
  capOut(c7, calmEnd - 0.05, calmEnd + 0.25); capOut(c8, calmEnd - 0.05, calmEnd + 0.25);
  sounds.push({ t: calmEnd, kind: 'paper', dur: 0.6 });

  /* --- Scene 6 · brand reveal (28.7–33.5s) --- */
  const pageEnd = group(ink); G = pageEnd;
  const endT = calmEnd + 0.5; at(endT);
  const E = { x: 470, y: 690, s: 140 };
  const es = E.s / 64;
  const endSq = mk('rect', { x: E.x, y: E.y, width: E.s, height: E.s, rx: 33, fill: FOREST }, pageEnd); dab(endSq, endT, 0.25);
  draw(`M${E.x + 44.5 * es} ${E.y + 25.5 * es} A${14 * es} ${14 * es} 0 0 0 ${E.x + 19 * es} ${E.y + 27 * es}`, { w: 11, color: '#fff', dur: 0.2 });
  draw(`M${E.x + 19.5 * es} ${E.y + 38.5 * es} A${14 * es} ${14 * es} 0 0 0 ${E.x + 45 * es} ${E.y + 37 * es}`, { w: 11, color: '#fff', dur: 0.2 });
  for (const [cx, cy] of [[45, 25.5], [19, 38.5]]) { const d = mk('circle', { cx: E.x + cx * es, cy: E.y + cy * es, r: 4 * es, fill: MINT }, pageEnd); dab(d, T); }
  write('STUDORA', W / 2, 960, { size: 96, color: INK, dur: 0.55, font: 'ui', weight: 700, ls: 22 });
  draw(catmull([[250, 1000], [420, 1010], [620, 1004], [830, 992]]), { w: 12, color: FOREST, dur: 0.45 });   // the forest-green underline
  write('Your Life, In Sync.', W / 2, 1130, { size: 84, color: INK, dur: 0.8 });
  write('Make every day count.', W / 2, 1240, { size: 58, color: FOREST, dur: 0.75 });
  draw(catmull([[400, 1272], [520, 1282], [650, 1272], [690, 1262]]), { w: 8, color: MINT, dur: 0.35 });      // the final satisfying stroke
  sounds.push({ t: T - 0.38, kind: 'final' });
  const END = T + 1.05;

  /* ---------- assign first appearance for page groups ---------- */
  anim(pageApp, 540, 1000, [[0, { o: 0 }], [12.3, { o: 0 }], [12.35, { o: 1 }], [appOut[0], { o: 1 }], [appOut[1], { o: 0 }]]);
  anim(pageCalm, 540, 1000, [[0, { o: 0 }], [calmT - 0.05, { o: 0 }], [calmT, { o: 1 }], [calmEnd, { o: 1, x: 0 }], [calmEnd + 0.45, { o: 0, x: -60 }]]);
  anim(pageEnd, 540, 1000, [[0, { o: 0 }], [endT - 0.03, { o: 0 }], [endT, { o: 1 }]]);
  anim(ink2, 540, 1000, [[0, { o: 1 }], [appOut[0], { o: 1 }], [appOut[1], { o: 0 }]]);
  anim(uiLayer, 540, 1000, [[0, { o: 1 }], [appOut[0], { o: 1 }], [appOut[1], { o: 0 }]]);
  // camera: gentle life, a push into the phone, settle
  const cam = [[0, 1.05, 0], [3, 1.0, 0], [8, 1.02, 0], [12, 1.0, 0], [14.8, 1.0, 0], [16, 1.06, -20], [appOut[0], 1.08, -20], [appOut[1] + 0.2, 1.0, 0], [calmEnd, 1.03, 0], [endT, 1.0, 0], [END, 1.04, 0]];

  /* ---------- export + cue sheet ---------- */
  window.DURATION = END;
  window.CUES = sounds.sort((a, b) => a.t - b.t);
  window.exportArt = () => { // serialise the finished illustrations (fully drawn) for the asset folder
    const out = {};
    const snap = (name, el) => { const c = el.cloneNode(true); c.querySelectorAll('path').forEach((p) => { p.removeAttribute('stroke-dasharray'); p.removeAttribute('stroke-dashoffset'); p.style.opacity = ''; }); c.removeAttribute('transform'); c.style.opacity = ''; c.querySelectorAll('*').forEach((n) => { n.style.opacity = ''; n.removeAttribute('clip-path'); }); out[name] = c.outerHTML; };
    snap('student-stressed', stu.g); snap('student-calm', calm.g); for (const [k2, v] of Object.entries(props)) snap('prop-' + k2, v.g); snap('logo-drawn', lg); snap('hand-with-marker', handArt);
    return out;
  };

  /* ---------- renderer ---------- */
  const lens = new Map();
  window.renderAt = async function renderAt(t) {
    turb.setAttribute('seed', String(1 + Math.floor(t * 8) % 7));
    // camera
    let cs = 1, cy = 0;
    for (let i = 0; i < cam.length - 1; i++) { const [t0, s0, y0] = cam[i], [t1, s1, y1] = cam[i + 1]; if (t >= t0 && t <= t1) { const kk = ease(seg(t, t0, t1)); cs = lerp(s0, s1, kk); cy = lerp(y0, y1, kk); } }
    world.setAttribute('transform', `translate(540 ${1000 + cy}) scale(${cs}) translate(-540 -1000)`);
    // strokes and lettering
    for (const s of strokes) {
      const k2 = seg(t, s.t0, s.t0 + s.dur);
      if (s.el) { s.el.style.strokeDasharray = `${s.len} ${s.len}`; s.el.style.strokeDashoffset = String(s.len * (1 - k2)); s.el.style.visibility = k2 <= 0 ? 'hidden' : 'visible'; }
      else s.textRect.setAttribute('width', String((s.bb.width + 20) * k2));
    }
    for (const d of dabs) { const k2 = outBack(seg(t, d.t, d.t + d.d)); d.el.style.opacity = String(clamp(seg(t, d.t, d.t + d.d) * 1.5)); d.el.style.transformBox = 'fill-box'; d.el.style.transformOrigin = 'center'; d.el.style.transform = `scale(${t < d.t ? 0.6 : lerp(0.6, 1, k2)})`; }
    // group animation
    for (const a of anims) {
      const K = a.keys; let v = K[0][1];
      if (t >= K[K.length - 1][0]) v = K[K.length - 1][1];
      else for (let i = 0; i < K.length - 1; i++) if (t >= K[i][0] && t < K[i + 1][0]) { const kk = ease(seg(t, K[i][0], K[i + 1][0])); const A = K[i][1], B = K[i + 1][1]; v = {}; for (const key of new Set([...Object.keys(A), ...Object.keys(B)])) v[key] = lerp(A[key] ?? (key === 's' || key === 'o' ? 1 : 0), B[key] ?? (key === 's' || key === 'o' ? 1 : 0), kk); break; }
      const x = v.x ?? 0, y = v.y ?? 0, r = v.r ?? 0, s = v.s ?? 1;
      a.el.setAttribute('transform', `translate(${x} ${y}) translate(${a.cx} ${a.cy}) rotate(${r}) scale(${s}) translate(${-a.cx} ${-a.cy})`);
      a.el.style.opacity = String(v.o ?? 1);
    }
    // logo square → phone frame
    const m = ease(seg(t, morphT[0], morphT[1]));
    phoneFrame.style.opacity = t < 13.92 ? '0' : '1';
    phoneFrame.setAttribute('x', lerp(L.x, PH.x, m)); phoneFrame.setAttribute('y', lerp(L.y, PH.y, m)); phoneFrame.setAttribute('width', lerp(L.s, PH.w, m)); phoneFrame.setAttribute('height', lerp(L.s, PH.h, m)); phoneFrame.setAttribute('rx', lerp(46, PH.r, m));
    phoneFrame.setAttribute('stroke', m < 0.5 ? FOREST : INK); phoneFrame.setAttribute('stroke-width', lerp(9, 7, m));
    logoFill.style.visibility = t >= 13.95 ? 'hidden' : 'visible';
    screenG.style.opacity = String(seg(t, morphT[1] - 0.1, morphT[1] + 0.05));
    // screen items: reveal real UI behind a jagged “colouring-in” edge, sketch fades once revealed
    items.forEach((it, i) => {
      const next = items[i + 1];
      const vis = t >= it.rev[0] - 0.01 && (!next || t < next.rev[0] + 0.5);
      const p = seg(t, it.rev[0], it.rev[1]);
      const yEdge = SCR.y + (SCR.h + 60) * ease(p);
      const pts = []; for (let x = 0; x <= 24; x++) { const px = SCR.x + (SCR.w * x) / 24; pts.push(`${px},${yEdge + Math.sin(x * 1.9 + i) * 16}`); }
      it.poly.setAttribute('points', `${SCR.x},${SCR.y - 10} ${SCR.x + SCR.w},${SCR.y - 10} ${pts.reverse().join(' ')}`);
      const idx = Math.min(it.list.length - 1, Math.max(0, Math.floor((t - it.rev[1]) / it.frameEvery) + 1));
      it.list.forEach((im, j) => { im.style.opacity = vis && (it.list.length === 1 || j === (p < 1 ? 0 : idx)) ? '1' : '0'; });
      it.tg.style.opacity = String(t < it.rev[0] ? 1 : 1 - seg(t, it.rev[0] + 0.15, it.rev[1] + 0.1));
    });
    // hide each finished UI while the next sketch is being drawn (white page)
    items.forEach((it, i) => { const next = items[i + 1]; if (next) { const sketchStart = next.sketchStart ??= Math.min(...strokes.filter((s) => s.el && next.tg.contains(s.el)).map((s) => s.t0)); if (t >= sketchStart - 0.12) it.list.forEach((im) => { im.style.opacity = String(1 - seg(t, sketchStart - 0.12, sketchStart)); }); } });
    // the hand: pen tip on the active stroke; lifts between strokes; leaves when idle
    const paths = [...strokes.filter((s) => s.el && s.el.closest('#root') && !s.noHand), ...moves];
    let pos = null, lift = 0;
    const tipAt = (s, k2) => { if (s.el) { const pt = s.el.getPointAtLength(s.len * k2); const ctm = s.el.getCTM(); const q = new DOMPoint(pt.x, pt.y).matrixTransform(ctm); return { x: q.x, y: q.y }; } return s.at(k2); };
    const activeList = paths.filter((s) => t >= s.t0 && t <= s.t0 + s.dur && !(s.el && isOutsideVisible(s.el)));
    if (activeList.length) { const s = activeList[0]; pos = tipAt(s, seg(t, s.t0, s.t0 + s.dur)); }
    else {
      const prev = paths.filter((s) => s.t0 + s.dur < t && !(s.el && isOutsideVisible(s.el))).sort((a, b) => b.t0 + b.dur - (a.t0 + a.dur))[0];
      const next = paths.filter((s) => s.t0 > t && !(s.el && isOutsideVisible(s.el))).sort((a, b) => a.t0 - b.t0)[0];
      const pe = prev ? prev.t0 + prev.dur : -9, ns = next ? next.t0 : 1e9;
      const a = prev ? tipAt(prev, 1) : REST, b = next ? tipAt(next, 0) : REST;
      if (ns - pe < 0.9) { const kk = ease(seg(t, pe, ns)); pos = { x: lerp(a.x, b.x, kk), y: lerp(a.y, b.y, kk) }; lift = Math.sin(kk * Math.PI); }
      else if (t - pe < 0.4) { const kk = ease(seg(t, pe, pe + 0.4)); pos = { x: lerp(a.x, REST.x, kk), y: lerp(a.y, REST.y, kk) }; lift = 1; }
      else if (ns - t < 0.4) { const kk = ease(seg(t, ns - 0.4, ns)); pos = { x: lerp(REST.x, b.x, kk), y: lerp(REST.y, b.y, kk) }; lift = 1; }
      else pos = REST;
    }
    const tilt = -4 + (pos.x - 540) / 90;
    hand.setAttribute('transform', `translate(${pos.x} ${pos.y - lift * 16}) rotate(${tilt}) scale(${1 + lift * 0.04})`);
    hand.style.visibility = pos === REST ? 'hidden' : 'visible';
    // wait for screen images to be decoded
    await Promise.all([...document.querySelectorAll('image')].filter((im) => im.style.opacity === '1').map((im) => (im.__ready ||= new Promise((r) => { const i = new Image(); i.onload = r; i.onerror = r; i.src = im.getAttribute('href'); }))));
  };
  function isOutsideVisible(el) { // strokes inside a faded-out page never pull the hand
    for (let n = el.parentNode; n && n !== root; n = n.parentNode) if (n.style && n.style.opacity === '0') return true;
    return false;
  }

  await window.renderAt(0);
  __resolveReady({ W, H, duration: END, frames: Math.round(END * 30) });
})();

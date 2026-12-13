/* STUDORA product film — deterministic compositor.
 * Every frame is a pure function of time: window.renderAt(t) draws the frame for t seconds.
 * Formats: #film (1920×1080, real desktop UI) and #reel (1080×1920, real mobile UI).
 * UI imagery is captured from the real app by capture.mjs; nothing here is mocked. */
(() => {
  const P = new URLSearchParams(location.search);
  const FORMAT = location.hash.slice(1) || 'film';
  const CAPDIR = P.get('cap') || '../cap';
  const REEL = FORMAT === 'reel';
  const W = REEL ? 1080 : 1920, H = REEL ? 1920 : 1080;
  const BAR = 2.4; // 100 BPM, 4/4

  /* ---------------- maths ---------------- */
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const lerp = (a, b, k) => a + (b - a) * k;
  const seg = (t, a, b) => clamp((t - a) / (b - a));
  const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2); // in-out cubic
  const outExpo = (k) => (k >= 1 ? 1 : 1 - Math.pow(2, -10 * k));
  const outCubic = (k) => 1 - Math.pow(1 - k, 3);
  const smooth = (k) => k * k * (3 - 2 * k);
  const rnd = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

  /* ---------------- stage ---------------- */
  const stage = document.getElementById('stage');
  stage.style.width = W + 'px'; stage.style.height = H + 'px';
  document.body.style.width = W + 'px'; document.body.style.height = H + 'px';
  const el = (tag, cls, parent = stage, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; parent.appendChild(e); return e; };
  el('div', 'abs', stage).id = 'light'; document.getElementById('light').className = 'abs';

  /* ---------------- device ---------------- */
  const D = REEL
    ? { cssW: 390, dpr: 3, dispW: 640, dispH: 1385, bar: 0, pad: 14 }
    : { cssW: 1600, dpr: 2, dispW: 1280, dispH: 800, bar: 34, pad: 0 };
  D.k = D.dispW / D.cssW;                       // UI css px → display px
  D.outW = D.dispW + D.pad * 2; D.outH = D.dispH + D.bar + D.pad * 2;
  D.baseX = (W - D.outW) / 2; D.baseY = REEL ? 372 : 214;
  const shot = el('div', 'shot');
  const frame = el('div', REEL ? 'phone' : 'window', shot);
  frame.style.width = (REEL ? D.dispW : D.dispW) + 'px';
  if (!REEL) el('div', 'bar', frame, '<i></i><i></i><i></i>');
  const screen = el('div', REEL ? 'screen' : '', frame);
  screen.style.cssText += `position:relative;width:${D.dispW}px;height:${D.dispH}px;overflow:hidden;background:#fff`;
  if (REEL) el('div', 'island', screen);
  const mkCanvas = () => { const c = el('canvas', 'layer', screen); c.width = Math.round(D.dispW * (REEL ? 1170 / 640 : 2)); c.height = Math.round(c.width * D.dispH / D.dispW); c.style.width = D.dispW + 'px'; c.style.height = D.dispH + 'px'; c.style.top = '0'; return c; };
  const cB = mkCanvas(), cA = mkCanvas();
  const cursor = el('div', REEL ? 'touch' : 'cursor', screen, REEL ? '' : `<svg viewBox="0 0 26 26" width="26" height="26"><path d="M5 3l15 9.2-6.6 1.3 3.9 7.6-3 1.5-3.9-7.7L5 19.4z" fill="#111" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>`);
  const ring = el('div', 'ring', screen);

  /* ---------------- captions ---------------- */
  const capFade = el('div', 'abs', stage); capFade.id = 'capFade';
  capFade.style.height = (REEL ? 360 : 200) + 'px';
  capFade.style.background = 'linear-gradient(#F7F9F7 0%, #F7F9F7 62%, rgba(247,249,247,0) 100%)';
  const capLayer = el('div', 'abs', stage); capLayer.style.inset = '0';

  /* ---------------- bitmaps ---------------- */
  const cache = new Map(); const order = [];
  function load(name) {
    if (cache.has(name)) return cache.get(name);
    const p = new Promise((res, rej) => { const img = new Image(); img.onload = () => createImageBitmap(img).then(res, rej); img.onerror = () => rej(new Error('missing ' + name)); img.src = `${CAPDIR}/${REEL ? 'mobile' : 'desktop'}/${name}.png`; });
    cache.set(name, p); order.push(name);
    while (order.length > 14) { const old = order.shift(); cache.get(old)?.then((b) => b.close?.()); cache.delete(old); }
    return p;
  }
  async function paint(c, name, sy = 0) {
    const bmp = await load(name);
    const g = c.getContext('2d');
    const sw = bmp.width, sh = Math.round(sw * c.height / c.width);
    const maxY = Math.max(0, bmp.height - sh);
    g.imageSmoothingQuality = 'high';
    g.clearRect(0, 0, c.width, c.height);
    g.drawImage(bmp, 0, clamp(sy * D.dpr, 0, maxY), sw, sh, 0, 0, c.width, c.height);
  }

  /* ---------------- timeline data ---------------- */
  const seq = (prefix, n, from, to) => (t) => `${prefix}-${String(Math.min(n - 1, Math.max(0, Math.floor((t - from) / ((to - from) / n))))).padStart(prefix === 'type' ? 3 : 2, '0')}`;
  // content segments: {from, to, img: string | (t)=>string, pan:[sy0, sy1, panFrom, panTo], tr:{type, dur}}
  const FILM = {
    end: 87.6,
    windowIn: [7.2, 8.7], windowOut: [75.4, 76.9],
    segs: [
      { from: 7.2, to: 16.6, img: 'overview' },
      { from: 16.6, to: 17.7, img: 'tasks-before', tr: { type: 'fade', dur: 0.3 } },
      { from: 17.7, to: 21.75, img: seq('type', 29, 17.75, 21.35), tr: { type: 'fade', dur: 0.18 } },
      { from: 21.75, to: 23.6, img: 'tasks-added', tr: { type: 'fade', dur: 0.15 } },
      { from: 23.6, to: 26.6, img: 'calendar', tr: { type: 'push', dur: 0.6 } },
      { from: 26.6, to: 28.8, img: 'planner', tr: { type: 'push', dur: 0.6 } },
      { from: 28.8, to: 30.5, img: 'focus-idle', tr: { type: 'push', dur: 0.6 } },
      { from: 30.5, to: 31.75, img: 'focus-selected', tr: { type: 'fade', dur: 0.12 } },
      { from: 31.75, to: 40.8, img: (t) => `tick-${String(Math.min(17, Math.floor((t - 31.75) / 0.5))).padStart(2, '0')}`, tr: { type: 'fade', dur: 0.1 } },
      { from: 40.8, to: 46.8, img: 'analytics-tall', pan: [0, 760, 42.0, 46.4], tr: { type: 'push', dur: 0.6 } },
      { from: 46.8, to: 52.8, img: 'insights-tall', pan: [0, 440, 47.6, 52.4], tr: { type: 'fade', dur: 0.5 } },
      { from: 52.8, to: 54.95, img: 'habits-before', tr: { type: 'push', dur: 0.6 } },
      { from: 54.95, to: 57.6, img: 'habits-after', tr: { type: 'fade', dur: 0.1 } },
      { from: 57.6, to: 60.6, img: 'vision', tr: { type: 'push', dur: 0.6 } },
      { from: 60.6, to: 64.8, img: 'board-tall', pan: [0, 300, 61.2, 64.6], tr: { type: 'fade', dur: 0.5 } },
      ...['forest', 'midnight', 'coquette', 'aurora', 'cloudnine', 'champagne', 'bloom', 'emerald', 'forest'].map((th, i) => ({
        from: 64.8 + (i === 0 ? 0 : 1.2 * i), to: i === 8 ? 77.0 : 64.8 + 1.2 * (i + 1), img: `theme-${th}`, tr: i === 0 ? { type: 'push', dur: 0.6 } : { type: 'iris', dur: 0.6 },
      })),
    ],
    cam: [
      [7.2, 1, 640, 417], [8.7, 1, 640, 417], [14.2, 1.12, 600, 330], [15.6, 1.04, 520, 360], [16.6, 1, 640, 417],
      [17.6, 1, 640, 417], [18.6, 1.3, 640, 440], [21.2, 1.3, 640, 440], [21.9, 1, 640, 417],
      [23.6, 1, 640, 417], [26.4, 1.06, 760, 417], [27.2, 1.04, 700, 400], [28.6, 1.1, 700, 380], [29.3, 1, 640, 417],
      [32.0, 1, 640, 417], [35.4, 1.5, 574, 384], [38.6, 1.5, 574, 384], [40.4, 1, 640, 417],
      [48.0, 1, 640, 417], [51.6, 1.16, 640, 300], [52.9, 1, 640, 417],
      [53.4, 1, 640, 417], [55.6, 1.2, 900, 300], [57.3, 1, 640, 417],
      [58.0, 1, 640, 417], [60.4, 1.08, 640, 330], [61.0, 1, 640, 417],
      [65.4, 1, 640, 417], [75.2, 1.07, 640, 417], [77, 1.07, 640, 417],
    ],
    cursor: [
      { from: 12.8, to: 16.7, path: [[12.8, 1380, 940], [15.9, 119.5, 280]], click: 16.25 },
      { from: 16.7, to: 17.95, path: [[16.7, 119.5, 280], [17.3, 1470.9, 27.5]], click: 17.45 },
      { from: 20.9, to: 22.2, path: [[20.9, 1250, 760], [21.45, 988.3, 583.9]], click: 21.6 },
      { from: 28.9, to: 31.75, path: [[28.9, 900, 860], [30.15, 1330, 440.1], [31.4, 718, 649.1]], click: [30.35, 31.6] },
      { from: 53.0, to: 55.8, path: [[53.0, 1500, 820], [54.65, 1264.6, 356.4]], click: 54.85 },
    ],
    captions: [
      { from: 0.7, to: 3.5, text: 'Your life is full of things to do.', size: 76, y: 470, hero: true },
      { from: 3.9, to: 6.9, text: 'Bring everything into sync.', size: 76, y: 470, hero: true },
      { from: 8.3, to: 12.6, text: 'Meet STUDORA.', size: 58, y: 70, sub: 'One calm, free workspace for your studies, tasks and life.' },
      { from: 17.1, to: 23.2, text: 'Plan with clarity.', size: 58, y: 84 },
      { from: 23.8, to: 28.6, text: 'Stay on top of everything.', size: 58, y: 84 },
      { from: 32.4, to: 39.8, text: 'Turn intention into action.', size: 58, y: 84 },
      { from: 41.3, to: 46.6, text: 'See your progress.', size: 58, y: 84 },
      { from: 47.1, to: 52.6, text: 'Build consistency.', size: 58, y: 84 },
      { from: 53.3, to: 64.3, text: 'Habits, goals and the bigger picture.', size: 58, y: 84 },
      { from: 65.8, to: 74.8, text: 'Make it yours.', size: 58, y: 70, sub: '18 themes, light and dark.' },
    ],
    endAt: 76.6,
  };
  const REELT = {
    end: 46.8,
    windowIn: [4.5, 5.9], windowOut: [37.9, 39.3],
    segs: [
      { from: 4.5, to: 8.6, img: 'overview' },
      { from: 8.6, to: 9.1, img: 'tasks-before', tr: { type: 'fade', dur: 0.25 } },
      { from: 9.1, to: 12.45, img: seq('type', 29, 9.15, 12.2), tr: { type: 'fade', dur: 0.18 } },
      { from: 12.45, to: 14.4, img: 'tasks-added', tr: { type: 'fade', dur: 0.15 } },
      { from: 14.4, to: 15.35, img: 'focus-picked', tr: { type: 'push', dur: 0.55 } },
      { from: 15.35, to: 16.15, img: 'focus-selected', tr: { type: 'fade', dur: 0.3 } },
      { from: 16.15, to: 21.1, img: (t) => `tick-${String(Math.min(17, Math.floor((t - 16.15) / 0.5))).padStart(2, '0')}`, tr: { type: 'fade', dur: 0.1 } },
      { from: 21.1, to: 25.9, img: 'analytics-tall', pan: [0, 1150, 21.9, 25.6], tr: { type: 'push', dur: 0.55 } },
      { from: 25.9, to: 27.3, img: 'habits-before', tr: { type: 'push', dur: 0.55 } },
      { from: 27.3, to: 28.8, img: 'habits-after', tr: { type: 'fade', dur: 0.1 } },
      { from: 28.8, to: 33.6, img: 'board-tall', pan: [0, 760, 29.4, 33.3], tr: { type: 'push', dur: 0.55 } },
      ...['forest', 'midnight', 'coquette', 'champagne'].map((th, i) => ({ from: 33.6 + 1.2 * i, to: i === 3 ? 39.5 : 33.6 + 1.2 * (i + 1), img: `theme-${th}`, tr: i === 0 ? { type: 'push', dur: 0.55 } : { type: 'iris', dur: 0.55 } })),
    ],
    cam: [
      [4.5, 1, 334, 706], [5.9, 1, 334, 706], [8.4, 1.04, 334, 640], [9.0, 1, 334, 706],
      [9.6, 1.06, 334, 960], [12.1, 1.06, 334, 960], [12.8, 1, 334, 706],
      [16.4, 1, 334, 706], [18.6, 1.22, 334, 660], [20.4, 1.22, 334, 660], [21.2, 1, 334, 706],
      [26.0, 1, 334, 706], [27.4, 1.12, 420, 640], [28.6, 1, 334, 706],
      [34.0, 1, 334, 706], [38.6, 1.05, 334, 706],
    ],
    cursor: [
      { from: 8.5, to: 9.1, path: [[8.5, 360, 27], [8.6, 360, 27]], click: 8.75 },
      { from: 12.1, to: 12.55, path: [[12.1, 322.3, 807], [12.2, 322.3, 807]], click: 12.35 },
      { from: 14.75, to: 15.2, path: [[14.75, 195, 422], [14.8, 195, 422]], click: 14.95 },
      { from: 15.75, to: 16.2, path: [[15.75, 195, 683.1], [15.8, 195, 683.1]], click: 15.95 },
      { from: 26.75, to: 27.35, path: [[26.75, 346.3, 396.4], [26.8, 346.3, 396.4]], click: 27.15 },
    ],
    captions: [
      { from: 0.5, to: 2.4, text: 'Your life is full\nof things to do.', size: 82, y: 760, hero: true },
      { from: 2.7, to: 4.7, text: 'Bring everything\ninto sync.', size: 82, y: 760, hero: true },
      { from: 5.3, to: 8.4, text: 'Meet STUDORA.', size: 70, y: 150, sub: 'Your studies, tasks and life,\nin one calm workspace.' },
      { from: 9.0, to: 14.2, text: 'Plan with clarity.', size: 70, y: 190 },
      { from: 14.8, to: 20.8, text: 'Turn intention\ninto action.', size: 70, y: 150 },
      { from: 21.4, to: 25.6, text: 'See your progress.', size: 70, y: 190 },
      { from: 26.0, to: 28.6, text: 'Build consistency.', size: 70, y: 190 },
      { from: 29.1, to: 33.4, text: 'Your bigger picture.', size: 70, y: 190 },
      { from: 34.0, to: 37.9, text: 'Make it yours.', size: 70, y: 150, sub: '18 themes, light and dark.' },
    ],
    endAt: 38.6,
  };
  const TL = REEL ? REELT : FILM;

  /* Sound cues for the audio track (read by music.py through render.mjs). */
  const cues = [];
  for (const c of TL.cursor) for (const k of [].concat(c.click)) cues.push({ t: k, kind: 'click' });
  for (const s of TL.segs) if (s.tr?.type === 'push' || s.tr?.type === 'iris') cues.push({ t: s.from, kind: s.tr.type === 'iris' ? 'swish' : 'whoosh' });
  cues.push({ t: TL.windowIn[0], kind: 'rise' }, { t: TL.windowOut[0], kind: 'fall' });
  const typing = TL.segs.find((s) => typeof s.img === 'function' && s.img(s.from).startsWith('type'));
  if (typing) for (let i = 1; i < 29; i++) cues.push({ t: typing.from + 0.05 + i * ((typing.to - typing.from - 0.4) / 29), kind: 'key' });
  const tickSeg = TL.segs.find((s) => typeof s.img === 'function' && s.img(s.from).startsWith('tick'));
  for (let k = tickSeg.from + 1; k < tickSeg.to - 0.2; k += 1) cues.push({ t: k, kind: 'tick' });
  const added = TL.segs.find((s) => s.img === 'tasks-added'); cues.push({ t: added.from + 0.05, kind: 'chime' });
  const hab = TL.segs.find((s) => s.img === 'habits-after'); cues.push({ t: hab.from + 0.05, kind: 'chime' });
  cues.push({ t: TL.endAt + 0.5, kind: 'logo' });
  window.CUES = cues.sort((a, b) => a.t - b.t); window.DURATION = TL.end; window.BAR = BAR;

  /* ---------------- opening: scattered life → in sync ---------------- */
  const opening = el('div', 'abs', stage); opening.style.inset = '0';
  const LIFE = [['Assignments', '#2F6FB3'], ['Exams', '#C83B3B'], ['Deadlines', '#D9822B'], ['Habits', '#20B879'], ['Study plan', '#6D5BD0'], ['Goals', '#174D35'], ['Classes', '#3C8D93'], ['Budget', '#B8A12A'], ['Notes', '#C2477A'], ['Focus', '#20C982']];
  const chips = LIFE.map(([label, color], i) => { const c = el('div', 'chip', opening, `<b style="background:${color}"></b>${label}`); c.style.fontSize = (REEL ? 34 : 26) + 'px'; return c; });
  const chipHome = chips.map((_, i) => {
    // scattered positions avoiding the centre text band
    const ang = (i / chips.length) * Math.PI * 2 + rnd(i) * 0.5;
    const rx = REEL ? 380 : 760, ry = REEL ? 640 : 360;
    let x = W / 2 + Math.cos(ang) * rx * (0.75 + rnd(i + 9) * 0.25), y = H / 2 + Math.sin(ang) * ry * (0.75 + rnd(i + 3) * 0.25);
    // keep the headline band clear (the text sits on the vertical centre line)
    const cy = REEL ? 808 : 510, band = REEL ? 230 : 120;
    if (Math.abs(y - cy) < band) y = cy + Math.sign(y - cy || 1) * (band + 30 + rnd(i + 21) * 40);
    return [x, y];
  });

  /* ---------------- end card ---------------- */
  const end = el('div', 'abs', stage); end.id = 'endcard';
  const logoSize = REEL ? 168 : 120;
  end.innerHTML = `
    <svg id="mark" width="${logoSize}" height="${logoSize}" viewBox="0 0 64 64">
      <rect width="64" height="64" rx="15" fill="#174D35"/>
      <path id="a1" d="M44.5 25.5A14 14 0 0 0 19 27" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" pathLength="1" stroke-dasharray="1" />
      <path id="a2" d="M19.5 38.5A14 14 0 0 0 45 37" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" pathLength="1" stroke-dasharray="1" />
      <circle id="d1" cx="45" cy="25.5" r="4" fill="#20C982"/><circle id="d2" cx="19" cy="38.5" r="4" fill="#20C982"/>
    </svg>
    <div id="wm" class="word" style="font-size:${REEL ? 64 : 44}px;margin-top:${REEL ? 54 : 40}px">STUDORA</div>
    <div id="tg" class="tag" style="font-size:${REEL ? 76 : 64}px;margin-top:${REEL ? 30 : 22}px">Your Life, In Sync.</div>
    <div id="mc" class="tag" style="font-size:${REEL ? 40 : 30}px;font-weight:500;color:#174D35;margin-top:${REEL ? 44 : 34}px;letter-spacing:-0.015em">Make every day count.</div>
    <div id="fn" class="fine" style="font-size:${REEL ? 30 : 20}px;margin-top:${REEL ? 120 : 70}px">Free<span class="dot"></span>Private by design<span class="dot"></span>Works offline</div>`;
  const $ = (id) => document.getElementById(id);

  /* ---------------- helpers ---------------- */
  function camAt(t) {
    const K = TL.cam;
    if (t <= K[0][0]) return K[0];
    for (let i = 0; i < K.length - 1; i++) {
      const [t0, s0, x0, y0] = K[i], [t1, s1, x1, y1] = K[i + 1];
      if (t <= t1) { const k = ease(seg(t, t0, t1)); return [t, lerp(s0, s1, k), lerp(x0, x1, k), lerp(y0, y1, k)]; }
    }
    return K[K.length - 1];
  }
  function cursorAt(t) {
    for (const c of TL.cursor) {
      if (t < c.from || t > c.to) continue;
      const p = c.path;
      let x = p[0][1], y = p[0][2];
      for (let i = 0; i < p.length - 1; i++) {
        const [t0, x0, y0] = p[i], [t1, x1, y1] = p[i + 1];
        if (t >= t0) { const k = ease(seg(t, t0, t1)); x = lerp(x0, x1, k); y = lerp(y0, y1, k) - Math.sin(k * Math.PI) * 40; }
      }
      const fade = Math.min(seg(t, c.from, c.from + 0.25), 1 - seg(t, c.to - 0.25, c.to));
      const clicks = [].concat(c.click);
      let press = 0, ringK = -1;
      for (const ck of clicks) { if (Math.abs(t - ck) < 0.09) press = 1 - Math.abs(t - ck) / 0.09; if (t >= ck && t < ck + 0.45) ringK = (t - ck) / 0.45; }
      return { x, y, fade, press, ringK };
    }
    return null;
  }
  function segAt(t) { const S = TL.segs; let i = S.findIndex((s) => t >= s.from && t < s.to); if (i < 0) i = t < S[0].from ? 0 : S.length - 1; return i; }
  const imgOf = (s, t) => (typeof s.img === 'function' ? s.img(t) : s.img);
  const panOf = (s, t) => (s.pan ? lerp(s.pan[0], s.pan[1], ease(seg(t, s.pan[2], s.pan[3]))) : 0);

  function words(text) { return text.split('\n').map((line) => line.split(' ').map((w) => `<span class="w">${w}</span>`).join(' ')).join('<br>'); }
  const capEls = TL.captions.map((c) => {
    const e = el('div', 'cap', capLayer, words(c.text)); e.style.fontSize = c.size + 'px'; e.style.top = c.y + 'px';
    if (c.hero) e.style.color = '#17231C';
    let s = null; if (c.sub) { s = el('div', 'sub', capLayer, c.sub.replace('\n', '<br>')); s.style.fontSize = Math.round(c.size * (REEL ? 0.44 : 0.42)) + 'px'; s.style.top = (c.y + c.size * (c.text.includes('\n') ? 2.3 : 1.28)) + 'px'; s.style.lineHeight = '1.35'; }
    return { c, e, s, ws: [...e.querySelectorAll('.w')] };
  });

  /* ---------------- render ---------------- */
  window.renderAt = async function renderAt(t) {
    // Opening
    const op = 1 - seg(t, TL.windowIn[0] - 0.4, TL.windowIn[0] + 0.3);
    opening.style.opacity = op; opening.style.display = op <= 0 ? 'none' : '';
    if (op > 0) {
      const conv = REEL ? ease(seg(t, 2.2, 3.4)) : ease(seg(t, 3.3, 4.7));
      chips.forEach((c, i) => {
        const [hx, hy] = chipHome[i];
        const drift = 1 - conv;
        const dx = Math.sin(t * 0.6 + i * 1.7) * 14 * drift, dy = Math.cos(t * 0.5 + i * 2.3) * 10 * drift;
        // in sync: chips settle into one tidy row (two rows on the reel) under the text, then fade
        const cols = REEL ? 5 : 10, row = Math.floor(i / cols), col = i % cols;
        const rowW = REEL ? 1000 : 1700;
        const tx = W / 2 - rowW / 2 + (col + 0.5) * (rowW / cols), ty = (REEL ? 1040 : 640) + row * 82;
        const appear = outCubic(seg(t, 0.15 + i * 0.07, 0.75 + i * 0.07));
        const x = lerp(hx, tx, conv) + dx, y = lerp(hy, ty, conv) + dy + (1 - appear) * 30;
        c.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) rotate(${(rnd(i + 5) - 0.5) * 10 * drift}deg) scale(${lerp(1, 0.92, conv)})`;
        c.style.opacity = appear * (1 - seg(t, REEL ? 3.9 : 5.6, REEL ? 4.6 : 6.6));
      });
    }

    // Device: enter / exit + camera
    const [i0, i1] = TL.windowIn, [o0, o1] = TL.windowOut;
    const enter = outExpo(seg(t, i0, i1)), exit = ease(seg(t, o0, o1));
    const vis = t >= i0 - 0.05 && t <= o1 + 0.05;
    shot.style.display = vis ? '' : 'none';
    if (vis) {
      const [, s, px, py] = camAt(t);
      const sc = s * lerp(0.9, 1, enter) * lerp(1, 0.94, exit);
      // Focus point drifts toward frame centre as the camera pushes in.
      const kk = clamp((s - 1) / 0.5);
      const qx = lerp(D.baseX + px, W / 2, kk), qy = lerp(D.baseY + py, REEL ? 1180 : 600, kk);
      const tx = qx - px * sc, ty = qy - py * sc + (1 - enter) * (REEL ? 520 : 380) - exit * 60;
      shot.style.transform = `translate(${tx}px, ${ty}px) scale(${sc})`;
      shot.style.opacity = Math.min(enter * 1.4, 1) * (1 - exit);

      // Content
      const i = segAt(t), S = TL.segs[i];
      const lt = t - S.from;
      const tr = S.tr && i > 0 && lt < S.tr.dur ? S.tr : null;
      const pA = paint(cA, imgOf(S, t), panOf(S, t));
      let pB = Promise.resolve();
      if (tr) { const P0 = TL.segs[i - 1]; pB = paint(cB, imgOf(P0, S.from - 0.001), panOf(P0, S.from - 0.001)); }
      await Promise.all([pA, pB]);
      cB.style.display = tr ? '' : 'none';
      cA.style.transform = ''; cB.style.transform = ''; cA.style.opacity = 1; cB.style.opacity = 1; cA.style.clipPath = ''; cA.style.filter = ''; cB.style.filter = '';
      if (tr) {
        const k = ease(lt / tr.dur);
        if (tr.type === 'fade') cA.style.opacity = k;
        if (tr.type === 'push') { // new screen slides in from the right, the old one eases left and dims
          cA.style.transform = `translateX(${(1 - k) * D.dispW * 0.35}px)`; cA.style.opacity = k;
          cB.style.transform = `translateX(${-k * D.dispW * 0.12}px)`; cB.style.opacity = 1 - k * 0.9;
        }
        if (tr.type === 'iris') { // UI-led reveal: the new theme spreads from the theme toggle corner
          const r = smooth(lt / tr.dur) * Math.hypot(D.dispW, D.dispH) * 1.05; // even spread: no light/dark flash
          cA.style.clipPath = `circle(${r}px at ${D.dispW - (REEL ? 70 : 110)}px ${REEL ? 40 : 20}px)`;
        }
      }
      // Cursor / touch
      const cu = cursorAt(t);
      cursor.style.display = cu ? '' : 'none'; ring.style.display = cu && cu.ringK >= 0 ? '' : 'none';
      if (cu) {
        const x = cu.x * D.k, y = cu.y * D.k;
        cursor.style.left = x + 'px'; cursor.style.top = y + 'px'; cursor.style.opacity = cu.fade;
        cursor.style.transform = REEL ? `scale(${lerp(0.8, 1.15, cu.press)})` : `scale(${1 - cu.press * 0.12})`;
        if (REEL) cursor.style.opacity = cu.fade * (0.35 + cu.press * 0.65);
        if (cu.ringK >= 0) { const r = lerp(10, REEL ? 46 : 34, outCubic(cu.ringK)); ring.style.left = x - r + 'px'; ring.style.top = y - r + 'px'; ring.style.width = ring.style.height = r * 2 + 'px'; ring.style.opacity = 1 - cu.ringK; }
      }
    }

    // Captions (word-by-word rise with a soft unblur; quick fade out)
    let topVisible = 0;
    for (const { c, e, s, ws } of capEls) {
      const on = t >= c.from - 0.05 && t <= c.to + 0.05;
      e.style.display = on ? '' : 'none'; if (s) s.style.display = on ? '' : 'none';
      if (!on) continue;
      const out = seg(t, c.to - 0.45, c.to);
      ws.forEach((w, j) => {
        const k = outCubic(seg(t, c.from + j * 0.07, c.from + j * 0.07 + 0.55));
        w.style.opacity = k * (1 - out); w.style.transform = `translateY(${(1 - k) * 22 - out * 8}px)`; w.style.filter = `blur(${(1 - k) * 6}px)`;
      });
      if (s) { const k = outCubic(seg(t, c.from + 0.45, c.from + 1.0)); s.style.opacity = k * (1 - out); s.style.transform = `translateY(${(1 - k) * 12}px)`; }
      if (!c.hero) topVisible = Math.max(topVisible, 1 - out);
    }
    capFade.style.opacity = vis ? 1 : 0;

    // End card
    const e0 = TL.endAt;
    end.style.display = t >= e0 ? 'flex' : 'none';
    if (t >= e0) {
      const m = outExpo(seg(t, e0, e0 + 1.1));
      $('mark').style.transform = `scale(${lerp(0.7, 1, m)})`; $('mark').style.opacity = m;
      $('a1').style.strokeDashoffset = 1 - ease(seg(t, e0 + 0.2, e0 + 1.2)); $('a2').style.strokeDashoffset = 1 - ease(seg(t, e0 + 0.35, e0 + 1.35));
      for (const [id, a] of [['d1', e0 + 1.05], ['d2', e0 + 1.2]]) { const k = outCubic(seg(t, a, a + 0.35)); $(id).setAttribute('r', String(4 * k)); }
      const show = (id, a, d = 0.7, y = 14) => { const k = outCubic(seg(t, a, a + d)); $(id).style.opacity = k; $(id).style.transform = `translateY(${(1 - k) * y}px)`; $(id).style.filter = `blur(${(1 - k) * 4}px)`; };
      show('wm', e0 + 1.2); show('tg', e0 + 2.0); show('mc', e0 + 3.6); show('fn', e0 + 4.6, 0.9, 8);
      $('wm').style.letterSpacing = `${lerp(0.5, 0.24, outCubic(seg(t, e0 + 1.2, e0 + 2.4)))}em`;
      end.style.opacity = 1 - seg(t, TL.end - 1.0, TL.end - 0.1);
    }
  };

  window.ready = (async () => { await document.fonts.load(`600 40px Inter`); await document.fonts.ready; await window.renderAt(0); return { W, H, duration: TL.end, frames: Math.round(TL.end * 30) }; })();
})();

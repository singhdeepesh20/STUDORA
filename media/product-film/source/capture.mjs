// Captures real STUDORA screens (built-in demo workspace, no personal data) for the product film.
// Usage: node capture.mjs <outDir> <desktop|mobile>   (needs the dev server on :5174 and Chrome/Brave on :9333)
import { writeFileSync, mkdirSync } from 'node:fs';
const [out, mode = 'desktop'] = process.argv.slice(2);
const dir = `${out}/${mode}`; mkdirSync(dir, { recursive: true });
const MOBILE = mode === 'mobile';
const VW = MOBILE ? 390 : 1600, VH = MOBILE ? 844 : 1000, DPR = MOBILE ? 3 : 2;
const BASE = 'http://localhost:5174';

const list = await (await fetch('http://127.0.0.1:9333/json/list')).json();
const ws = new WebSocket(list.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r));
let id = 0; const pending = new Map(); const errors = [];
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description?.slice(0, 200)); });
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => (await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })).result?.result?.value;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const meta = {};
const viewport = (h = VH) => send('Emulation.setDeviceMetricsOverride', { width: VW, height: h, deviceScaleFactor: DPR, mobile: MOBILE });
const shot = async (name, extra = {}) => {
  const r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  writeFileSync(`${dir}/${name}.png`, Buffer.from(r.result.data, 'base64'));
  const size = await ev(`({ w: innerWidth, h: innerHeight })`);
  meta[name] = { ...size, dpr: DPR, ...extra };
};
const rect = (js) => ev(`(()=>{ const el=${js}; if(!el) return null; const r=el.getBoundingClientRect(); return { x: r.x + r.width/2, y: r.y + r.height/2, w: r.width, h: r.height }; })()`);
const clickAt = async (p) => { await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: p.x, y: p.y }); await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: p.x, y: p.y, button: 'left', clickCount: 1 }); await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: p.x, y: p.y, button: 'left', clickCount: 1 }); };
const setTheme = (mode2, themeId) => ev(`localStorage.setItem('studyline:prefs', JSON.stringify({ theme: '${mode2}', ${mode2 === 'dark' ? 'darkTheme' : 'lightTheme'}: '${themeId}', intensity: 'balanced' }))`);
const spa = async (p, ms = 1700) => { p = p + (p.includes('?') ? '&' : '?') + 'shot'; await ev(`history.pushState({}, '', '${p}'); dispatchEvent(new PopStateEvent('popstate')); window.scrollTo(0,0)`); await wait(ms); };
const hideCaret = () => ev(`(()=>{ if(!document.getElementById('__cap')){ const s=document.createElement('style'); s.id='__cap'; s.textContent='*{caret-color:transparent!important} ::-webkit-scrollbar{display:none}'; document.head.appendChild(s);} })()`);
// Only visible elements (the desktop and mobile headers both exist in the DOM).
const B = (re, scope = 'document') => `[...(${scope}).querySelectorAll('button,a')].find(b=>b.getClientRects().length && ${re}.test(b.textContent.trim()))`;

await send('Runtime.enable'); await send('Page.enable');
await viewport();
await send('Page.navigate', { url: `${BASE}/manifest.webmanifest` }); await wait(300);
await ev(`sessionStorage.clear(); localStorage.removeItem('studora:timer:demo')`);
await setTheme('light', 'forest');
await send('Page.navigate', { url: `${BASE}/?demo&shot` }); await wait(2600); await hideCaret();

// 1. Overview (viewport + tall for panning)
await shot('overview', { nav: { tasks: await rect(`[...document.querySelectorAll('nav a')].find(a=>a.textContent.trim()==='Tasks')`), focus: await rect(`[...document.querySelectorAll('nav a')].find(a=>a.textContent.trim()==='Focus Room' || a.textContent.trim()==='Focus')`) } });
await viewport(MOBILE ? 2000 : 1500); await wait(600); await shot('overview-tall'); await viewport(); await wait(300);

// 2. Quick add: real typing, real natural-language parsing
await spa('/tasks');
await shot('tasks-before', { add: await rect(MOBILE ? `[...document.querySelectorAll('header button')].find(b=>b.getAttribute('aria-label')==='New task' || /New task/.test(b.textContent))` : B('/^New task/', "document.querySelector('header')")) });
const add = await rect(MOBILE ? `[...document.querySelectorAll('header button')].find(b=>b.getClientRects().length && b.getAttribute('aria-label')==='New task')` : B('/^New task/', "document.querySelector('header')"));
await clickAt(add); await wait(700); await hideCaret();
const phrase = 'Revise DBMS normalization tomorrow at 5 PM !high 90 min';
const typed = [];
for (let i = 0; i <= phrase.length; i++) {
  if (i > 0) await send('Input.insertText', { text: phrase[i - 1] });
  if (i % 2 === 0 || i === phrase.length) { await wait(i === phrase.length ? 500 : 90); const n = `type-${String(typed.length).padStart(3, '0')}`; await shot(n); typed.push(n); }
}
meta.typing = { frames: typed, submit: await rect(B('/^Add task/', "[...document.querySelectorAll('[role=dialog]')].pop()")) };
await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 }); await send('Input.dispatchKeyEvent', { type: 'char', text: '\r' }); await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
await wait(450); await shot('tasks-added');
await wait(3600); await shot('tasks-list');
if (!MOBILE) { await clickAt(await rect(B('/^Board$/'))); await wait(1200); await shot('tasks-board'); await clickAt(await rect(B('/^List$/'))); await wait(500); }

// 3. Calendar + planner
await spa('/calendar', 2000); await shot('calendar');
await spa('/plan', 2000); await shot('planner');
await spa('/my-day', 1800); await shot('myday');

// 4. Focus Room: select a real task, start, capture the real clock every 500 ms
await spa('/focus', 2000);
const opt = await rect(`[...document.querySelectorAll('[role=option] button')].find(b=>b.textContent.includes('calculus'))`);
await shot('focus-idle', { option: opt, start: await rect(B('/^Start$/')) });
if (opt) {
  // On phones the task list sits below the timer: scroll to it, tap, scroll back.
  await ev(`[...document.querySelectorAll('[role=option] button')].find(b=>b.textContent.includes('calculus'))?.scrollIntoView({block:'center'})`); await wait(400);
  await clickAt(await rect(`[...document.querySelectorAll('[role=option] button')].find(b=>b.textContent.includes('calculus'))`)); await wait(400);
  if (MOBILE) { await shot('focus-picked'); await ev('window.scrollTo(0,0)'); }
  await wait(500);
}
await shot('focus-selected', { start: await rect(B('/^Start$/')) });
await clickAt(await rect(B('/^Start$/')));
const ticks = [];
const t0 = Date.now();
for (let k = 0; k < 18; k++) { while (Date.now() < t0 + 250 + k * 500) await wait(20); const n = `tick-${String(k).padStart(2, '0')}`; await shot(n); ticks.push(n); }
meta.ticks = ticks;
// Fully reset the timer (reload so no paused-timer pill follows into later shots).
await ev(`localStorage.removeItem('studora:timer:demo')`);
await send('Page.navigate', { url: `${BASE}/focus?shot` }); await wait(2000); await hideCaret();

// 5. Progress: analytics + focus insights (tall, for panning)
await viewport(MOBILE ? 2400 : 1900); await spa('/analytics', 2600); await shot('analytics-tall');
await spa('/focus?view=insights', 2600); await shot('insights-tall');
await viewport(); await wait(300);

// 6. Habits: a real check-in
await spa('/habits', 2000);
const today = await ev(`new Date().toLocaleDateString('en-US',{weekday:'long'})`);
const hcb = `[...document.querySelectorAll('[role=checkbox]')].find(c=>c.getAttribute('aria-label')==='Read 20 pages on ${today}')`;
await ev(`${hcb}?.scrollIntoView({block:'center'})`); await wait(400);
await shot('habits-before', { check: await rect(hcb) });
await clickAt(await rect(hcb)); await wait(900); await shot('habits-after');

// 7. Vision
await spa('/vision', 2200); await shot('vision');
const boardHref = await ev(`[...document.querySelectorAll('a[href^="/vision/boards/"]')][0]?.getAttribute('href')`);
await viewport(MOBILE ? 2000 : 1300); await spa(boardHref, 2400); await shot('board-tall'); await viewport(); await wait(300);

// 8. Theme montage: the same dashboard in real themes
const THEMES = [['light', 'forest'], ['dark', 'midnight'], ['light', 'coquette'], ['dark', 'aurora'], ['light', 'cloudnine'], ['light', 'champagne'], ['light', 'bloom'], ['dark', 'emerald']];
for (const [m, t] of THEMES) { await setTheme(m, t); await send('Page.navigate', { url: `${BASE}/?shot` }); await wait(2400); await hideCaret(); await shot(`theme-${t}`); }
await setTheme('light', 'forest');

writeFileSync(`${dir}/meta.json`, JSON.stringify(meta, null, 1));
console.log(mode, 'captured', Object.keys(meta).length, 'states', 'errors:', JSON.stringify(errors));
ws.close();

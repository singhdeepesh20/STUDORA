// Renders reel.html frame by frame through Chrome DevTools Protocol.
// node render.mjs <film|reel> <capDir> <outDir> [--stills t1,t2,...] [--from s --to s]
import { writeFileSync, mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const [format, capDir, outDir, ...rest] = process.argv.slice(2);
const opt = (k) => { const i = rest.indexOf(k); return i >= 0 ? rest[i + 1] : null; };
mkdirSync(outDir, { recursive: true });
const FPS = 30;
const list = await (await fetch('http://127.0.0.1:9333/json/list')).json();
const ws = new WebSocket(list.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r));
let id = 0; const pending = new Map(); const errors = [];
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description?.slice(0, 300));
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 300)); });
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description); return r.result?.result?.value; };
await send('Runtime.enable'); await send('Page.enable'); await send('Network.enable'); await send('Network.setCacheDisabled', { cacheDisabled: true });
const W = 1080, H = 1920;
await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
const here = new URL('.', import.meta.url);
const url = `${new URL("reel.html", here).href}?f=${format}&nocache=${Date.now()}&cap=${encodeURIComponent(pathToFileURL(capDir).href)}#${format}`;
await send('Page.navigate', { url }); await new Promise((r) => setTimeout(r, 1500));
const info = await ev('window.ready');
writeFileSync(`${outDir}/cues.json`, JSON.stringify({ duration: info.duration, cues: await ev('window.CUES') }, null, 1));
const grab = async (t, file, q = 92) => {
  await ev(`window.renderAt(${t}).then(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))))`);
  const r = await send('Page.captureScreenshot', { format: 'jpeg', quality: q, optimizeForSpeed: false });
  writeFileSync(file, Buffer.from(r.result.data, 'base64'));
};
const stills = opt('--stills');
if (stills) {
  const png = rest.includes('--png');
  for (const t of stills.split(',').map(Number)) {
    if (!png) { await grab(t, `${outDir}/still-${String(t).replace('.', '_')}.jpg`, 85); continue; }
    await ev(`window.renderAt(${t}).then(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))))`);
    const r = await send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(`${outDir}/still-${String(t).replace('.', '_')}.png`, Buffer.from(r.result.data, 'base64'));
  }
} else {
  const from = Number(opt('--from') ?? 0), to = Number(opt('--to') ?? info.duration);
  const n0 = Math.round(from * FPS), n1 = Math.round(to * FPS);
  const started = Date.now();
  for (let n = n0; n < n1; n++) {
    await grab(n / FPS, `${outDir}/f${String(n).padStart(5, '0')}.jpg`);
    if (n % 300 === 0) console.log(`${format} frame ${n}/${n1} (${((Date.now() - started) / 1000).toFixed(0)}s)`);
  }
}
console.log(JSON.stringify({ ...info, errors }));
ws.close();

import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

/**
 * Headless Edge/Chrome for the Banner and Specs card creators: opens a local HTML page (no server, no internet needed),
 * waits for window.__result, then returns a PNG (canvas data URL, or a screenshot of the reported box).
 * CARD_BROWSER = path to msedge.exe/chrome.exe (found by itself otherwise); CARD_RENDERER = browser | mock | off.
 */
export function findBrowser(): string | null {
  const env = process.env.CARD_BROWSER?.trim();
  if (env) return existsSync(env) ? env : null;
  const pf = process.env.ProgramFiles ?? 'C:\\Program Files', pf86 = process.env['ProgramFiles(x86)'] ?? 'C:\\Program Files (x86)', local = process.env.LOCALAPPDATA ?? '';
  const list = process.platform === 'win32'
    ? [join(pf86, 'Microsoft\\Edge\\Application\\msedge.exe'), join(pf, 'Microsoft\\Edge\\Application\\msedge.exe'),
       join(pf, 'Google\\Chrome\\Application\\chrome.exe'), join(pf86, 'Google\\Chrome\\Application\\chrome.exe'), local && join(local, 'Google\\Chrome\\Application\\chrome.exe')]
    : process.platform === 'darwin'
      ? ['/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
      : ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge'];
  return list.find((p) => p && existsSync(p)) || null;
}

export function cardRendererMode(): 'browser' | 'mock' | 'off' {
  const v = (process.env.CARD_RENDERER || '').toLowerCase();
  if (v === 'mock' || v === 'off') return v;
  return findBrowser() ? 'browser' : 'off';
}

export interface PageShot { png: Buffer; width: number; height: number; info: Record<string, unknown> }

/** Opens htmlFile in a fresh headless browser. mode 'canvas': window.__result.png is a data URL; 'element': screenshot of window.__result.rect. */
export async function renderPage(htmlFile: string, o: { mode: 'canvas' | 'element' | 'binary'; viewport?: { width: number; height: number }; scale?: number; timeoutMs?: number }): Promise<PageShot> {
  const exe = findBrowser();
  if (!exe) throw new Error('No Microsoft Edge or Google Chrome found for the Banner/Specs card creators (set CARD_BROWSER in .env)');
  const profile = await mkdtemp(join(tmpdir(), 'pulse-browser-'));
  const vp = o.viewport ?? { width: 1400, height: 900 };
  const child: ChildProcess = spawn(exe, ['--headless=new', '--edge-skip-compat-layer-relaunch', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--disable-extensions',
    '--hide-scrollbars', '--mute-audio', '--allow-file-access-from-files', `--user-data-dir=${profile}`, '--remote-debugging-port=0',
    `--window-size=${vp.width},${vp.height}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true });
  const deadline = Date.now() + (o.timeoutMs ?? 45_000);
  let ws: WebSocket | null = null;
  try {
    const browserWs = await new Promise<string>((ok, fail) => {
      let buf = '';
      const t = setTimeout(() => fail(new Error('The browser did not start within 20 s')), 20_000);
      child.stderr!.on('data', (d) => { buf += String(d); const m = buf.match(/DevTools listening on (ws:\/\/\S+)/); if (m) { clearTimeout(t); ok(m[1]); } });
      child.on('exit', (code) => { clearTimeout(t); fail(new Error(`The browser stopped at start (code ${code}): ${buf.slice(-300)}`)); });
    });
    const port = new URL(browserWs).port;
    let pageWs = '';
    for (let i = 0; i < 40 && !pageWs; i++) {
      const tabs: any[] = await fetch(`http://127.0.0.1:${port}/json/list`).then((r) => r.json()).catch(() => []);
      pageWs = tabs.find((t) => t.type === 'page')?.webSocketDebuggerUrl ?? '';
      if (!pageWs) await new Promise((r) => setTimeout(r, 250));
    }
    if (!pageWs) throw new Error('The browser opened no page');
    ws = new WebSocket(pageWs);
    await new Promise((ok, fail) => { ws!.onopen = ok; ws!.onerror = () => fail(new Error('Could not connect to the browser')); });
    let id = 0;
    const pending = new Map<number, (v: any) => void>(), errors: string[] = [];
    ws.onmessage = (m) => {
      const d = JSON.parse(String(m.data));
      if (d.id && pending.has(d.id)) { pending.get(d.id)!(d); pending.delete(d.id); }
      if (d.method === 'Runtime.exceptionThrown') errors.push(String(d.params.exceptionDetails?.exception?.description ?? d.params.exceptionDetails?.text).slice(0, 300));
    };
    const call = (method: string, params: Record<string, unknown> = {}) => new Promise<any>((ok, fail) => {
      const i = ++id; pending.set(i, (d) => (d.error ? fail(new Error(`${method}: ${d.error.message}`)) : ok(d.result)));
      ws!.send(JSON.stringify({ id: i, method, params }));
    });
    await call('Runtime.enable');
    await call('Page.enable');
    await call('Emulation.setDeviceMetricsOverride', { width: vp.width, height: vp.height, deviceScaleFactor: o.scale ?? 1, mobile: false });
    await call('Page.navigate', { url: pathToFileURL(htmlFile).href });
    let result: any = null;
    while (Date.now() < deadline) {
      const r = await call('Runtime.evaluate', { expression: 'window.__result ? JSON.stringify(window.__result) : ""', returnByValue: true });
      if (r?.result?.value) { result = JSON.parse(r.result.value); break; }
      await new Promise((res) => setTimeout(res, 200));
    }
    if (!result) throw new Error(`The card page did not finish in time${errors.length ? `: ${errors.join(' | ')}` : ''}`);
    if (!result.ok) throw new Error(`The card page failed: ${String(result.error).slice(0, 500)}`);
    if (o.mode === 'binary') {
      const match = /^data:(image\/(?:png|gif)|video\/mp4);base64,([A-Za-z0-9+/=]+)$/.exec(String(result.data));
      if (!match) throw new Error('Studio returned an invalid media file');
      const data = Buffer.from(match[2], 'base64');
      if (!data.length) throw new Error('Studio returned an empty media file');
      return { png: data, width: Number(result.width), height: Number(result.height), info: { width: result.width, height: result.height } };
    }
    const { png: dataUrl, rect, ...info } = result;
    if (o.mode === 'canvas') {
      const png = Buffer.from(String(dataUrl).replace(/^data:image\/png;base64,/, ''), 'base64');
      return { png, width: png.readUInt32BE(16), height: png.readUInt32BE(20), info };
    }
    const shot = await call('Page.captureScreenshot', { format: 'png', clip: { x: rect.x, y: rect.y, width: rect.width, height: rect.height, scale: 1 }, captureBeyondViewport: true });
    const png = Buffer.from(shot.data, 'base64');
    return { png, width: png.readUInt32BE(16), height: png.readUInt32BE(20), info };
  } finally {
    try { ws?.close(); } catch { /* closed */ }
    child.kill();
    await new Promise((r) => setTimeout(r, 300));
    await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {});
  }
}

// Medida reutilizable del lote K: datos de demostración, móvil 390×844 y red lenta.
// node mide-k.js [--out archivo.json] [--tareas 200]
// No usa datos reales. El Host es el de origin, como el teléfono por el proxy.
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), { spawn } = require('child_process');
const { libre } = require('./puerto-libre.js');

const HOST = 'demo.example.ts.net', ORIGIN = 'https://' + HOST;
const args = process.argv.slice(2), flag = (n, d) => { const i = args.indexOf(n); return i < 0 ? d : args[i + 1]; };
const N = +flag('--tareas', 200), OUT = flag('--out', '');
const RED = { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8, connectionType: 'cellular3g' };

function tareas(dir, n) {
  fs.mkdirSync(dir, { recursive: true });
  const zonas = ['active', 'waiting', 'parked', 'done'];
  for (let i = 1; i <= n; i++) {
    const st = zonas[i % 4], toca = i % 3 ? 'Me' : 'Claude';
    fs.writeFileSync(path.join(dir, `Demo ${String(i).padStart(3, '0')}.md`),
      `---\ntype: task\nstatus: ${st}\ntoca: ${toca}\npriority: ${i % 5 ? 'medium' : 'high'}\nnext: Paso de demostración ${i}\ncreated: 2026-12-01\n---\n# Demo ${String(i).padStart(3, '0')}\n\nNota sintética ${i}.\n`);
  }
}

function cpuMs(pid) {
  try {
    const s = fs.readFileSync(`/proc/${pid}/stat`, 'utf8').trim().split(' ');
    const ticks = +s[13] + +s[14];
    return ticks * 10; // USER_HZ 100
  } catch { return 0; }
}

function pide(port, ruta, host, extra = {}) {
  return new Promise((si, no) => {
    const t0 = process.hrtime.bigint();
    http.get({ port, host: '127.0.0.1', path: ruta, headers: { host, 'accept-encoding': 'gzip', ...extra } }, r => {
      const l = []; r.on('data', b => l.push(b));
      r.on('end', () => si({ c: r.statusCode, h: r.headers, b: Buffer.concat(l), ms: Number(process.hrtime.bigint() - t0) / 1e6 }));
    }).on('error', no);
  });
}

function camino(x) {
  x = String(x || '').replace(/^\.\//, '');
  if (!x || /^https?:/.test(x) || x.startsWith('data:')) return '';
  return x.startsWith('/') ? x : '/' + x;
}

function archivosPagina(html) {
  const u = new Set(['/']);
  for (const m of html.matchAll(/\b(?:href|src)="(?!https?:)([^"]+)"/g)) { const r = camino(m[1]); if (r) u.add(r); }
  for (const m of html.matchAll(/\bfrom\s*['"]\.\/([^'"]+)['"]/g)) u.add('/' + m[1]);
  return [...u];
}

async function sigue(port, host, vistos, cola) {
  while (cola.length) {
    const ruta = cola.shift(); if (vistos.has(ruta)) continue; vistos.set(ruta, true);
    const r = await pide(port, ruta, host); if (r.c !== 200) continue;
    const t = r.h['content-type'] || '', txt = r.h['content-encoding'] === 'gzip' ? require('zlib').gunzipSync(r.b).toString('utf8') : r.b.toString('utf8');
    if (/html|javascript|css/.test(t) || ruta === '/') {
      for (const m of txt.matchAll(/\b(?:href|src)="(?!https?:)([^"]+)"/g)) { const r = camino(m[1]); if (r) cola.push(r); }
      for (const m of txt.matchAll(/\bfrom\s*['"]\.\/([^'"]+)['"]/g)) cola.push('/' + m[1]);
      for (const m of txt.matchAll(/\bimport\s*\(\s*['"]\.\/([^'"]+)['"]/g)) cola.push('/' + m[1]);
      for (const m of txt.matchAll(/url\(([^)]+)\)/g)) { const r = camino(m[1].replace(/['"]/g, '')); if (r) cola.push(r); }
    }
  }
}

async function httpCarga(port, host, cache) {
  const t0 = Date.now(); let req = 0, bytes = 0;
  const html = await pide(port, '/', host, cache.html || {}); req++; bytes += html.b.length;
  const cola = [], vistos = new Map([['/', true]]);
  const txt = html.h['content-encoding'] === 'gzip' ? require('zlib').gunzipSync(html.b).toString('utf8') : html.b.toString('utf8');
  for (const r of archivosPagina(txt)) if (r !== '/') cola.push(r);
  while (cola.length) {
    const ruta = cola.shift(); if (vistos.has(ruta)) continue; vistos.set(ruta, true);
    const extra = cache.etags?.[ruta] ? { 'if-none-match': cache.etags[ruta] } : {};
    const r = await pide(port, ruta, host, extra); req++; bytes += r.b.length;
    if (r.h.etag) (cache.etags ||= {})[ruta] = r.h.etag;
    if (r.c !== 200) continue;
    const tipo = r.h['content-type'] || '';
    const body = r.h['content-encoding'] === 'gzip' ? require('zlib').gunzipSync(r.b).toString('utf8') : r.b.toString('utf8');
    if (/html|javascript|css/.test(tipo)) {
      for (const m of body.matchAll(/\b(?:href|src)="(?!https?:)([^"]+)"/g)) { const r = camino(m[1]); if (r) cola.push(r); }
      for (const m of body.matchAll(/\bfrom\s*['"]\.\/([^'"]+)['"]/g)) cola.push('/' + m[1]);
      for (const m of body.matchAll(/\bimport\s*\(\s*['"]\.\/([^'"]+)['"]/g)) cola.push('/' + m[1]);
    }
  }
  const st = await pide(port, '/api/state', host); req++; bytes += st.b.length;
  return { peticiones: req, bytes, ms: Date.now() - t0, etags: cache.etags };
}

function proxy(dest, puerto) {
  const s = http.createServer((q, r) => {
    const h = { ...q.headers, host: HOST };
    if (h.origin) h.origin = ORIGIN;
    const p = http.request({ host: '127.0.0.1', port: dest, path: q.url, method: q.method, headers: h }, x => { r.writeHead(x.statusCode, x.headers); x.pipe(r); });
    p.on('error', () => { r.writeHead(502, { 'content-type': 'text/plain' }); r.end('Bad Gateway'); });
    q.pipe(p);
  });
  return new Promise(si => s.listen(puerto, '127.0.0.1', () => si(s)));
}

async function chrome(puerto) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mide-k-chrome-'));
  const bin = process.env.CHROME || 'google-chrome';
  const proc = spawn(bin, ['--headless=new', '--disable-gpu', '--no-first-run', '--user-data-dir=' + dir, '--remote-debugging-port=' + puerto, '--host-resolver-rules=MAP ' + HOST + ' 127.0.0.1', 'about:blank'], { stdio: 'ignore' });
  const t0 = Date.now();
  while (Date.now() - t0 < 15000) {
    try { const v = await fetch('http://127.0.0.1:' + puerto + '/json/version'); if (v.ok) break; } catch {}
    await new Promise(r => setTimeout(r, 100));
  }
  const tabs = await (await fetch('http://127.0.0.1:' + puerto + '/json/list')).json();
  const ws = new WebSocket(tabs[0].webSocketDebuggerUrl);
  await new Promise((si, no) => { ws.onopen = si; ws.onerror = no; });
  let id = 0; const espera = new Map(), ev = [];
  ws.onmessage = m => { const j = JSON.parse(m.data); if (j.id && espera.has(j.id)) { espera.get(j.id)(j); espera.delete(j.id); } else ev.push(j); };
  const send = (method, params = {}) => new Promise(si => { const n = ++id; espera.set(n, si); ws.send(JSON.stringify({ id: n, method, params })); });
  return { proc, dir, ws, send, ev, close() { try { ws.close(); } catch {} try { proc.kill(); } catch {} try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} } };
}

async function navegador(url) {
  const dbg = await libre();
  const c = await chrome(dbg);
  try {
    await c.send('Network.enable'); await c.send('Page.enable'); await c.send('Runtime.enable');
    await c.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await c.send('Emulation.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' });
    await c.send('Network.emulateNetworkConditions', RED);
    await c.send('Network.setCacheDisabled', { cacheDisabled: true });
    const carga = async () => {
      c.ev.length = 0;
      const t0 = Date.now();
      await c.send('Page.navigate', { url });
      let usable = 0;
      while (Date.now() - t0 < 60000) {
        const r = await c.send('Runtime.evaluate', { expression: `document.body && /Demo 001/.test(document.body.innerText) && document.querySelectorAll('#stage canvas, .chip, #lista, [data-file]').length >= 0 && document.readyState`, returnByValue: true });
        const listo = await c.send('Runtime.evaluate', { expression: `!!(window && document.body && document.body.innerText.includes('Demo 001') && !document.querySelector('#primera') && document.querySelector('#stage canvas'))`, returnByValue: true });
        if (listo.result?.result?.value) { usable = Date.now() - t0; break; }
        await new Promise(r => setTimeout(r, 100));
      }
      await new Promise(r => setTimeout(r, 400));
      const reqs = c.ev.filter(e => e.method === 'Network.responseReceived');
      const fins = c.ev.filter(e => e.method === 'Network.loadingFinished');
      const bytes = fins.reduce((n, e) => n + (e.params.encodedDataLength || 0), 0);
      return { peticiones: reqs.length, bytes, usableMs: usable, urls: reqs.map(e => e.params.response.url.replace(/^https?:\/\/[^/]+/, '')).slice(0, 8) };
    };
    const frio = await carga();
    await c.send('Network.setCacheDisabled', { cacheDisabled: false });
    const caliente = await carga();
    return { frio, caliente };
  } finally { c.close(); }
}

(async () => {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'mide-k-'));
  const tasks = path.join(raiz, 'tareas'), conf = path.join(raiz, 'config.json');
  tareas(tasks, N); fs.writeFileSync(conf, JSON.stringify({ owner: 'Me', origin: ORIGIN, prueba: true }));
  const port = await libre(), frente = await libre();
  const env = { ...process.env, HOME: raiz, USERPROFILE: raiz, APPDATA: raiz, LOCALAPPDATA: raiz };
  delete env.TABLERO_ORIGIN;
  const srv = spawn(process.execPath, [path.join(__dirname, 'server.js'), '--port', port, '--tasks', tasks, '--config', conf, '--origin', ORIGIN], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  await new Promise((si, no) => { srv.stdout.once('data', si); srv.once('exit', c => no(new Error('servidor ' + c))); setTimeout(() => no(new Error('sin arranque')), 10000); });
  const puerta = await proxy(port, frente);
  const informe = { cuando: new Date().toISOString(), tareas: N, red: RED, vista: '390x844', host: HOST };
  try {
    const cpu0 = cpuMs(srv.pid), t0 = Date.now();
    const frioHttp = await httpCarga(port, HOST, {});
    const cpu1 = cpuMs(srv.pid), t1 = Date.now();
    const calienteHttp = await httpCarga(port, HOST, { etags: frioHttp.etags, html: frioHttp.etags?.['/'] ? { 'if-none-match': frioHttp.etags['/'] } : {} });
    const cpu2 = cpuMs(srv.pid), t2 = Date.now();
    // Segunda pasada en frío otra vez: si la compresión se reutiliza, el CPU baja
    const otra = await httpCarga(port, HOST, {});
    const cpu3 = cpuMs(srv.pid), t3 = Date.now();
    informe.http = {
      frio: { peticiones: frioHttp.peticiones, bytes: frioHttp.bytes, ms: frioHttp.ms },
      caliente: { peticiones: calienteHttp.peticiones, bytes: calienteHttp.bytes, ms: calienteHttp.ms },
      otraFria: { peticiones: otra.peticiones, bytes: otra.bytes, ms: otra.ms },
    };
    informe.compresion = {
      frioMs: t1 - t0, frioCpuMs: Math.round(cpu1 - cpu0),
      calienteMs: t2 - t1, calienteCpuMs: Math.round(cpu2 - cpu1),
      otraFriaMs: t3 - t2, otraFriaCpuMs: Math.round(cpu3 - cpu2),
    };
    informe.navegador = await navegador('http://' + HOST + ':' + frente + '/');
  } finally {
    try { puerta.close(); } catch {} try { srv.kill(); } catch {} try { fs.rmSync(raiz, { recursive: true, force: true }); } catch {}
  }
  const txt = JSON.stringify(informe, null, 2);
  if (OUT) fs.writeFileSync(OUT, txt);
  console.log(txt);
})().catch(e => { console.error(e); process.exit(1); });

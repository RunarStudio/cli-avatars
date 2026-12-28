// node --test : los sonidos cortos duran menos de 150 ms y son los mismos en los dos perfiles; y qué perfil queda al venir de antes y al quitar el silencio; una acción suena una vez.
const test = require('node:test'), ok = require('node:assert/strict');
const abre = import('./microsonidos.js');
const oye = f => { const l = [], pon = (t, o) => l.push({ t, ...o }); f({ tono: pon, ruido: pon }); return l; };

test('cada sonido corto acaba antes de 150 ms, en los dos perfiles', async () => {
  const { PALETA } = await abre;
  ok.deepEqual(Object.keys(PALETA.suave), Object.keys(PALETA.arcade));
  for (const [p, l] of Object.entries(PALETA)) for (const [n, f] of Object.entries(l)) {
    const v = oye(f); ok.ok(v.length, `${p} ${n} suena`);
    for (const o of v) ok.ok(o.t + o.dura < .145, `${p} ${n} acaba en ${o.t + o.dura}`);
  }
});
test('guardar sube, y deshacer son las mismas notas al revés', async () => {
  const { PALETA } = await abre;
  for (const l of Object.values(PALETA)) {
    const notas = f => { const v = oye(f), t = [...new Set(v.map(o => o.t))]; return t.map(t => v.find(o => o.t === t).de); };
    const [a, b] = notas(l.guardar); ok.ok(a < b); ok.deepEqual(notas(l.deshacer), [b, a]);
  }
});
test('el sonido quitado de antes es «silencioso», y lo demás, «suave»', async () => {
  const { perfilDe } = await abre, de = o => perfilDe({ get: (k, d) => o[k] ?? d });
  ok.equal(de({}), 'suave'); ok.equal(de({ sonido: true }), 'suave'); ok.equal(de({ sonido: false }), 'silencioso');
  ok.equal(de({ 'sonido-perfil': 'arcade' }), 'arcade'); ok.equal(de({ 'sonido-perfil': 'otro' }), 'suave');
});
test('quitar el silencio vuelve al último perfil que sonaba', async () => {
  const { perfilDe, ponPerfil } = await abre, o = {}, s = { get: (k, d) => o[k] ?? d, set: (k, v) => { o[k] = v; } };
  ponPerfil(s, 'arcade'); ponPerfil(s, 'silencioso'); ok.equal(perfilDe(s), 'silencioso');
  s.set('sonido', true); ok.equal(perfilDe(s), 'arcade');
});

// Una criba con reloj de mentira: oye lo que deja pasar
async function criba() { const { crearCriba } = await abre, r = { t: 0, l: [], cola: [], pasa(ms) { r.t += ms; for (const f of r.cola.splice(0)) f(); } }; return Object.assign(r, crearCriba({ suena: q => r.l.push(q), ahora: () => r.t, luego: f => r.cola.push(f) })); }
test('el mismo sonido dos veces casi a la vez es uno', async () => {
  const c = await criba(); c.da('guardar'); c.pasa(40); c.da('guardar'); ok.deepEqual(c.l, ['guardar']);
  c.pasa(300); c.da('guardar'); ok.deepEqual(c.l, ['guardar', 'guardar']); c.da(''); ok.equal(c.l.length, 2);
});
test('abrir calla si viene detrás de otra cosa, y no si es otra tarea', async () => {
  const c = await criba(); c.da('guardar'); c.pasa(120); c.da('abrir'); ok.deepEqual(c.l, ['guardar']);
  c.pasa(500); c.da('abrir'); c.pasa(200); c.da('abrir'); ok.deepEqual(c.l, ['guardar', 'abrir', 'abrir']);
});
test('guardar suena con la nota, el siguiente paso y el nombre; mandar algo a una IA, a salida; y lo demás no suena', async () => {
  const c = await criba(), va = (...a) => { c.l.length = 0; c.pasa(900); c.bien(...a); return c.l.join(); };
  for (const u of ['/api/text', '/api/nota', '/api/notanueva', '/api/renombrar']) ok.equal(va(u, {}), 'guardar');
  ok.equal(va('/api/task', { set: { next: 'x' } }), 'guardar'); ok.equal(va('/api/task', { set: { priority: 'low' } }), '');
  ok.equal(va('/api/task', { set: { status: 'active' } }, 'soltar'), 'soltar'); ok.equal(va('/api/task', { set: { next: 'x', ia: 'Claude' } }, ''), '');
  ok.equal(va('/api/buscar', {}), '');
  ok.equal(va('/api/enviar', {}), 'invocar');
});
test('una pregunta que llega a la vez que otro sonido espera, y suena una vez', async () => {
  const c = await criba(); c.da('guardar'); c.pasa(30); c.da('pregunta'); ok.deepEqual(c.l, ['guardar']);
  c.pasa(220); ok.deepEqual(c.l, ['guardar', 'pregunta']); c.pasa(900); c.da('pregunta'); ok.equal(c.l.length, 3);
});
test('lo que no se pudo suena una vez, y buscar una versión nueva, nunca', async () => {
  const c = await criba(); c.mal('/api/task'); c.da('no'); ok.deepEqual(c.l, ['no']);
  c.pasa(900); c.mal('/api/buscar'); c.mal('/api/actualizar'); ok.equal(c.l.length, 1); c.mal('/api/enviar'); ok.equal(c.l.length, 2);
});
test('deshacer suena a deshacer aunque guarde por dentro, y solo mientras dura', async () => {
  const c = await criba(); await c.deshaciendo(async () => c.bien('/api/text', {})); ok.deepEqual(c.l, ['deshacer']);
  c.pasa(900); await c.deshaciendo(async () => c.mal('/api/task')); ok.deepEqual(c.l, ['deshacer', 'no']);
  c.pasa(900); await ok.rejects(c.deshaciendo(async () => { throw Error('x'); })); c.bien('/api/text', {}); ok.deepEqual(c.l, ['deshacer', 'no', 'guardar']);
});

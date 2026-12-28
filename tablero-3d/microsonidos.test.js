// node --test : los sonidos cortos duran menos de 150 ms y son los mismos en los dos perfiles; y qué perfil queda al venir de antes y al quitar el silencio.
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

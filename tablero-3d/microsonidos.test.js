// node --test : los sonidos cortos duran menos de 150 ms y son los mismos en los dos perfiles.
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

// node --test : textos de pasar a otra IA, choque, historial y resúmenes.
const test = require('node:test'), ok = require('node:assert/strict');
test.before(async () => { Object.assign(globalThis, await import('./ias-historial.js')); });

test('pasar a otra IA: elige IA o bot, y no sale en Hecho', () => {
  ok.match(htmlPasa({ status: 'active' }, { bots: [{ ia: 'Grok', title: 'Pixel' }] }), /Pasar a otra IA/);
  ok.match(htmlPasa({ status: 'active' }, { bots: [{ ia: 'Grok', title: 'Pixel' }] }), /Grok · Pixel/);
  ok.equal(htmlPasa({ status: 'done' }), '');
  ok.deepEqual(setDePase('Cursor'), { ia: 'Cursor', ia_bot: '', ia_desde: '', toca: 'Cursor', status: 'active', puente: '' });
  ok.equal(setDePase(''), null);
});

test('choque, bots de hoy y cambio del siguiente paso', () => {
  ok.match(htmlChoque({ rastro: { choque: { a: 'Claude', b: 'Grok' } } }), /menos de un minuto/);
  ok.equal(htmlChoque({}), '');
  ok.match(htmlBotsHoy({ rastro: { botsHoy: ['Claude · Ada'] } }), /Claude · Ada/);
  ok.match(htmlHistorialExtra({ next: 'nuevo', body: 'b', rastro: { nextAntes: 'viejo' } }), /Antes: «viejo»/);
  ok.match(htmlHistorialExtra({ next: 'x', body: 'nuevo' }, { leido: 'viejo' }), /última lectura/);
});

test('semana, firmas y cierres separados', () => {
  ok.match(htmlSemana([{ dia: '2026-12-30', n: 2 }]), /30\/12 · 2/);
  ok.match(htmlFirmasBot([{ bot: 'Pixel', n: 3 }]), /Pixel · 3/);
  const hoy = Date.now();
  const h = htmlCierres([
    { title: 'A', status: 'done', cierre: hoy, rastro: { cerro: 'Me' } },
    { title: 'B', status: 'done', cierre: hoy, rastro: { cerro: 'Claude · Ada' } },
  ], 'Me');
  ok.match(h, /Tú/); ok.match(h, /Claude · Ada/);
});

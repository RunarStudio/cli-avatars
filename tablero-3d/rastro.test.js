// node --test : rastro de versiones, sin inventar quién cerró ni cuántas veces se reabrió.
const test = require('node:test'), ok = require('node:assert/strict');
const { de, cambioTexto, quienTiene, firmasPorBot, semanaCierres } = require('./rastro.js');
const H = 36e5, T0 = +new Date(2026, 11, 30, 10);
const P = (t, quien, o = {}) => ({ t, quien, status: 'active', next: '', toca: 'Me', body: '', ...o });

test('dos IAs en menos de un minuto: aviso; el dueño no cuenta', () => {
  const r = de([P(T0, 'Claude · Ada'), P(T0 + 20e3, 'Grok · Pixel'), P(T0 + 30e3, 'Me')], { ahora: T0 + 40e3 });
  ok.deepEqual(r.choque, { a: 'Claude · Ada', b: 'Grok · Pixel', t: T0 + 20e3 });
  ok.equal(de([P(T0, 'Claude'), P(T0 + 20e3, 'Me')], { ahora: T0 + 30e3 }).choque, null);
  ok.equal(de([P(T0, 'Claude'), P(T0 + 2 * H, 'Grok')], { ahora: T0 + 2 * H }).choque, null);
  ok.deepEqual(de([P(T0, 'Claude · Ada'), P(T0 + 5e3, 'Me'), P(T0 + 10e3, 'Grok · Pixel')], { ahora: T0 + 12e3 }).choque, { a: 'Claude · Ada', b: 'Grok · Pixel', t: T0 + 10e3 });
});

test('quién cerró y cuántas reaperturas: solo con versiones', () => {
  const r = de([
    P(T0, 'Me', { status: 'active' }),
    P(T0 + H, 'Claude · Ada', { status: 'done' }),
    P(T0 + 2 * H, 'Me', { status: 'active' }),
    P(T0 + 3 * H, 'Grok · Pixel', { status: 'done' }),
  ], { ahora: T0 + 4 * H });
  ok.equal(r.cerro, 'Grok · Pixel'); ok.equal(r.reabre, 1);
  ok.equal(de([P(T0, '', { status: 'done' })]).cerro, '');
  ok.equal(de([]).reabre, 0);
});

test('vueltas a Me toca esta semana: solo con el rastro, sin inventar', () => {
  const r = de([
    P(T0 - 8 * 864e5, 'Claude', { toca: 'Claude' }),
    P(T0 - 2 * 864e5, 'Me', { toca: 'Me' }),
    P(T0 - 864e5, 'Claude', { toca: 'Claude' }),
    P(T0, 'Me', { toca: 'Me' }),
  ], { ahora: T0 + 3600e3 });
  ok.equal(r.vueltas, 2);
  ok.equal(de([P(T0, 'Me')], { ahora: T0 }).vueltas, 0);
});

test('bots de hoy, columnas de hoy y el siguiente paso anterior', () => {
  const r = de([
    P(T0 - 20 * H, 'Me', { next: 'ayer', toca: 'Me' }),
    P(T0, 'Claude · Ada', { next: 'ayer', toca: 'Claude' }),
    P(T0 + H, 'Grok · Pixel', { next: 'hoy', toca: 'Claude' }),
  ], { ahora: T0 + 2 * H, hoy: '2026-12-30' });
  ok.deepEqual(r.botsHoy, ['Claude · Ada', 'Grok · Pixel']);
  ok.equal(r.columnasHoy.length, 1); ok.equal(r.columnasHoy[0].de, 'Me toca'); ok.equal(r.columnasHoy[0].a, 'IAs');
  ok.equal(r.nextAntes, 'ayer');
});

test('cambio de texto, quién la tiene, firmas por bot y cierres de la semana', () => {
  ok.equal(cambioTexto('hola mundo', 'hola mundo'), 0);
  ok.ok(cambioTexto('hola mundo', 'hola luna') > 0);
  ok.equal(quienTiene({ ia: 'Grok', ia_bot: 'Pixel', toca: 'Grok' }), 'Grok · Pixel');
  ok.equal(quienTiene({ toca: 'Me' }), 'Sin IA');
  ok.deepEqual(firmasPorBot([{ firmas: [{ ia: 'Grok', bot: 'Pixel' }, { ia: 'Claude', bot: '' }] }, { firmas: [{ ia: 'Grok', bot: 'Pixel' }] }]), [{ bot: 'Pixel', n: 2 }, { bot: 'Claude', n: 1 }]);
  const ahora = +new Date(2026, 11, 30, 18), hoy = +new Date(2026, 11, 30, 9), ayer = +new Date(2026, 11, 29, 9);
  const s = semanaCierres([{ status: 'done', cierre: hoy }, { status: 'done', cierre: hoy }, { status: 'done', cierre: ayer }, { status: 'active', cierre: hoy }], ahora);
  ok.equal(s.length, 7); ok.equal(s.at(-1).n, 2); ok.equal(s.at(-2).n, 1);
});

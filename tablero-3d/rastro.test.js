// node --test : rastro de versiones, sin inventar quién cerró ni cuántas veces se reabrió.
const test = require('node:test'), ok = require('node:assert/strict');
const { de, cambios, cambioTexto, quienTiene, firmasPorBot, semanaCierres } = require('./rastro.js');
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

test('lo que cambió hoy cada uno, y la prioridad solo si el paso la dice', () => {
  const r = de([
    P(T0 - 20 * H, 'Me', { next: 'a' }),
    P(T0, 'Claude · Ada', { next: 'b', body: 'x' }),
    P(T0 + H, 'Me', { next: 'b', body: 'x', prio: ['high', 'low'] }),
    P(T0 + 2 * H, 'Me', { next: 'b', body: 'x', status: 'done' }),
  ], { ahora: T0 + 3 * H, hoy: '2026-12-30' });
  ok.deepEqual(r.cambiosHoy, [{ quien: 'Claude · Ada', que: ['siguiente paso', 'nota'], t: T0 }, { quien: 'Me', que: ['prioridad', 'columna'], t: T0 + 2 * H }]);
  ok.deepEqual(r.prioridades, [{ t: T0 + H, quien: 'Me', de: 'high', a: 'low' }]);
  const nada = de([P(T0 - 48 * H, 'Me')], { ahora: T0, hoy: '2026-12-30' }); ok.ok(!('cambiosHoy' in nada) && !('prioridades' in nada));
});

test('la prioridad se apunta contra la nota de antes, y repetirla no es un cambio', () => {
  const fs = require('fs'), os = require('os'), path = require('path'), D = fs.mkdtempSync(path.join(os.tmpdir(), 'rastro-'));
  try {
    const parse = s => ({ o: Object.fromEntries(s.split('\n').map(l => l.split(': '))), body: '' }), log = require('./rastro-log.js')({ guardado: { carpeta: () => D }, parse, OWNER: 'Me' });
    log.apunta('a.md', 'priority: low', null, 'priority: high'); log.apunta('a.md', 'priority: low', null, 'priority: low'); log.apunta('a.md', 'status: active', { ia: 'Claude', bot: '' }, 'priority: low');
    ok.deepEqual(log.lee('a.md').map(p => [p.quien, p.prio]), [['', undefined], ['Me', ['high', 'low']], ['Claude', ['low', 'medium']]]);
    log.apunta('b.md', 'status: active', null, 'status: done'); log.apunta('b.md', 'status: parked', { ia: 'Grok', bot: '' }, 'status: waiting');
    ok.deepEqual(log.lee('b.md').map(p => [p.quien, p.status]), [['', 'done'], ['Me', 'active'], ['', 'waiting'], ['Grok', 'parked']]); // lo de fuera no se le achaca a quien guarda
    ok.deepEqual(de(log.lee('b.md')).columnasHoy.map(c => [c.quien, c.de]), [['Me', 'Hecho'], ['', 'Otros / espera'], ['Grok', 'Otros / espera']]);
  } finally { fs.rmSync(D, { recursive: true, force: true }); }
});
test('cambios: los de columna y los de la nota, cada uno con quién, y lo último arriba', () => {
  const l = cambios([P(1, '', { toca: 'Claude', body: '- uno' }), P(2, 'Claude · Eco', { toca: 'Me', body: '- uno\n- dos', next: 'Probar' }), P(3, 'Me', { toca: 'Diseño', body: '- uno\n- dos', next: 'Probar' }), P(4, 'Me', { toca: 'Diseño', body: '- uno', next: '', prio: ['low', 'high'] })]);
  ok.deepEqual(l.map(x => x.t), [4, 3, 2]); ok.deepEqual(l[2], { t: 2, quien: 'Claude · Eco', columna: ['IAs', 'Me toca'], que: [['Siguiente paso:', '«Probar»'], ['Nota:', '«dos»']] });
  ok.deepEqual(l[1], { t: 3, quien: 'Me', columna: ['Me toca', 'Otros / espera'], que: [] }); ok.deepEqual(l[0].que, [['Siguiente paso:', 'se quitó'], ['Nota:', 'se quitó texto'], ['Prioridad:', 'Baja → Alta']]); ok.deepEqual(cambios([]), []);
});

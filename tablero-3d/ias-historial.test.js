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

test('cambios de hoy: primero lo tuyo, luego cada IA, con los títulos limpios', () => {
  const esc = s => String(s).replace(/</g, '&lt;'), t = (title, cambiosHoy, o = {}) => ({ title, file: title + '.md', rastro: { cambiosHoy, columnasHoy: [] }, ...o });
  const h = htmlCambiosHoy([
    t('<b>A', [{ quien: 'Claude · Ada', que: ['columna', 'nota'], t: 1 }], { rastro: { cambiosHoy: [{ quien: 'Claude · Ada', que: ['columna', 'nota'], t: 1 }], columnasHoy: [{ quien: 'Claude · Ada', de: 'IAs', a: 'Me toca' }] } }),
    t('B', [{ quien: 'Me', que: [], t: 2 }], { created: '2026-12-30', creada_por: 'Me' }),
  ], { dueño: 'Me', hoy: '2026-12-30', esc });
  ok.ok(h.indexOf('>Tú ') < h.indexOf('>Claude · Ada ')); ok.match(h, /IAs → Me toca, nota/); ok.match(h, /la creaste/); ok.doesNotMatch(h, /<b><b>A/);
  ok.equal(htmlCambiosHoy([t('C', undefined)], { dueño: 'Me', hoy: '' }), '');
});

test('el historial de prioridad: lo último arriba, y sin cambios no sale', () => {
  const h = htmlHistorialExtra({ next: '', rastro: { prioridades: [{ t: 1, quien: 'Me', de: 'high', a: 'low' }, { t: 2, quien: 'Grok · Pixel', de: 'low', a: 'medium' }] } }, { dueño: 'Me', cuando: t => 'día ' + t });
  ok.match(h, /Baja → Media.*Grok · Pixel · día 2.*Alta → Baja.*Tú · día 1/); ok.doesNotMatch(htmlHistorialExtra({ next: '', rastro: {} }), /Prioridad/);
});

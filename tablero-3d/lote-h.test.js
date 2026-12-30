// node --test : lote H, sin inventar horas ni copiar la nota privada.
const test = require('node:test'), ok = require('node:assert/strict');
test.before(async () => { Object.assign(globalThis, await import('./lote-h.js')); });

const T = (file, o = {}) => ({ file, title: file, status: 'active', next: '', ...o });

test('busca el bot que firmó, también si solo está en ia_bot o en las firmas', () => {
  const t = T('a', { ia_bot: 'Pixel', firmas: [{ bot: 'Ada' }], chat: { ia: 'Claude', title: 'Claude' } });
  ok.ok(nombresFirma(t).includes('Pixel'));
  ok.ok(textoBusca(t).includes('Pixel'));
  ok.ok(deBot(t, 'pixel'));
  ok.ok(!deBot(t, 'Caine'));
});

test('los títulos de antes entran en el texto de búsqueda', () => {
  ok.ok(textoBusca(T('Nuevo', { antes: ['Viejo'] })).includes('Viejo'));
  ok.match(htmlAntes({ antes: ['Viejo'] }, s => s), /Viejo/);
  ok.equal(htmlAntes({ antes: [] }, s => s), '');
});

test('avisa solo si dos abiertas tienen exactamente el mismo siguiente paso', () => {
  const a = T('a', { next: 'Revisar el filtro' }), b = T('b', { next: 'Revisar el filtro' }), c = T('c', { next: 'revisar el filtro' }), d = T('d', { next: 'Revisar el filtro', status: 'done' });
  ok.equal(mismosPasos([a, b, c, d]).length, 1);
  ok.deepEqual(pasoRepetido(a, [a, b, c]).map(x => x.file), ['b']);
});

test('la pregunta más vieja es la de hora menor; sin hora, al final', () => {
  ok.equal(preguntaMasVieja([{ t: 20, titulo: 'B' }, { t: 5, titulo: 'A' }, { titulo: 'C' }]).titulo, 'A');
  ok.equal(preguntaMasVieja([]), null);
});

test('el corte del siguiente paso se avisa a partir de 160 y otra vez a partir de 350', () => {
  ok.equal(cortePaso('corto'), null);
  ok.equal(cortePaso('x'.repeat(161)).donde.includes('lista'), true);
  ok.equal(cortePaso('x'.repeat(351)).donde.includes('350'), true);
});

test('permanente quieta: solo con un toque real de hace una semana o más', () => {
  const ahora = Date.now();
  ok.equal(permanenteQuieta({ permanente: '1', status: 'active', mtime: ahora - 8 * 864e5 }, ahora), true);
  ok.equal(permanenteQuieta({ permanente: '1', status: 'active', mtime: ahora - 864e5 }, ahora), false);
  ok.equal(permanenteQuieta({ permanente: '1', status: 'active' }, ahora), false);
  ok.equal(permanenteQuieta({ permanente: '', status: 'active', mtime: ahora - 8 * 864e5 }, ahora), false);
});

test('bots libres: no inventa la hora si el chat no la trae', () => {
  const l = libresDesde([{ id: '1', title: 'Pixel', ia: 'Grok', last: 1000, working: false }], [{ id: '2', title: 'Ada', ia: 'Claude', working: true }], 5000);
  ok.equal(l.length, 1);
  ok.equal(l[0].title, 'Pixel');
  ok.match(fraseLibre({ title: 'Nadie', desde: 0 }), /sin hora/);
});

test('añadir una línea no borra el paso anterior, y la nota copiada es el cuerpo', () => {
  ok.equal(anadePaso('Uno', 'Dos'), 'Uno\nDos');
  ok.equal(anadePaso('Uno', '  '), 'Uno');
  ok.equal(notaPublica({ body: 'hola', privada: 'secreto' }), 'hola');
  ok.equal(horaFirma({ ia_desde: '2026-12-30T10:00' }) > 0, true);
  ok.equal(grupoMine({ file: 'a' }, () => [{}]), 'pregunta');
  ok.equal(grupoMine({ file: 'a' }, () => []), 'accion');
});

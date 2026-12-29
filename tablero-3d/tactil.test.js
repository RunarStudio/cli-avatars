// node --test : hundido, contorno, arrastre, desliz de prioridad, ✓ al guardar y al contestar, deshacer.
const test = require('node:test'), ok = require('node:assert/strict');

test.before(async () => { Object.assign(globalThis, await import('./tactil.js')); });

test('el hundido baja, vuelve y en quietas o calma no se mueve', () => {
  const { curvaHunde, HUNDE_MS, HUNDE_Y } = globalThis;
  ok.equal(curvaHunde(0), 0); ok.equal(curvaHunde(HUNDE_MS), 0);
  const mid = curvaHunde(HUNDE_MS * .45);
  ok.ok(mid < -HUNDE_Y * .4, 'a mitad se hunde');
  ok.ok(curvaHunde(HUNDE_MS * .9) > mid, 'luego vuelve');
  ok.equal(curvaHunde(HUNDE_MS * .45, 'quietas'), 0);
  ok.equal(curvaHunde(HUNDE_MS * .45, 'suaves'), 0);
  ok.equal(curvaHunde(HUNDE_MS * .45, 'completas', true), 0);
});

test('el rebote al soltar sube, baja y se asienta; quietas no rebota', () => {
  const { curvaRebote, REBOTE_MS } = globalThis;
  ok.equal(curvaRebote(0), 0); ok.equal(curvaRebote(REBOTE_MS), 0);
  const up = curvaRebote(REBOTE_MS * .22), down = curvaRebote(REBOTE_MS * .72);
  ok.ok(up > .04, 'sube'); ok.ok(down < 0, 'pasa de largo hacia abajo');
  ok.equal(curvaRebote(REBOTE_MS * .22, 'quietas'), 0);
  ok.equal(curvaRebote(REBOTE_MS * .22, 'completas', true), 0);
});

test('el contorno solo sale al pasar el ratón, no al arrastrar', () => {
  const { contornoHover } = globalThis;
  ok.equal(contornoHover({ hover: 'a.md', file: 'a.md' }), true);
  ok.equal(contornoHover({ hover: 'a.md', file: 'b.md' }), false);
  ok.equal(contornoHover({ hover: 'a.md', drag: true, file: 'a.md' }), false);
  ok.equal(contornoHover({}), false);
});

test('al arrastrar: sombra, hueco y el nombre de la zona de destino', () => {
  const { arrastreVista, nombreZona } = globalThis;
  ok.equal(nombreZona('mine'), 'Me toca');
  ok.equal(nombreZona('claude'), 'IAs');
  ok.equal(nombreZona('wait'), 'Otros / espera');
  ok.equal(nombreZona('parked'), 'Aparcado');
  ok.equal(nombreZona('done'), 'Hecho');
  ok.equal(nombreZona('otra'), '');
  ok.deepEqual(arrastreVista({ on: true, zona: 'claude', hueco: [1, 2] }), { sombra: true, hueco: true, rotulo: 'IAs', zona: 'claude' });
  ok.deepEqual(arrastreVista({ on: true, zona: 'done' }), { sombra: true, hueco: false, rotulo: 'Hecho', zona: 'done' });
  ok.deepEqual(arrastreVista({ on: false, zona: 'mine', hueco: [0, 0] }), { sombra: false, hueco: false, rotulo: '', zona: '' });
});

test('el desliz de prioridad interpola y en quietas llega de golpe', () => {
  const { interpola, DESLIZA_MS } = globalThis;
  const de = { x: 0, z: 0 }, a = { x: 10, z: 4 };
  const mid = interpola(de, a, DESLIZA_MS / 2, DESLIZA_MS);
  ok.ok(mid.x > 2 && mid.x < 8); ok.ok(mid.z > .8 && mid.z < 3.2); ok.equal(mid.hecho, false);
  const fin = interpola(de, a, DESLIZA_MS, DESLIZA_MS);
  ok.equal(fin.x, 10); ok.equal(fin.z, 4); ok.equal(fin.hecho, true);
  const ya = interpola(de, a, 0, DESLIZA_MS, 'quietas');
  ok.equal(ya.x, 10); ok.equal(ya.hecho, true);
  const suave = interpola(de, a, 10, DESLIZA_MS, 'suaves');
  ok.equal(suave.x, 10);
});

test('guardar y la respuesta elegida marcan ✓; al confirmar se pliega', () => {
  const { marcaGuardado, marcaRespuesta } = globalThis;
  ok.deepEqual(marcaGuardado(true), { texto: '✓', clase: 'tactil-ok', ms: 900 });
  ok.equal(marcaGuardado(false).texto, '');
  ok.deepEqual(marcaRespuesta({ elegida: true, enviando: true }), { check: true, marca: '✓', enviando: true, plegado: false, ms: 0 });
  const fin = marcaRespuesta({ elegida: true, confirmada: true });
  ok.equal(fin.check, true); ok.equal(fin.plegado, true); ok.ok(fin.ms > 0);
  ok.equal(marcaRespuesta({}).check, false);
});

test('la pregunta se pliega desde su alto, y sin movimiento desaparece ya', async () => {
  const { pliegaPregunta } = globalThis;
  const caja = () => { const hecho = [], el = { style: { setProperty: (p, v) => hecho.push(p + ' ' + v), removeProperty: p => hecho.push('sin ' + p), set transition(v) { hecho.push('transición ' + v); } }, get offsetHeight() { hecho.push('mide'); return 240; }, classList: { add: c => hecho.push(c) } }; return { el, hecho }; };
  const a = caja(); await pliegaPregunta(a.el, false);
  // Sin medir entre el alto y la clase, el navegador salta de «sin límite» a 0 y no hay plegado
  ok.deepEqual(a.hecho, ['mide', 'max-height 240px', 'mide', 'plega', 'sin max-height']);
  const b = caja(); await pliegaPregunta(b.el, true);
  ok.deepEqual(b.hecho, ['transición none', 'plega']);
});

test('deshacer señala la caja y, si cambió de zona, vuelve', () => {
  const { senalDeshacer, luzDeshacer, UNDO_MS, reaccionInvoca } = globalThis;
  ok.deepEqual(senalDeshacer({ file: 'a.md', zonaAntes: 'mine', zonaAhora: 'done' }), { file: 'a.md', luz: true, vuelve: true, ms: UNDO_MS });
  ok.equal(senalDeshacer({ file: 'a.md', zonaAntes: 'mine', zonaAhora: 'mine' }).vuelve, false);
  ok.equal(senalDeshacer({}).luz, false);
  ok.equal(luzDeshacer(0), 1); ok.equal(luzDeshacer(UNDO_MS), 0);
  ok.equal(luzDeshacer(10, 'quietas'), 1);
  const inv = reaccionInvoca({ ia: 'Claude' });
  ok.equal(inv.gira, true); ok.equal(inv.boton, 'Invocado');
  ok.equal(reaccionInvoca({ ia: 'Grok', nivel: 'quietas' }).gira, false);
});

test('el servidor sirve tactil.js y tactil.css', () => {
  const src = require('node:fs').readFileSync(__dirname + '/server.js', 'utf8');
  ok.ok(src.includes('tocada|tactil|ultimas'));
  ok.ok(src.includes('presencia|tactil)\\.css$'));
});

test('el destello de la caja dura un pulso y en quietas es un color corto', () => {
  const { destello, FLASH_MS, offsetY } = globalThis;
  ok.ok(destello(FLASH_MS / 2) > .9); ok.equal(destello(FLASH_MS), 0);
  ok.ok(destello(40, 'quietas') > 0); ok.equal(destello(FLASH_MS, 'quietas'), 0);
  const estado = { hunde: { file: 'a.md', t: 0 }, rebote: { file: 'a.md', t: 0 } };
  ok.ok(offsetY('a.md', 100, estado, 'completas', false) !== 0);
  ok.equal(offsetY('a.md', 100, estado, 'quietas', false), 0);
  ok.equal(offsetY('b.md', 100, estado, 'completas', false), 0);
});

// node --test : extracto, archivos e IAs de la ficha. Pásalo si tocas ficha.js
const test = require('node:test'), a = require('node:assert'), MIN = 6e4, H = 60 * MIN;

test('el extracto es el siguiente paso, o un trozo de la nota', async () => {
  const { extracto } = await import('./ficha.js');
  a.equal(extracto({ next: '  Revisar capturas  ', body: '# T\nOtra cosa' }), 'Revisar capturas');
  a.equal(extracto({ next: ' ', body: '# Título\n\nHay que dejar el resumen limpio.\n\n![Foto](adjuntos/x.png)' }), 'Hay que dejar el resumen limpio.');
  a.equal(extracto({ next: '', body: '' }), '');
  a.ok(extracto({ next: 'x'.repeat(200) }, 20).endsWith('…'));
});
test('los archivos salen en pastillas cortas, con el resto contado', async () => {
  const { archivosDe, nombreArchivo } = await import('./ficha.js');
  a.equal(nombreArchivo({ cita: 'adjuntos/2026-12-28-101530-a1b2c3.png' }), 'Foto 28/12 10:15');
  a.equal(nombreArchivo({ cita: 'adjuntos/Ideas.md' }), 'Ideas');
  a.equal(nombreArchivo({ nombre: 'plan.md', cita: 'docs/plan.md' }), 'plan.md');
  const t = { archivos: [{ id: '1', nombre: 'a.md', cita: 'a.md' }, { id: '2', cita: 'adjuntos/Ideas.md' }, { id: '3', nombre: 'c.js' }, { id: '4', nombre: 'd.js' }, { id: '5', nombre: 'e.js' }] };
  const r = archivosDe(t, 3);
  a.equal(r.n, 5); a.equal(r.mas, 2); a.deepEqual(r.chips.map(x => x.l), ['a.md', 'Ideas', 'c.js']);
  a.deepEqual(archivosDe({}), { n: 0, chips: [], mas: 0 });
});
test('las IAs salen con su última hora, la más reciente primero', async () => {
  const { iasDe } = await import('./ficha.js'), ahora = 1e12;
  const t = { ia: 'Claude', ia_desde: new Date(ahora - 80 * MIN).toISOString(), ia_bot: '', chat: { ia: 'Claude', last: ahora - 20 * MIN, title: 'Panel' },
    team: [{ ia: 'Cursor', last: ahora - 3 * H, title: 'Lista' }], firmas: [{ ia: 'Grok', desde: ahora - 26 * H, bot: 'Revisor' }] };
  const l = iasDe(t, ahora);
  a.deepEqual(l.map(x => x.ia), ['Claude', 'Cursor', 'Grok']);
  a.equal(l[0].hace, 'hace 20 min'); a.equal(l[1].hace, 'hace 3 h'); a.equal(l[2].bot, 'Revisor');
  a.deepEqual(iasDe({}), []);
});
test('la clave junta zona, prioridad, fecha y etiquetas', async () => {
  const { claveDe } = await import('./ficha.js');
  a.deepEqual(claveDe({ priority: 'high', due: '2026-12-30', toca: 'Me', status: 'active', etiquetas: 'ui | tablero' }, { zona: 'Me toca', prioridad: 'Alta', vence: false, dia: s => s }),
    { zona: 'Me toca', prioridad: 'Alta', vence: false, due: '2026-12-30', dia: '2026-12-30', toca: 'Me', status: 'active', etiquetas: ['ui', 'tablero'] });
});
test('la ficha cambia de pestaña, entra en edición y sigue a un nombre nuevo', async () => {
  const { crearFicha } = await import('./ficha.js'), f = crearFicha();
  a.equal(f.tab, 'resumen'); a.ok(f.lee('Una.md'));
  f.ponTab('historial'); a.equal(f.tab, 'historial');
  f.ponEdita('Una.md'); a.equal(f.edita, 'Una.md'); a.equal(f.tab, 'resumen'); a.ok(!f.lee('Una.md'));
  f.muda(x => x === 'Una.md' ? 'Dos.md' : x); a.equal(f.edita, 'Dos.md');
  f.paraNovedad('#pfirmas', 'Dos.md'); a.equal(f.tab, 'historial'); a.equal(f.edita, '');
  f.paraNovedad('#pnext', 'Dos.md'); a.equal(f.tab, 'resumen'); a.equal(f.edita, 'Dos.md');
  f.olvida(); a.equal(f.tab, 'resumen'); a.equal(f.edita, '');
});

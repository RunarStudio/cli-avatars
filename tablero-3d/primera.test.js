// node --test : la lista de mientras se abre el tablero. Que no espere al 3D y que ponga delante a quien pregunta.
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), path = require('path');
test('no carga three, ni nada que lo cargue', () => {
  const ya = new Set(['primera.js']);
  for (const f of ya) for (const [, c] of fs.readFileSync(path.join(__dirname, f), 'utf8').matchAll(/\b(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)) ya.add(c.replace('./', ''));
  ok.ok(!ya.has('three'), [...ya].join(' ')); ok.ok(ya.size > 4);
});
test('va antes que el tablero, en su propio módulo', () => {
  const h = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8'); ok.ok(h.indexOf("<script type=\"module\">import './primera.js'</script>") > h.indexOf('type="importmap"')); ok.ok(h.indexOf("import './primera.js'") < h.indexOf("from 'three'"));
});
test('columnas: la elegida delante, quien pregunta arriba, sin archivadas, y de «Hecho» solo cuántas', async () => {
  const [{ columnas }, { crearTurno }] = await Promise.all([import('./primera.js'), import('./turno.js')]);
  const zona = t => t.z, turno = crearTurno({ zona, preguntas: t => t.q ? [{ ia: 'Claude' }] : [] }), t = (file, z, mas) => ({ file, z, status: z === 'done' || z === 'parked' ? z : 'active', priority: 'medium', ...mas });
  const l = [t('a', 'mine'), t('b', 'mine', { priority: 'high' }), t('c', 'mine', { q: 1, priority: 'low' }), t('d', 'claude'), t('e', 'done'), t('f', 'mine', { archivada: '1' }), t('g', 'claude', { permanente: '1' })];
  const ve = antes => columnas(l, { zona, turno, antes }).map(c => [c.z, c.n, c.l.map(t => t.file).join('')]);
  ok.deepEqual(ve(), [['mine', 3, 'cba'], ['permanentes', 1, 'g'], ['claude', 1, 'd'], ['done', 1, '']]); ok.equal(ve('claude')[0][0], 'claude');
});
test('se pinta antes de montar el 3D si la última vez tardó; sin saberlo, con cien tareas o más', async () => {
  const { tardara } = await import('./primera.js');
  ok.deepEqual([tardara(900, 500), tardara(2600, 5), tardara(null, 60), tardara(null, 100)], [false, true, false, true]);
});

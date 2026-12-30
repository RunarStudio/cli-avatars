// node --test : las tareas de cada proyecto. Pásalo si tocas proyectos.js
const test = require('node:test'), ok = require('node:assert/strict');
let M; test.before(async () => { M = await import('./proyectos.js'); });
const t = (title, proyecto, status = 'active', mas = {}) => ({ file: title + '.md', title, proyecto, status, toca: 'Me', next: '', due: '', ...mas });

test('se juntan sin mirar tildes ni mayúsculas, con más abiertas primero y «Sin proyecto» al final', () => {
  const l = M.porProyecto([t('a', ''), t('b', ''), t('c', ''), t('d', 'Año'), t('e', 'Órbita'), t('f', 'orbita', 'parked'), t('g', 'Órbita', 'done'), t('h', 'Órbita', 'done', { archivada: '2026-12-01T10:00' })]);
  ok.deepEqual(l.map(x => [x.p, M.cuantas(x)]), [['Órbita', '2 abiertas · 1 hecha · 1 archivada'], ['Año', '1 abierta · 0 hechas'], ['', '3 abiertas · 0 hechas']]);
});
test('la ñ no es una n, y una nota sin el campo no falla', () => { ok.deepEqual(M.porProyecto([t('a', 'Caña'), t('b', 'Cana'), t('c')]).map(x => x.p), ['Cana', 'Caña', '']); });

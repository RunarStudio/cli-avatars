// node --test : las tareas de cada proyecto. Pásalo si tocas proyectos.js
const test = require('node:test'), ok = require('node:assert/strict');
let M; test.before(async () => { M = await import('./proyectos.js'); });
const t = (title, proyecto, status = 'active', mas = {}) => ({ file: title + '.md', title, proyecto, status, toca: 'Me', next: '', due: '', ...mas });

test('se juntan sin mirar tildes ni mayúsculas, con más abiertas primero y «Sin proyecto» al final', () => {
  const l = M.porProyecto([t('a', ''), t('b', ''), t('c', ''), t('d', 'Año'), t('e', 'Órbita'), t('f', 'orbita', 'parked'), t('g', 'Órbita', 'done'), t('h', 'Órbita', 'done', { archivada: '2026-12-01T10:00' })]);
  ok.deepEqual(l.map(x => [x.p, M.cuantas(x)]), [['Órbita', '2 abiertas · 1 hecha · 1 archivada'], ['Año', '1 abierta · 0 hechas'], ['', '3 abiertas · 0 hechas']]);
});
test('la ñ no es una n, y una nota sin el campo no falla', () => { ok.deepEqual(M.porProyecto([t('a', 'Caña'), t('b', 'Cana'), t('c')]).map(x => x.p), ['Cana', 'Caña', '']); });
test('en texto: por columnas, lo hecho al final, con quién la tiene y su fecha; las archivadas no van y se dice', () => {
  const [x] = M.porProyecto([t('Hecha', 'Órbita', 'done', { ia: 'Claude' }), t('Uno', 'Órbita', 'active', { next: 'Medir\nel arco', due: '2027-01-05', ia: 'Grok', ia_bot: 'Nora' }), t('Dos', 'Órbita', 'waiting', { toca: 'Alex' }), t('Vieja', 'Órbita', 'done', { archivada: '2026-12-01T10:00' })]);
  const zonas = { mine: { t: 'Me toca' }, wait: { t: 'Otros / espera' }, parked: { t: 'Aparcado' }, done: { t: 'Hecho' } }, zona = t => ({ active: 'mine', waiting: 'wait' })[t.status] || t.status;
  ok.equal(M.textoProyecto(x, { zonas, zona, dueño: 'Me', ia: t => t.ia }), `Órbita (2 abiertas · 1 hecha)

Me toca (1)

- Uno
  Siguiente paso: Medir el arco
  La tiene: yo, con Grok · Nora
  Fecha límite: 05/01/2027

Otros / espera (1)

- Dos
  Siguiente paso: sin anotar
  La tiene: Alex

Hecho (1)

- Hecha

Hay 1 archivada, que no está aquí.
`);
});
test('los que no tienen ninguna abierta van aparte; «Sin proyecto» no',async()=>{const{porProyecto,porAbiertas}=await import('./proyectos.js'),[a,b]=porAbiertas(porProyecto([{proyecto:'Luna',status:'active'},{proyecto:'Marte',status:'done'},{proyecto:'Venus',status:'done',archivada:1},{status:'done'}]));
  ok.deepEqual(a.map(x=>x.p),['Luna','']);ok.deepEqual(b.map(x=>x.p),['Marte','Venus'])});

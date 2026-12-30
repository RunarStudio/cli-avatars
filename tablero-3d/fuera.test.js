// node --test : la copia del aparato no lleva rutas ni notas privadas, y la edad se dice.
const test = require('node:test'), ok = require('node:assert/strict');

test('limpia rutas y deja las tareas', async () => {
  const { limpiaEstado, edad, admite } = await import('./fuera.js');
  const s = limpiaEstado({ root: '/tmp/secreto', claudeFolder: '/tmp/c', tasks: [{ file: 'A.md', title: 'A', path: '/tmp/secreto/A.md', next: 'x' }] });
  ok.equal(s.root, undefined); ok.equal(s.tasks[0].path, undefined); ok.equal(s.tasks[0].next, 'x');
  ok.equal(edad(1e12, 1e12 + 120000), 'hace 2 min');
  ok.equal(admite('/api/task'), true); ok.equal(admite('/api/privada'), false); ok.equal(admite('/api/enviar'), false);
});

test('el service worker no guarda lo privado', () => {
  const fs = require('fs'), path = require('path');
  const s = fs.readFileSync(path.join(__dirname, 'sw.js'), 'utf8');
  ok.match(s, /privada/); ok.match(s, /authorization/i); ok.match(s, /502/);
  ok.doesNotMatch(s, /\/api\/state/);
});

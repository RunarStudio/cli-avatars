// node --test consumo.test.js — todo con datos inventados en carpetas temporales
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), os = require('os');
const { leeRegistro, asociar, calcula, deTarea } = require('./consumo.js');

function caja(t) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'consumo-'));
  t.after(() => fs.rmSync(d, { recursive: true, force: true }));
  return { reg: path.join(d, 'registro.json'), projects: path.join(d, 'projects') };
}
const linea = (id, hora, salida, { modelo = 'modelo-a', entrada = 0, escritura = 0, lectura = 0, side = false } = {}) =>
  JSON.stringify({ type: 'assistant', isSidechain: side, timestamp: `2030-01-01T${hora}:00.000Z`, message: { id, model: modelo, usage: { input_tokens: entrada, output_tokens: salida, cache_creation_input_tokens: escritura, cache_read_input_tokens: lectura } } }) + '\n';
function escribe(projects, rel, txt) { const f = path.join(projects, 'proyecto', rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.appendFileSync(f, txt); }
const h = x => `2030-01-01T${x}:00Z`;

test('suma por modelo, con subagentes y sin repetir mensajes', t => {
  const { reg, projects } = caja(t);
  escribe(projects, 's1.jsonl', linea('m1', '10:00', 5, { entrada: 1, escritura: 2, lectura: 100 }) + linea('m1', '10:00', 9, { entrada: 1, escritura: 2, lectura: 100 }) + 'rota "usage"\n');
  escribe(projects, 's1/subagents/agent-1.jsonl', linea('m2', '10:05', 7, { modelo: 'modelo-b', lectura: 30, side: true }) + linea('m1', '10:00', 9, { entrada: 1, escritura: 2, lectura: 100 }));
  asociar(reg, { sesion: 's1', titulo: 'Tarjeta inventada' });
  const c = calcula(leeRegistro(reg), projects).get('Tarjeta inventada');
  assert.deepStrictEqual([c.salida, c.entrada, c.lectura, c.total], [16, 3, 130, 149]);
  assert.strictEqual(c.modelos['modelo-b'].salida, 7);
  assert.deepStrictEqual(c.sesiones, [{ sesion: 's1', contexto: 103 }]); // el del subagente no cuenta
});

test('un gerente en varias tarjetas: cada mensaje cuenta en una sola', t => {
  const { reg, projects } = caja(t);
  escribe(projects, 'g.jsonl', linea('a', '09:00', 1) + linea('b', '11:00', 2) + linea('c', '13:00', 4));
  escribe(projects, 'g2.jsonl', linea('c', '13:00', 4)); // sesión reanudada: copia el historial
  asociar(reg, { sesion: 'g', titulo: 'Uno' });
  asociar(reg, { sesion: 'g', titulo: 'Dos', desde: h('10:00'), hasta: h('12:00') });
  asociar(reg, { sesion: 'g2', titulo: 'Uno' });
  const m = calcula(leeRegistro(reg), projects);
  assert.strictEqual(m.get('Uno').salida, 5);
  assert.strictEqual(m.get('Dos').salida, 2);
});

test('lee lo nuevo cuando el archivo crece, y espera a la línea entera', t => {
  const { reg, projects } = caja(t);
  asociar(reg, { sesion: 's', titulo: 'T' });
  const ve = () => calcula(leeRegistro(reg), projects).get('T').salida, l = linea('b', '10:01', 2);
  escribe(projects, 's.jsonl', linea('a', '10:00', 1) + l.slice(0, 20));
  assert.strictEqual(ve(), 1);
  escribe(projects, 's.jsonl', l.slice(20));
  assert.strictEqual(ve(), 3);
});

test('asociar: repetir un tramo lo cambia, y lo raro se rechaza', t => {
  const { reg } = caja(t);
  asociar(reg, { sesion: 's', titulo: 'T' });
  asociar(reg, { sesion: 's', titulo: 'T', hasta: h('12:00') });
  assert.strictEqual(leeRegistro(reg).length, 1);
  assert.throws(() => asociar(reg, { sesion: '../x', titulo: 'T' }));
  assert.throws(() => asociar(reg, { sesion: 's', titulo: 'T', desde: 'ayer' }));
  assert.throws(() => asociar(reg, { sesion: 's', titulo: 'T', desde: h('12:00'), hasta: h('11:00') }));
  fs.writeFileSync(reg, '{roto');
  assert.throws(() => asociar(reg, { sesion: 's', titulo: 'T' }));
  assert.strictEqual(fs.readFileSync(reg, 'utf8'), '{roto');
});

test('una tarea renombrada conserva lo suyo, sin quitar lo de otra', () => {
  const m = new Map(['Nuevo', 'Viejo', 'Ajeno'].map(n => [n, { titulo: n, salida: 1, entrada: 0, lectura: 0, total: 1, modelos: {}, sesiones: [] }]));
  assert.strictEqual(deTarea(m, 'Nuevo', ['Viejo', 'Ajeno'], new Set(['Ajeno'])).total, 2);
  assert.strictEqual(deTarea(m, 'Sin consumo'), null);
});

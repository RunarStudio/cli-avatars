// node --test : un texto a medias sobre una nota que otro cambia. Nada escrito por otro se pisa sin «Guardar igual», y solo sobre lo que se vio.
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path');
const D = fs.mkdtempSync(path.join(os.tmpdir(), 'tablero-medio-')); process.env.HOME = process.env.USERPROFILE = D; process.env.TABLERO_TASKS_DIR = D; process.env.TABLERO_CONFIG = path.join(D, 'no.json');
const s = require('./server.js'), F = path.join(D, 'N.md'), pon = (c, h = '') => fs.writeFileSync(F, `---\ntype: task\nid: a1b2c3d4\nstatus: active\nnext: Uno\n${h}---\n${c}`), lee = () => fs.readFileSync(F, 'utf8'), choca = fn => ok.throws(fn, e => e.code === 409);
let crearMedio; test.before(async () => { ({ crearMedio } = await import('./medio.js')); }); test.after(() => fs.rmSync(D, { recursive: true, force: true }));

test('sin cambios fuera se guarda sobre lo que había', () => { const m = crearMedio('a\r\nb'); m.mira('a\nb'); ok.equal(m.fuera, false); ok.equal(m.sobre(), 'a\nb'); });
test('con un cambio fuera no se guarda hasta que se elige, y solo sobre lo que se vio', () => {
  const m = crearMedio('a'); m.mira('b'); ok.equal(m.fuera, true); ok.equal(m.sobre(), null); ok.equal(m.encima(), null);
  m.pregunta(); ok.equal(m.encima(), 'b'); m.mira('c'); ok.equal(m.pide, false); ok.equal(m.encima(), null); m.pregunta(); ok.equal(m.encima(), 'c');
});
test('si fuera vuelve a como estaba, no hay nada que preguntar', () => { const m = crearMedio('a'); m.mira('b'); m.pregunta(); m.mira('a'); ok.equal(m.fuera, false); ok.equal(m.sobre(), 'a'); ok.equal(m.encima(), null); });
test('quedarse con lo nuevo deja escribir encima, y volver a lo de uno pregunta otra vez', () => { const m = crearMedio('a'); m.mira('b'); m.pregunta(); m.toma(); ok.equal(m.sobre(), 'b'); m.vuelve(); ok.equal(m.sobre(), null); ok.equal(m.encima(), null); });
test('un texto vacío también cuenta', () => { const m = crearMedio(''); m.mira('b'); m.pregunta(); ok.equal(m.encima(), 'b'); m.mira(''); ok.equal(m.sobre(), ''); const n = crearMedio('a'); n.mira(''); n.pregunta(); ok.equal(n.encima(), ''); });

test('el servidor no pisa un texto cambiado, y «Guardar igual» conserva la cabecera de fuera', () => {
  pon('uno\n'); pon('dos\n', 'due: 2027-01-02\n'); const antes = lee(); choca(() => s.text({ file: 'N.md', old: 'uno\n', body: 'mío' })); ok.equal(lee(), antes);
  s.text({ file: 'N.md', old: 'dos\n', body: 'mío' }); ok.match(lee(), /due: 2027-01-02\n---\nmío\n$/);
  pon('tres\n'); const t = lee(); choca(() => s.text({ file: 'N.md', old: 'dos\n', body: 'mío' })); ok.equal(lee(), t);
});
test('ni un siguiente paso', () => { pon('x\n'); s.update({ file: 'N.md', set: { next: 'De otro' } }); const t = lee(); choca(() => s.update({ file: 'N.md', set: { next: 'Mío' }, expect: { next: 'Uno' } })); ok.equal(lee(), t); s.update({ file: 'N.md', set: { next: 'Mío' }, expect: { next: 'De otro' } }); ok.match(lee(), /next: "?Mío/); });
test('ni un nombre', () => {
  pon('x\n'); s.renombrar({ file: 'N.md', title: 'De otro' }); choca(() => s.renombrar({ file: 'N.md', title: 'Mío', expect: 'N' })); ok.deepEqual(fs.readdirSync(D), ['De otro.md']);
  ok.equal(s.renombrar({ file: 'De otro.md', title: 'Mío', expect: 'De otro' }).file, 'Mío.md');
});

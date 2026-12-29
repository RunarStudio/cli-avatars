// node --test : dónde se guarda lo de respaldo, cuándo se hace una copia y cuáles se quedan. Con carpetas temporales y un reloj de mentira.
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path');
const D = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'tablero-'))); process.env.HOME = process.env.USERPROFILE = path.join(D, 'casa');
test.after(() => fs.rmSync(D, { recursive: true, force: true }));
const guardado = require('./guardado.js'), copias = require('./copias.js');
let n = 0; const caso = (extra = {}) => { const B = path.join(D, 'c' + n++), T = path.join(B, 'tasks'); fs.mkdirSync(T, { recursive: true }); const g = guardado({ tasksDir: T, configPath: path.join(B, 'config.json'), ...extra }); return { B, T, g }; };
const pon = (T, f, x) => fs.writeFileSync(path.join(T, f + '.md'), x), zips = g => { try { return fs.readdirSync(g.carpeta('copias')).sort(); } catch { return []; } };

test('la carpeta: junto a la configuración, otra si se dice, y nunca dentro de las tareas', () => {
  const { B, T, g } = caso(), casa = path.join(D, 'casa', '.tablero-3d', 'respaldo'); ok.equal(path.dirname(g.dir), path.join(B, '.respaldo')); ok.match(path.basename(g.dir), /^tasks-[0-9a-f]{8}$/); ok.equal(g.aviso, '');
  const con = o => guardado({ tasksDir: T, configPath: path.join(B, 'config.json'), ...o });
  ok.equal(path.dirname(con({ respaldoDir: path.join(B, 'otra') }).dir), path.join(B, 'otra'));
  for (const respaldoDir of [T, path.join(T, 'x', 'y'), T + path.sep]) { const m = con({ respaldoDir }); ok.equal(path.dirname(m.dir), path.join(B, '.respaldo')); ok.match(m.aviso, /respaldoDir/); }
  ok.equal(path.dirname(con({ configPath: path.join(T, 'config.json') }).dir), casa);
  ok.equal(path.dirname(con({ respaldoDir: path.join(B, '..tasks') }).dir), path.join(B, '..tasks'));
  if (process.platform !== 'win32') { fs.symlinkSync(T, path.join(B, 'atajo')); ok.equal(path.dirname(con({ respaldoDir: path.join(B, 'atajo', 'z') }).dir), path.join(B, '.respaldo')); ok.equal(con({ tasksDir: path.join(B, 'atajo') }).dir, g.dir); }
  ok.notEqual(con({ tasksDir: path.join(B, 'otras', 'tasks') }).dir, g.dir); ok.deepEqual(fs.readdirSync(T), []);
});
test('una copia solo si algo cambió, también tras reiniciar', () => {
  const { T, g } = caso(); let t = new Date(2026, 11, 25, 10); const c = copias({ TASKS: T, guardado: g, ahora: () => t }), pasa = () => { t = new Date(+t + 36e5); };
  pon(T, 'Una', 'a'); c.haz(); ok.deepEqual(zips(g), ['copia-2026-12-25-100000-1-notas.zip']);
  pasa(); c.haz(); fs.utimesSync(path.join(T, 'Una.md'), t, t); c.haz(); copias({ TASKS: T, guardado: g, ahora: () => t }).haz(); ok.equal(zips(g).length, 1);
  pon(T, 'Una', 'b'); c.haz(); ok.equal(zips(g).length, 2); pasa(); fs.renameSync(path.join(T, 'Una.md'), path.join(T, 'Uno.md')); c.haz(); ok.equal(zips(g).length, 3);
  const e = c.estado(); ok.deepEqual([e.n, e.notas, e.error, e.bytes > 0], [3, 1, '', true]); ok.equal(new Date(e.fecha).getHours(), 12);
});
test('las notas de «adjuntos» van en la copia; las fotos no', () => {
  const { T, g } = caso(), c = copias({ TASKS: T, guardado: g }); pon(T, 'Una', 'a'); fs.mkdirSync(path.join(T, 'adjuntos')); pon(T, 'adjuntos/Ideas', 'b'); fs.writeFileSync(path.join(T, 'adjuntos', 'x.png'), 'foto'); c.haz();
  const l = zips(g), b = fs.readFileSync(path.join(g.carpeta('copias'), l[0])).toString('latin1'); ok.match(l[0], /-2-notas\.zip$/); ok.ok(b.includes('adjuntos/Ideas.md') && !b.includes('x.png'));
});
test('se quedan 24 y una por día de 14 días; la carpeta vacía o borrada no echa a ninguna', () => {
  const { T, g } = caso(); let t; const c = copias({ TASKS: T, guardado: g, ahora: () => t });
  for (let d = 1; d <= 20; d++) for (let h = 8; h < 14; h++) { t = new Date(2026, 10, d, h); pon(T, 'Nota', d + '-' + h); if (h === 10) pon(T, 'De paso', 'x'); c.haz(); fs.rmSync(path.join(T, 'De paso.md'), { force: true }); }
  const l = zips(g), dias = [...new Set(l.map(f => f.slice(6, 16)))]; ok.equal(l.length, 24 + 10); ok.deepEqual([dias.length, dias[0]], [14, '2026-11-07']);
  ok.deepEqual(l.filter(f => f.startsWith('copia-2026-11-10')), ['copia-2026-11-10-100000-2-notas.zip']); // de ese día, la que más notas tiene
  fs.writeFileSync(path.join(g.carpeta('copias'), 'mio.zip'), 'x'); fs.rmSync(T, { recursive: true });
  for (let i = 0; i < 40; i++) { t = new Date(+t + 36e5); c.haz(); } ok.match(c.estado().error, /No encuentro la carpeta/);
  fs.mkdirSync(T); c.haz(); ok.match(c.estado().error, /vacía/); ok.deepEqual(zips(g), [...l, 'mio.zip'].sort());
  pon(T, 'Vuelve', '1'); c.haz(); ok.equal(c.estado().error, ''); ok.ok(zips(g).includes('mio.zip'));
});
test('si no se puede guardar, lo dice y no deja media copia', () => {
  const { B, T, g } = caso(); pon(T, 'Una', 'a'); fs.writeFileSync(path.join(B, '.respaldo'), 'no soy una carpeta'); const c = copias({ TASKS: T, guardado: g }); c.haz(); ok.match(c.estado().error, /No he podido/); ok.equal(c.estado().n, 0);
  const o = caso(), k = copias({ TASKS: o.T, guardado: o.g }); pon(o.T, 'Una', 'a'); const real = fs.renameSync; fs.renameSync = () => { throw Object.assign(new Error('disco lleno'), { code: 'ENOSPC' }); };
  try { k.haz(); } finally { fs.renameSync = real; } ok.match(k.estado().error, /disco lleno/); ok.deepEqual(zips(o.g), []); k.haz(); ok.deepEqual([k.estado().error, k.estado().n], ['', 1]);
});

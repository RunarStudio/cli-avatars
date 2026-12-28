// node --test : «Comprobar» dice si tarea.js responde y, si no, el motivo de verdad. Con programas de mentira en una carpeta temporal.
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path');
const D = fs.mkdtempSync(path.join(os.tmpdir(), 'salud-')); Object.assign(process.env, { HOME: D, APPDATA: D, CLI_AVATARS_DATA_DIR: D });
const { prueba } = require('./salud.js'), config = path.join(D, 'config.json'), tasks = path.join(D, 'tareas'); fs.mkdirSync(tasks);
const falso = (n, s) => { const archivo = path.join(D, n + '.js'); fs.writeFileSync(archivo, s); return { archivo, tasks, config }; };
const todo = d => fs.readdirSync(d, { recursive: true }).sort().map(f => { const s = fs.statSync(path.join(d, f)); return [f, s.isFile() && s.size, s.isFile() && s.mtimeMs]; });
test.after(() => fs.rmSync(D, { recursive: true, force: true }));

test('el de verdad responde, cuenta las tareas y no escribe nada', async () => {
  for (const n of ['Una', 'Dos']) fs.writeFileSync(path.join(tasks, n + '.md'), '---\ntype: task\nstatus: active\ntoca: Me\npriority: medium\n---\n# ' + n + '\n');
  const antes = todo(D), r = await prueba({ tasks, config }); ok.equal(r.bien, true, r.por); ok.equal(r.tareas, 2); ok.deepEqual(todo(D), antes);
});
test('si falla, el error que dio', async () => {
  ok.deepEqual((({ bien, por }) => ({ bien, por }))(await prueba(falso('mal', "console.error('ERROR: la carpeta no existe');process.exit(1)"))), { bien: false, por: 'ERROR: la carpeta no existe' });
  ok.match((await prueba(falso('roto', 'esto no es js('))).por, /^SyntaxError/); ok.match((await prueba(falso('mudo', 'process.exit(3)'))).por, /código 3/);
  ok.match((await prueba({ archivo: path.join(D, 'no-esta.js'), tasks, config })).por, /Cannot find module/);
});
test('si se cuelga, lo corta y lo dice', async () => { const t = Date.now(), r = await prueba({ ...falso('cuelga', "process.on('SIGTERM',()=>{});setInterval(()=>{},1e3)"), tope: 1000 }); ok.equal(r.bien, false); ok.match(r.por, /no ha contestado en 1 segundos?/); ok.ok(Date.now() - t < 5000); });
test('dos clics, una sola prueba, y la siguiente vuelve a mirar', async () => { const q = falso('uno', "require('fs').appendFileSync(__dirname+'/veces','x')"); await Promise.all([prueba(q), prueba(q)]); ok.equal(fs.readFileSync(path.join(D, 'veces'), 'utf8'), 'x'); await prueba(q); ok.equal(fs.readFileSync(path.join(D, 'veces'), 'utf8'), 'xx'); });

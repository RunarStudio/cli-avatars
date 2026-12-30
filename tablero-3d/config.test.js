// node --test : «claudeFolder», la carpeta con la que se abre un chat nuevo de Claude. Puesta, vacía y mal. Con carpetas temporales.
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path'), { spawn } = require('child_process');
const D = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'tablero-'))), env = { ...process.env, HOME: D, USERPROFILE: D, APPDATA: D, LOCALAPPDATA: D }; delete env.TABLERO_ORIGIN;
test.after(() => fs.rmSync(D, { recursive: true, force: true }));
let n = 0; async function lanza(t, claudeFolder, mas) {
  const port = await require('./puerto-libre.js').libre(), c = path.join(D, `config${++n}.json`), T = path.join(D, 'tareas'); fs.mkdirSync(T, { recursive: true }); fs.writeFileSync(c, JSON.stringify({ claudeFolder, ...mas }));
  const s = spawn(process.execPath, [path.join(__dirname, 'server.js'), '--port', port, '--tasks', T, '--config', c], { env, stdio: 'pipe' }); t.after(() => s.kill()); let err = ''; s.stderr.on('data', x => err += x); await new Promise((si, no) => { s.stdout.once('data', si); s.once('exit', no); });
  const e = await (await fetch(`http://localhost:${port}/api/state`)).json(); return { e, err: () => err };
}
const buena = path.join(D, 'mi proyecto ñ'); fs.mkdirSync(buena); fs.writeFileSync(path.join(D, 'archivo'), 'x');

test('puesta: es la del chat nuevo, y el tablero sigue diciendo dónde está él', async t => { const { e, err } = await lanza(t, buena); ok.equal(e.claudeFolder, buena); ok.equal(e.root, __dirname); ok.equal(err(), ''); });
test('«goblinBots» llega limpia, y la versión es la de VERSION', async t => {
  const { e } = await lanza(t, '', { goblinBots: [' Bot Verde ', ''] }); ok.deepEqual(e.goblinBots, ['Bot Verde']); ok.match(e.version, /^\d+\.\d+\.\d+$/); ok.match(fs.readFileSync(path.join(__dirname, 'CHANGELOG.md'), 'utf8'), new RegExp(`^## ${e.version}$`, 'm'));
  ok.deepEqual((await lanza(t, '', { goblinBots: 'mal' })).e.goblinBots, []);
});
test('relativa: desde la carpeta del tablero, como las demás', async t => { const { e } = await lanza(t, '..'); ok.equal(e.claudeFolder, path.dirname(__dirname)); });
for (const v of [undefined, '', '  ', null]) test(`sin definir (${JSON.stringify(v)}): la del tablero, sin avisar`, async t => { const { e, err } = await lanza(t, v); ok.equal(e.claudeFolder, __dirname); ok.equal(err(), ''); });
for (const v of [path.join(D, 'no existe'), path.join(D, 'archivo')]) test('si no es una carpeta, lo dice en la consola y usa la del tablero: ' + path.basename(v), async t => { const { e, err } = await lanza(t, v); ok.equal(e.claudeFolder, __dirname); ok.match(err(), /claudeFolder/); ok.ok(err().includes(v)); });
test('la carpeta de config.json no marca PRUEBA; --tasks sí', async t => {
  const { e } = await lanza(t, ''); ok.equal(e.test, true);
  const port = await require('./puerto-libre.js').libre(), c = path.join(D, 'config-real.json'), T = path.join(D, 'reales'); fs.mkdirSync(T, { recursive: true }); fs.writeFileSync(c, JSON.stringify({ tasksDir: T }));
  const env2 = { ...env }; delete env2.TABLERO_TASKS_DIR;
  const s = spawn(process.execPath, [path.join(__dirname, 'server.js'), '--port', port, '--config', c], { env: env2, stdio: 'pipe' }); t.after(() => s.kill());
  await new Promise((si, no) => { s.stdout.once('data', si); s.once('exit', no); });
  const real = await (await fetch(`http://localhost:${port}/api/state`)).json(); ok.equal(real.test, false);
});

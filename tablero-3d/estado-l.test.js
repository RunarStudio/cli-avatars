// node --test : /api/state sin marca sigue entero; con ligero=1 el recorte y la revisión cubren el estado servido.
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), { spawn } = require('child_process');
const { libre } = require('./puerto-libre.js');
const D = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'tablero-el-')));
test.after(() => fs.rmSync(D, { recursive: true, force: true }));

function pide(port, url) {
  return new Promise((si, no) => {
    const r = http.request({ port, host: '127.0.0.1', path: url, method: 'GET', headers: { host: 'localhost:' + port } }, res => {
      const l = []; res.on('data', b => l.push(b)); res.on('end', () => si({ c: res.statusCode, j: JSON.parse(Buffer.concat(l)) }));
    });
    r.on('error', no); r.end();
  });
}

test('sin ligero el estado trae el rastro; con ligero una hecha vieja sigue con su resumen', async t => {
  const T = path.join(D, 'tareas'); fs.mkdirSync(T, { recursive: true });
  const vieja = new Date(Date.now() - 5 * 864e5).toISOString().slice(0, 10);
  fs.writeFileSync(path.join(T, 'Vieja.md'), `---\ntype: task\nstatus: done\ntoca: Me\npriority: medium\nnext: ya\ncreated: ${vieja}\ncerrada: ${vieja}\n---\n# Vieja\n`);
  fs.writeFileSync(path.join(T, 'Nueva.md'), '---\ntype: task\nstatus: active\ntoca: Me\npriority: medium\nnext: uno\ncreated: 2026-12-01\netiquetas: casa\n---\n# Nueva\n');
  const port = await libre(), env = { ...process.env, HOME: D, USERPROFILE: D, APPDATA: D, LOCALAPPDATA: D }; delete env.TABLERO_ORIGIN;
  const s = spawn(process.execPath, [path.join(__dirname, 'server.js'), '--port', port, '--tasks', T, '--config', path.join(D, 'no.json')], { env, stdio: 'pipe' });
  t.after(() => s.kill());
  await new Promise((si, no) => { s.stdout.once('data', si); s.once('exit', c => no(new Error('exit ' + c))); });
  const plano = await pide(port, '/api/state');
  ok.equal(plano.c, 200); ok.equal(plano.j.rev, undefined);
  const v = plano.j.tasks.find(x => x.file === 'Vieja.md');
  ok.ok(v.rastro); ok.equal(v.floja, undefined); ok.equal(Array.isArray(v.rastro), false);
  const lig = await pide(port, '/api/state?ligero=1');
  ok.ok(lig.j.rev); const lv = lig.j.tasks.find(x => x.file === 'Vieja.md');
  ok.equal(lv.floja, 1); ok.ok(lv.rastro); ok.equal(lv.rastro.reabre, v.rastro.reabre);
  const otra = await pide(port, '/api/state?ligero=1&desde=' + lig.j.rev);
  ok.equal(otra.j.delta, true); ok.equal(otra.j.rev, lig.j.rev);
  fs.writeFileSync(path.join(T, 'Nueva.md'), '---\ntype: task\nstatus: active\ntoca: Me\npriority: medium\nnext: uno\ncreated: 2026-12-01\netiquetas: patio\n---\n# Nueva\n');
  const camb = await pide(port, '/api/state?ligero=1&desde=' + lig.j.rev);
  ok.notEqual(camb.j.rev, lig.j.rev);
  ok.ok((camb.j.delta ? camb.j.tasks : camb.j.tasks).some(x => x.file === 'Nueva.md' && String(x.etiquetas).includes('patio')));
});

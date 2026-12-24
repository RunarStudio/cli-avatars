const test = require('node:test'), ok = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const D = fs.mkdtempSync(path.join(os.tmpdir(), 'tablero-ias-')), G = path.join(D, 'Grok Bot', 'sand-client-persistence'), C = path.join(D, 'config.json');
fs.mkdirSync(G, { recursive: true }); test.after(() => fs.rmSync(D, { recursive: true, force: true }));
const b32 = s => Buffer.from(s).reduce((a, b) => a + b.toString(2).padStart(8, '0'), '').match(/.{1,5}/g).map(x => 'abcdefghijklmnopqrstuvwxyz234567'[parseInt(x.padEnd(5, '0'), 2)]).join('');
function coordina(nombres, coordinator) {
  fs.writeFileSync(path.join(G, b32('cuenta.roster.last-roster') + '.blob'), JSON.stringify({ value: { rows: nombres.map((name, i) => ({ id: 'b' + i, name })) } }));
  fs.writeFileSync(C, JSON.stringify({ coordinator }));
  return JSON.parse(execFileSync(process.execPath, ['-e', `console.log(JSON.stringify(require(${JSON.stringify(path.join(__dirname, 'otras-ias.js'))}).grok().filter(b => b.orq).map(b => b.title)))`], { env: { ...process.env, APPDATA: D, TABLERO_CONFIG: C } }));
}
test('el coordinador se llama Grok Bot o Grok', () => { ok.deepEqual(coordina(['PR Simulator', 'Grok Bot']), ['Grok Bot']); ok.deepEqual(coordina(['PR Simulator', 'Grok']), ['Grok']); });
test('solo hay un coordinador', () => ok.deepEqual(coordina(['Grok', 'Grok Bot', 'Grok Bot 2']), ['Grok Bot']));
test('config.json manda sobre el nombre', () => ok.deepEqual(coordina(['Grok Bot', 'Jefe'], 'jefe'), ['Jefe']));
test('sin ninguno, nadie coordina', () => ok.deepEqual(coordina(['PR Simulator']), []));

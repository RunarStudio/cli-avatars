const test = require('node:test'), ok = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path');
const D = fs.mkdtempSync(path.join(os.tmpdir(), 'tablero-mensajes-')); test.after(() => fs.rmSync(D, { recursive: true, force: true }));
const BIN = path.join(D, 'claude'), SALIDA = path.join(D, 'salida'); process.env.CLAUDE_BIN = BIN;
fs.writeFileSync(BIN, `#!${process.execPath}\nprocess.stdin.resume().on('end', () => process.stdout.write(require('fs').readFileSync(${JSON.stringify(SALIDA)})));`, { mode: 0o755 });
const { enviar } = require('./mensajes.js'), skip = process.platform === 'win32' && 'el Claude de mentira es un script con #!';
// Un Claude de mentira: init, la llamada a SendMessage con su resultado, y el cierre
const claude = (res, fin) => fs.writeFileSync(SALIDA, [
  { type: 'system', subtype: 'init', claude_code_version: '9.9.9' },
  ...(res === undefined ? [] : [{ message: { content: [{ type: 'tool_use', id: 't1', name: 'SendMessage', input: { to: 'Web', message: 'hola' } }] } }, { message: { content: [{ type: 'tool_result', tool_use_id: 't1', content: res }] } }]),
  { type: 'result', ...fin }].map(x => JSON.stringify(x)).join('\n'));
const falla = async t => { const log = t.mock.method(console, 'error', () => {}); let m; await ok.rejects(enviar('Web', 'hola'), e => { m = e.message; return true; }); return { m, log: log.mock.calls.map(c => c.arguments.join(' ')).join('\n') }; };

test('entregado', { skip }, async () => { claude([{ type: 'text', text: '{"success":true,"message":"ok"}' }]); ok.deepEqual(await enviar('Web', 'hola'), { exacto: true }); });
test('el error real de SendMessage se ve y queda en la consola, sin el texto del mensaje', { skip }, async t => {
  claude([{ type: 'text', text: JSON.stringify({ success: false, message: "No agent named 'Web' is reachable.\nCheck the spelling." }) }]);
  const { m, log } = await falla(t);
  ok.match(m, /No agent named 'Web' is reachable\. Check the spelling$/); ok.match(log, /9\.9\.9/); ok.match(log, /No agent named/); ok.ok(!log.includes('hola'));
});
test('un error que no es JSON también se ve', { skip }, async t => { claude('<tool_use_error>InputValidationError: to</tool_use_error>'); ok.match((await falla(t)).m, /: InputValidationError: to$/); });
test('si Claude no llega a llamar a SendMessage, dice por qué', { skip }, async t => { claude(undefined, { is_error: true, result: 'Not logged in' }); ok.match((await falla(t)).m, /^No se pudo enviar: Not logged in$/); });

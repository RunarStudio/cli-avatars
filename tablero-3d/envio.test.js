// node --test : a dónde va cada destino. Claude (chat nuevo) no puede ir a /api/enviar.
const test = require('node:test'), ok = require('node:assert/strict');
let E;
test.before(async () => { E = await import('./envio.js'); });

test('Claude con chat abierto va a /api/enviar; Claude (chat nuevo) abre claude://', () => {
  const abierto = { id: 'local_abc12345', ia: 'Claude', title: 'Panel' };
  const nuevo = { id: 'Claude', ia: 'Claude', title: 'Claude', nochat: true };
  ok.equal(E.viaDestino(abierto, 'hola'), 'viaEnviar');
  ok.equal(E.viaDestino(nuevo, 'hola'), 'newUrl');
  ok.notEqual(E.viaDestino(nuevo, 'hola'), 'viaEnviar');
  ok.match(E.newUrl('Claude', 'Siguiente paso', '/tmp/tablero'), /^claude:\/\/code\/new\?/);
  ok.match(E.newUrl('Claude', 'Siguiente paso', '/tmp/tablero'), /q=Siguiente/);
  ok.match(E.newUrl('Claude', 'Siguiente paso', '/tmp/tablero'), /folder=/);
});

test('Cursor siempre abre un chat nuevo; Grok usa el enlace si cabe', () => {
  const cursor = { id: 'Cursor', ia: 'Cursor', title: 'Cursor', nochat: true };
  const cursorChat = { id: 'cursor_abc12345', ia: 'Cursor', title: 'Lista' };
  const jefe = { id: 'grok_orquestador1', ia: 'Grok', title: 'Grok Bot', orq: true };
  const nora = { id: 'grok_1a2b3c4d5e', ia: 'Grok', title: 'Nora' };
  ok.equal(E.viaDestino(cursor, 'paso'), 'newUrl');
  ok.equal(E.viaDestino(cursorChat, 'paso'), 'newUrl');
  ok.match(E.newUrl('Cursor', 'paso'), /^cursor:\/\/anysphere\.cursor-deeplink\/prompt\?/);
  ok.equal(E.viaDestino(jefe, 'Reparte esta tarea'), 'grokUrl');
  ok.equal(E.viaDestino(nora, 'Sigue con la nota'), 'grokUrl');
  ok.match(E.grokUrl(nora, 'Sigue'), /^grokbot:\/\/app\/v1\/prompt\?/);
  ok.match(E.grokUrl(nora, 'Sigue'), /id=1a2b3c4d5e/);
  ok.equal(E.viaDestino(nora, 'x'.repeat(1001)), 'link');
});

test('sin destino no hay vía', () => {
  ok.equal(E.viaDestino(null, 'x'), '');
  ok.equal(E.viaDestino({ ia: 'Claude', nochat: true }, ''), 'newUrl');
});

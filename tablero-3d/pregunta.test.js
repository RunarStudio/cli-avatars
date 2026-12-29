// node --test : al pulsar una respuesta, la pregunta se pliega antes de que el tablero se vuelva a pintar.
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('node:fs'), { pathToFileURL } = require('node:url');

// movil.js pide three.js y un navegador: aquí, solo lo que usa pregunta.js
const modulo = movil => import('data:text/javascript,' + encodeURIComponent(fs.readFileSync(__dirname + '/pregunta.js', 'utf8')
  .replace(/^import .*'\.\/movil\.js';$/m, `const MOVIL=${movil},llega=c=>!MOVIL||c.ia==='Claude'&&!c.nochat,crece=()=>{};`).replace(/from '\.\//g, `from '${pathToFileURL(__dirname)}/`)));

// Lo justo del navegador para enviar desde una ficha. movil: el aparato no llega a Cursor, y la respuesta se guarda
async function pulsa({ movil = false, nota = true, bandeja = false } = {}) {
  const hecho = [];
  Object.assign(globalThis, { document: { querySelector: () => null, querySelectorAll: () => [], documentElement: { classList: { contains: () => true } } }, setInterval() {} });
  const { crearPregunta } = await modulo(movil);
  const ia = movil ? 'Cursor' : 'Claude', q = { k: 'q1', ids: ['q1'], texto: '¿Sigo?', de: movil ? ia : 'c1', ia, nota: nota && '¿Sigo?', ops: [{ t: 'Sí' }] }, t = { file: 'a.md', title: 'A', path: 'a.md', chat: null };
  const di = s => async () => { hecho.push(s); return s === 'entrega' ? true : { prev: {} }; };
  const p = crearPregunta({ esc: String, IA: {}, open: () => [{ id: 'c1', ia, title: ia }], iaOf: () => ia, orq: () => null, estado: () => ({ bots: [{ id: 'c1', ia, title: ia }], tasks: [t] }), fuente: { de: () => [q], contesta() {} }, drafts: {}, sending: new Set(), deliver: di('entrega'), post: url => di(url)(), say() {}, load: di('load'), tarea: () => t, raiz: () => '', contestada() {}, repinta: () => hecho.push('repinta'), pliega: di('pliega'), apila() {}, espera() {} });
  const el = { isConnected: true, querySelector: s => s === '.penv' ? {} : null, querySelectorAll: () => [] }, v = { file: 'a.md', k: 'q1', pinta() {}, ...(bandeja && { sale() {} }) };
  p.ficha(v); p.enlaza(v, el);
  el.onclick({ target: { closest: s => s === 'button' ? { dataset: { op: '0' } } : null } });
  for (let i = 0; i < 50; i++) await null;
  return hecho.join(' ');
}

test('una pregunta de la nota se pliega antes de releer las tareas, y una sola vez', async () => {
  ok.equal(await pulsa(), 'entrega /api/contestada pliega load repinta');
});
test('una pregunta de un chat se pliega antes de repintar', async () => {
  ok.equal(await pulsa({ nota: false }), 'entrega pliega repinta');
});
test('la que se guarda para Cursor desde el móvil se pliega igual', async () => {
  ok.equal(await pulsa({ movil: true }), '/api/guardada pliega load repinta');
});
test('la bandeja ya la pliega al enviar: su «✓ Contestada» se queda a la vista', async () => {
  ok.equal(await pulsa({ bandeja: true }), 'entrega /api/contestada load repinta');
});

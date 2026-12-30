// node --test : cuándo llega un recordatorio y qué se escribe. Sin navegador.
const test = require('node:test'), ok = require('node:assert/strict');
let R, S; test.before(async () => { R = await import('./recordar.js'); S = (await import('./preguntas-extra.js')).sello; });
const AHORA = new Date(2026, 11, 30, 18, 0).getTime(), tarea = o => ({ file: 'a.md', status: 'active', toca: 'Claude', recordar: S(AHORA), firmas: [], ...o });
test('llega a su hora, no antes; una hecha no recuerda', () => {
  ok.equal(R.llego(tarea(), AHORA - 1), false); ok.equal(R.llego(tarea(), AHORA), true); ok.equal(R.llego(tarea({ recordar: '~' + S(AHORA + 9e6) }), AHORA), true); ok.equal(R.llego(tarea({ status: 'done' }), AHORA), false); ok.equal(R.llego(tarea({ recordar: '' }), AHORA), false);
});
test('aparcada o en espera vuelve a «Me toca»; la firmada por una IA y las demás se quedan', () => {
  const de = o => R.alLlegar(tarea(o), 'Me'), s = '~' + S(AHORA);
  ok.deepEqual(de(), { recordar: s }); ok.deepEqual(de({ status: 'waiting', toca: 'Ana' }), { recordar: s, status: 'active', toca: 'Me' }); ok.deepEqual(de({ status: 'parked', aparque: 'luego' }), { recordar: s, status: 'active', toca: 'Me', aparque: '' });
  ok.deepEqual(de({ status: 'waiting', firmas: [{ viva: true }] }), { recordar: s }); ok.deepEqual(de({ status: 'waiting', firmas: [{ viva: false }] }).status, 'active');
});
test('un recordatorio cuenta como «te toca», y una pregunta manda sobre él', async () => {
  const { crearTurno } = await import('./turno.js'), de = q => crearTurno({ zona: () => 'claude', preguntas: () => q, recuerdo: () => true }); ok.equal(de([]).de(tarea()).por, 'recuerdo'); ok.equal(de([{ ia: 'Grok' }]).de(tarea()).por, 'pregunta'); ok.equal(de([]).dice(tarea(), 'Me'), 'Te toca a ti: pediste volver a ella');
});

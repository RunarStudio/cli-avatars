// node --test : llamar a varias IAs de una vez, y los chats nuevos que quedan por vincular. Sin navegador: lo de fuera es de mentira.
const test = require('node:test'), ok = require('node:assert/strict');
let crearVarias, crearRelevos;
test.before(async () => { ({ crearVarias } = await import('./varias.js')); ({ crearRelevos } = await import('./relevos.js')); });
const deja = () => new Promise(r => setTimeout(r, 5));

function monta({ alcanza = ['Claude'], como = {}, entra = async () => true } = {}) {
  const llamadas = [], T = { file: 'a.md' };
  const v = crearVarias({ esc: s => s, IA: { Claude: '', Cursor: '', Grok: '' }, nombre: w => w, tarea: f => (f === T.file ? T : null), entra, alcanza: (t, w) => alcanza.includes(w), ocupada: () => false,
    una: async (t, w, parte) => { llamadas.push(w); await deja(); if (como[w] === 'peta') throw Error('se rompió'); if (como[w]) parte.por = 'motivo'; return como[w] || (w === 'Claude' ? 'entregado' : 'abierto'); }, pinta() {}, abre() {}, copia() {} });
  const pulsa = (k, x = '', veces) => v.pulsa(T, { dataset: { [k]: x } }, veces);
  return { v, T, llamadas, pulsa, marca: l => { pulsa('varias'); for (const w of ['Claude', 'Cursor', 'Grok']) if (l.includes(w) !== v.marcadas(T).includes(w)) pulsa('marca', w); }, estado: () => v.ronda(T)?.map(x => x.w + ':' + x.como).join(' ') };
}

test('la que se alcanza sale ya; las demás, cada una con su clic', async () => {
  const x = monta(); x.marca(['Claude', 'Cursor', 'Grok']); await x.pulsa('lanza'); await deja(); await deja();
  ok.deepEqual(x.llamadas, ['Claude']); ok.equal(x.estado(), 'Claude:entregado Cursor:falta Grok:falta');
  await x.pulsa('sigue'); ok.equal(x.estado(), 'Claude:entregado Cursor:abierto Grok:falta');
  await x.pulsa('sigue'); ok.deepEqual(x.llamadas, ['Claude', 'Cursor', 'Grok']);
});
test('sin ninguna a la que llegar, el primer clic ya abre la primera', async () => {
  const x = monta(); x.marca(['Cursor', 'Grok']); await x.pulsa('lanza'); ok.equal(x.estado(), 'Cursor:abierto Grok:falta');
});
test('si una falla, las demás siguen, y se puede reintentar solo esa', async () => {
  for (const c of ['fallo', 'peta']) {
    const x = monta({ como: { Claude: c } }); x.marca(['Claude', 'Cursor']); await x.pulsa('lanza'); await deja(); await deja();
    ok.equal(x.estado(), 'Claude:fallo Cursor:falta'); await x.pulsa('sigue'); ok.equal(x.estado(), 'Claude:fallo Cursor:abierto');
    await x.pulsa('otra', 'Claude'); ok.deepEqual(x.llamadas, ['Claude', 'Cursor', 'Claude']);
  }
});
test('un doble clic no manda nada dos veces', async () => {
  const x = monta(); x.marca(['Claude', 'Cursor']); const a = x.pulsa('lanza'), b = x.pulsa('lanza'); await a; await b; x.pulsa('otra', 'Claude'); await deja(); await deja();
  ok.deepEqual(x.llamadas, ['Claude']); x.pulsa('otra', 'Claude'); await deja(); ok.deepEqual(x.llamadas, ['Claude']);
  const c = x.pulsa('sigue'), d = x.pulsa('sigue'); await c; await d; ok.deepEqual(x.llamadas, ['Claude', 'Cursor']);
  const y = monta({ alcanza: [] }); y.marca(['Claude', 'Cursor', 'Grok']); await y.pulsa('lanza'); await y.pulsa('sigue', '', 1); await y.pulsa('sigue', '', 2); ok.deepEqual(y.llamadas, ['Claude', 'Cursor']);
});
test('si no se sabe si llegó, no se ofrece repetirlo', async () => {
  const x = monta({ como: { Claude: 'duda' } }); x.marca(['Claude', 'Cursor']); await x.pulsa('lanza'); await deja(); await deja(); await x.pulsa('otra', 'Claude'); ok.deepEqual(x.llamadas, ['Claude']);
});
test('si no se pudo escribir en la nota, no se llama a nadie', async () => {
  const x = monta({ entra: async () => false }); x.marca(['Claude', 'Cursor']); await x.pulsa('lanza'); ok.deepEqual(x.llamadas, []); ok.equal(x.estado(), undefined);
});
test('una tarea que cambia de nombre a mitad conserva su tanda', async () => {
  const x = monta(); x.marca(['Claude', 'Cursor']); await x.pulsa('lanza'); await deja(); await deja();
  x.T.file = 'b.md'; x.v.muda(m => { m['b.md'] = m['a.md']; delete m['a.md']; }); await x.pulsa('sigue'); ok.equal(x.estado(), 'Claude:entregado Cursor:abierto');
});

function relevos(guardado) {
  const caja = { relevo: guardado }, S = { chats: [], tasks: [{ file: 'a.md', team: [] }, { file: 'b.md', team: [] }] }, hecho = []; let dice = '', acts = [];
  const r = crearRelevos({ store: { get: (k, v) => caja[k] ?? v, set: (k, v) => { caja[k] = v; } }, estado: () => S, tarea: f => S.tasks.find(t => t.file === f), say: (m, a) => { dice = m; acts = a; }, viendo: () => dice,
    vincula: (t, c) => hecho.push(['vincula', t.file, c.id]), suma: (t, c) => hecho.push(['suma', t.file, c.id]), quieto: () => false });
  return { r, S, hecho, caja, dice: () => dice, calla: () => { dice = ''; }, otro: m => { dice = m; acts = []; }, pulsa: i => { const f = acts[i][1]; dice = ''; f(); } };
}
const chat = (id, ia, ms = 1000) => ({ id, ia, title: id, created: Date.now() + ms });

test('dos chats nuevos se ofrecen los dos, uno detrás de otro', () => {
  const x = relevos(); x.r.pon('a.md', 'Claude'); x.r.pon('a.md', 'Cursor', 1); x.S.chats = [chat('c1', 'Claude'), chat('u1', 'Cursor')];
  x.r.mira(); ok.match(x.dice(), /c1/); x.r.mira(); ok.match(x.dice(), /c1/); x.pulsa(0); x.r.mira(); ok.match(x.dice(), /u1/); x.pulsa(0);
  ok.deepEqual(x.hecho, [['vincula', 'a.md', 'c1'], ['suma', 'a.md', 'u1']]); ok.deepEqual(x.caja.relevo, []);
});
test('un aviso encima no se lleva la oferta; dejarla pasar, sí', () => {
  const x = relevos(); x.r.pon('a.md', 'Claude'); x.S.chats = [chat('c1', 'Claude')]; x.r.mira(); x.otro('Guardado'); x.r.mira(); ok.equal(x.dice(), 'Guardado'); x.calla(); x.r.mira(); ok.match(x.dice(), /c1/);
  x.calla(); x.r.mira(); ok.equal(x.dice(), '');
});
test('«No» pasa al siguiente, y un chat que ya está en una tarea no se ofrece', () => {
  const x = relevos(); x.r.pon('a.md', 'Claude'); x.r.pon('b.md', 'Claude'); x.S.chats = [chat('c1', 'Claude'), chat('c2', 'Claude', 2000)];
  x.r.mira(); x.pulsa(1); ok.match(x.dice(), /c2/); x.pulsa(0); x.S.tasks[0].chat = { id: 'c2' }; x.r.mira(); ok.match(x.dice(), /c1.*/); x.pulsa(0); ok.deepEqual(x.hecho, [['vincula', 'a.md', 'c2'], ['vincula', 'b.md', 'c1']]);
});
test('lee el que dejó la versión anterior, y olvida los de hace más de una hora', () => {
  const x = relevos({ file: 'a.md', at: Date.now() - 1000, ia: 'Claude' }); x.S.chats = [chat('c1', 'Claude')]; x.r.mira(); ok.match(x.dice(), /c1/);
  const y = relevos({ file: 'a.md', at: Date.now() - 4e6, ia: 'Claude' }); y.S.chats = [chat('c1', 'Claude')]; y.r.mira(); ok.equal(y.dice(), '');
});

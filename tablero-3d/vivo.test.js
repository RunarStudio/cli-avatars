// node --test : el aviso en vivo abre un flujo y solo empuja cuando la marca cambia.
const test = require('node:test'), ok = require('node:assert/strict');
const http = require('http'), { crearVivo } = require('./vivo.js'), { libre } = require('./puerto-libre.js');

test('el flujo manda el cambio y el latido no hace falta para abrirlo', async t => {
  const vivo = crearVivo(), port = await libre();
  const srv = http.createServer((q, r) => vivo.abre(q, r));
  await new Promise(si => srv.listen(port, '127.0.0.1', si));
  t.after(() => { srv.closeAllConnections?.(); srv.close(); });
  const trozos = [];
  await new Promise((si, no) => {
    const q = http.get({ port, path: '/' }, r => {
      ok.equal(r.headers['content-type'], 'text/event-stream; charset=utf-8');
      ok.equal(r.headers['x-accel-buffering'], 'no');
      r.on('data', d => { trozos.push(d.toString()); if (trozos.join('').includes('cambio')) { q.destroy(); si(); } });
      r.on('error', no);
      setTimeout(() => { vivo.mira('a'); vivo.mira('b'); }, 30);
    });
    q.on('error', no);
  });
  ok.match(trozos.join(''), /retry: 4000/);
  ok.match(trozos.join(''), /data: cambio/);
});

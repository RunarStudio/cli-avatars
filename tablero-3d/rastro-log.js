// Cada guardado del tablero deja quién escribió y en qué columna quedó. Las versiones no guardan un cambio que solo mueve el estado.
const fs = require('fs'), path = require('path');
const TOPE = 40;

module.exports = function rastroLog({ guardado, parse, OWNER }) {
  const ruta = file => path.join(guardado.carpeta('rastro'), file.replace(/\.md$/, '') + '.json');
  function lee(file) {
    try { const j = JSON.parse(fs.readFileSync(ruta(file), 'utf8')); return Array.isArray(j) ? j : []; } catch { return []; }
  }
  // antes: la nota que había. Sin ella, o sin cambio, el paso no dice nada de la prioridad
  function apunta(file, txt, por, antes) {
    const p = parse(txt) || { o: {}, body: txt }, a = antes && parse(antes), prio = a && [a.o.priority || 'medium', p.o.priority || 'medium'];
    const paso = { t: Date.now(), quien: por ? por.ia + (por.bot ? ' · ' + por.bot : '') : OWNER, status: p.o.status || 'active', next: p.o.next || '', toca: p.o.toca || '', body: String(p.body || '').replace(/\r\n?/g, '\n'), ...(prio && prio[0] !== prio[1] && { prio }) };
    const l = lee(file), u = l.at(-1);
    if (u && !paso.prio && u.quien === paso.quien && u.status === paso.status && u.next === paso.next && u.toca === paso.toca && u.body === paso.body) return;
    l.push(paso);
    try { fs.writeFileSync(ruta(file), JSON.stringify(l.slice(-TOPE))); } catch (e) { console.error('No he podido apuntar el rastro de una nota: ' + e.message); require('./errores.js')(guardado).apunta(e); }
  }
  function mueve(a, b) {
    try { if (fs.existsSync(ruta(a))) fs.renameSync(ruta(a), ruta(b)); } catch {}
  }
  return { lee, apunta, mueve };
};

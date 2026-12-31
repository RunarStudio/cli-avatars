// Cada guardado del tablero deja quién escribió y en qué columna quedó. Las versiones no guardan un cambio que solo mueve el estado.
const fs = require('fs'), path = require('path');
const TOPE = 40;

module.exports = function rastroLog({ guardado, parse, OWNER }) {
  const ruta = file => path.join(guardado.carpeta('rastro'), file.replace(/\.md$/, '') + '.json');
  function lee(file) {
    try { const j = JSON.parse(fs.readFileSync(ruta(file), 'utf8')); return Array.isArray(j) ? j : []; } catch { return []; }
  }
  // antes: la nota que había. Si no es lo último apuntado, la cambió alguien fuera del tablero: va primero y sin nombre, para no culpar a quien guarda ahora
  function apunta(file, txt, por, antes) {
    const p = parse(txt) || { o: {}, body: txt }, a = antes && parse(antes), prio = a && [a.o.priority || 'medium', p.o.priority || 'medium'];
    const foto = n => ({ t: Date.now(), quien: '', status: n.o.status || 'active', next: n.o.next || '', toca: n.o.toca || '', body: String(n.body || '').replace(/\r\n?/g, '\n') }), igual = (x, y) => x.status === y.status && x.next === y.next && x.toca === y.toca && x.body === y.body;
    const paso = { ...foto(p), quien: por ? por.ia + (por.bot ? ' · ' + por.bot : '') : OWNER, ...(prio && prio[0] !== prio[1] && { prio }) };
    const l = lee(file); if (a && !(l.length && igual(l.at(-1), foto(a)))) l.push(foto(a));
    const u = l.at(-1);
    if (u && !paso.prio && u.quien === paso.quien && igual(u, paso)) return;
    l.push(paso);
    try { fs.writeFileSync(ruta(file), JSON.stringify(l.slice(-TOPE))); } catch (e) { console.error('No he podido apuntar el rastro de una nota: ' + e.message); require('./errores.js')(guardado).apunta(e); }
  }
  function mueve(a, b) {
    try { if (fs.existsSync(ruta(a))) fs.renameSync(ruta(a), ruta(b)); } catch {}
  }
  return { lee, apunta, mueve };
};

// «Comprobar» de Ajustes: arranca una vez «tarea.js lista», que solo lee, como haría una IA, y dice si responde o por qué no.
// Argumentos fijos, sin shell y solo cuando se pulsa.
const { execFile } = require('child_process'), path = require('path');
const desde = Date.now() - Math.round(process.uptime() * 1e3);
let va = null;

function prueba({ tasks, config, archivo = path.join(__dirname, 'tarea.js'), tope = 10e3 }) {
  return va ??= new Promise(ok => {
    const t = Date.now();
    execFile(process.execPath, [archivo, 'lista', '--tasks', tasks, '--config', config], { timeout: tope, killSignal: 'SIGKILL', windowsHide: true, maxBuffer: 8e6 }, (e, out, err) => {
      const ms = Date.now() - t, dice = String(err).split(/\r?\n/).map(l => l.trim()).filter(Boolean);
      if (!e) return ok({ bien: true, ms, tareas: out.split(/\r?\n/).filter(Boolean).length });
      if (e.killed && ms >= tope) return ok({ bien: false, ms, por: `no ha contestado en ${Math.round(tope / 1e3)} segundos` });
      ok({ bien: false, ms, por: (dice.find(l => /^(ERROR|\w*Error)\b/.test(l)) || dice.at(-1) || (typeof e.code === 'number' ? `ha salido con el código ${e.code}` : e.message)).slice(0, 300) });
    });
  }).finally(() => va = null);
}
module.exports = { desde, prueba };

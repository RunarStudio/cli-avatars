// La nota privada de cada tarea: solo para el dueño, en la página. Va fuera de la carpeta de tareas y nada más la lee: ni el estado, ni las versiones, ni las copias, ni el ZIP, ni «tarea.js».
const fs = require('fs'), path = require('path');
const TOPE = 20000, APARTE = 'privada.txt';
module.exports = function privada({ guardado, Bad, actual }) {
  const ruta = file => path.join(guardado.dir, 'privadas', file.slice(0, -3) + '.txt');
  const de = file => { try { return fs.readFileSync(ruta(file), 'utf8'); } catch (e) { if (e.code === 'ENOENT') return ''; throw e; } };
  const lee = file => ({ texto: de(actual(file)) });
  function pon({ file, old, texto }) {
    file = actual(file); if (typeof texto !== 'string' || typeof old !== 'string') throw new Bad(400, 'Falta el texto');
    if (texto.length > TOPE) throw new Bad(400, `Caben ${TOPE} letras en una nota privada`); texto = texto.replace(/\r\n?/g, '\n');
    if (de(file) !== old) throw new Bad(409, 'La nota privada ha cambiado en otro sitio');
    if (texto.trim()) { guardado.carpeta('privadas'); guardado.escribe(ruta(file), texto); } else { fs.rmSync(ruta(file), { force: true }); texto = ''; }
    return { texto };
  }
  // Si algo falla, lo de la tarea sigue adelante y la nota privada se queda donde estaba
  const sinParar = fn => (...a) => { try { fn(...a); } catch (e) { console.error('No he podido mover una nota privada: ' + e.message); require('./errores.js')(guardado).apunta(e); } };
  // Nunca se pisa ni se borra: la de una tarea que ya no está se aparta, y la nueva con su nombre empieza limpia
  const aparta = file => { if (fs.existsSync(ruta(file))) fs.renameSync(ruta(file), ruta(`${Date.now()} ${file}`)); };
  const mueve = (a, b) => { const esta = fs.existsSync(ruta(a)); if (!esta || !fs.existsSync(ruta(b)) || fs.statSync(ruta(a)).ino !== fs.statSync(ruta(b)).ino) aparta(b); if (esta) fs.renameSync(ruta(a), ruta(b)); };
  const saca = (file, d) => { if (fs.existsSync(ruta(file))) fs.renameSync(ruta(file), path.join(path.dirname(d), APARTE)); };
  const trae = (d, file) => { aparta(file); const p = path.join(path.dirname(d), APARTE); if (fs.existsSync(p)) { guardado.carpeta('privadas'); fs.renameSync(p, ruta(file)); } };
  // Sigue a la tarea en lo mismo que sus versiones: al nacer, al cambiar de nombre, a la papelera y de vuelta
  const sigue = v => { const con = (k, fn) => (...a) => { v[k](...a); sinParar(fn)(...a); }; return { ...v, nueva: con('nueva', aparta), mueve: con('mueve', mueve), saca: con('saca', saca), trae: con('trae', trae), olvida: con('olvida', aparta) }; };
  return { lee, pon, sigue };
};

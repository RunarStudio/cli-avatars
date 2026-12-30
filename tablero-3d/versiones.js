// Las versiones anteriores de cada nota: cómo estaba antes de cada cambio de su texto o de lo que pone el dueño. Fuera de la carpeta de tareas.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const TOPE = 30, SEGUIDOS = 6e5, CAMPOS = ['next', 'priority', 'due', 'etiquetas'], NOMBRE = /^(\d{13})_(.*)\.md$/;
const lf = s => s.replace(/\r\n?/g, '\n'), firma = e => crypto.createHash('sha1').update(JSON.stringify(e)).digest('hex');
// Mismo texto salvo las casillas: entre las dos solo hay cambios pequeños
const marcas = s => s.replace(/^(\s*(?:[-*+]|\d+[.)])\s+\[)[ xX]\]/gm, '$1]'), pequeno = (a, b) => a.next === b.next && marcas(a.body) === marcas(b.body);

module.exports = function versiones({ TASKS, OWNER, Bad, guardado, parse, antiguos, titular }) {
  let error = ''; const errores = require('./errores.js')(guardado);
  const ruta = (...n) => path.join(guardado.dir, 'versiones', ...n), leeV = (file, x) => fs.readFileSync(ruta(file, x.v), 'utf8');
  const hay = file => { try { return fs.readdirSync(ruta(file)).sort().flatMap(v => { const m = NOMBRE.exec(v); return m ? [{ v, t: +m[1], quien: m[2] }] : []; }); } catch { return []; } };
  // Lo que se guarda y se devuelve: el texto, con el título de hoy, y los campos del dueño
  const llamada = (file, txt) => [file.slice(0, -3), ...antiguos(parse(txt)?.o || {})];
  function esencia(txt, [hoy, ...antes]) {
    const p = parse(txt) || { o: {}, body: txt }; return { body: antes.reduce((b, a) => titular(b, a, hoy), lf(p.body)).replace(/\n*$/, '\n'), ...Object.fromEntries(CAMPOS.map(k => [k, p.o[k] || (k === 'priority' ? 'medium' : '')])) };
  }
  // Si falla, el cambio de la nota sigue adelante
  const sinParar = fn => (...a) => { try { fn(...a); error = ''; } catch (e) { error = 'No he podido guardar la versión anterior de una nota: ' + e.message; console.error(error); errores.apunta(e); } };
  function pon(file, b, t, quien) {
    const u = hay(file).at(-1); t = Math.max(Math.floor(t), u ? u.t + 1 : 0);
    guardado.escribe(path.join(guardado.carpeta('versiones', file), `${String(t).padStart(13, '0')}_${quien.replace(/[\\/:*?"<>|\x00-\x1f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60)}.md`), b);
  }
  // Justo antes de escribir: si lo que hay no es lo último guardado, alguien la cambió fuera del tablero
  const previa = sinParar(file => {
    const f = path.join(TASKS, file), b = fs.readFileSync(f), txt = b.toString('utf8'), n = llamada(file, txt), u = hay(file).at(-1);
    if (!u || firma(esencia(leeV(file, u), n)) !== firma(esencia(txt, n))) pon(file, b, fs.statSync(f).mtimeMs, '');
  });
  const luego = sinParar((file, txt, por) => {
    const n = llamada(file, txt), e = esencia(txt, n), de = x => esencia(leeV(file, x), n), u = hay(file).at(-1); if (u && firma(de(u)) === firma(e)) return;
    pon(file, txt, Date.now(), por ? por.ia + (por.bot ? ' · ' + por.bot : '') : OWNER);
    const l = hay(file), [a, b, c] = l.slice(-3), quita = x => { fs.rmSync(ruta(file, x.v), { force: true }); l.splice(l.indexOf(x), 1); };
    if (c && b.quien === c.quien && c.t - b.t < SEGUIDOS && pequeno(de(a), de(b)) && pequeno(de(b), de(c))) quita(b);
    // Sobra primero la que tiene su texto en la siguiente; luego, la que menos duró. Las últimas se quedan
    while (l.length > TOPE) { const v = l.slice(0, -5).map((x, i) => ({ x, dura: l[i + 1].t - x.t, igual: pequeno(de(x), de(l[i + 1])) })); quita(v.sort((p, q) => q.igual - p.igual || p.dura - q.dura)[0].x); }
  });
  // La historia de una nota que ya no está se aparta: la nueva con su nombre empieza limpia
  const aparta = file => { if (fs.existsSync(ruta(file))) fs.renameSync(ruta(file), ruta(`${Date.now()} ${file}`)); };
  const nueva = sinParar((file, txt, por) => { aparta(file); luego(file, txt, por); });
  const mueve = sinParar((a, b) => {
    const esta = fs.existsSync(ruta(a)); if (!esta || !fs.existsSync(ruta(b)) || fs.statSync(ruta(a)).ino !== fs.statSync(ruta(b)).ino) aparta(b);
    if (esta) fs.renameSync(ruta(a), ruta(b));
  });
  // A la papelera y de vuelta
  const saca = sinParar((file, d) => { if (fs.existsSync(ruta(file))) fs.renameSync(ruta(file), d); });
  const trae = sinParar((d, file) => { aparta(file); if (fs.existsSync(d)) { guardado.carpeta('versiones'); fs.renameSync(d, ruta(file)); } });
  const olvida = sinParar(file => fs.rmSync(ruta(file), { recursive: true, force: true }));

  // Lo que ve la página: solo las que no son como está ahora, sin repetir, la más nueva primero
  function abre(file) { const f = path.join(TASKS, file), txt = fs.readFileSync(f, 'utf8'), n = llamada(file, txt); return { f, n, e: esencia(txt, n) }; }
  function lista(file) {
    const { f, n, e } = abre(file), ya = new Set([firma(e)]), todas = hay(file).reverse().map(x => ({ ...x, e: esencia(leeV(file, x), n) })), u = todas[0], suya = u && firma(u.e) === firma(e);
    return { ahora: { firma: firma(e), t: suya ? u.t : Math.floor(fs.statSync(f).mtimeMs), quien: suya ? u.quien : '' }, l: todas.filter(x => !ya.has(firma(x.e)) && ya.add(firma(x.e))).map(({ v, t, quien, e: x }) => ({ v, t, quien, cambia: Object.keys(e).filter(k => e[k] !== x[k]) })) };
  }
  function una(file, v) {
    const { n, e } = abre(file), x = v && hay(file).find(x => x.v === v); if (v && !x) throw new Bad(404, 'Esa versión ya no está');
    return { antes: x && esencia(leeV(file, x), n), ahora: e, firma: firma(e) };
  }
  // Instantáneas en orden, con el estado y la columna de cada una. Sirve para el rastro; no inventa quién escribió
  function pasos(file) {
    const f = path.join(TASKS, file); let txt; try { txt = fs.readFileSync(f, 'utf8'); } catch { return []; }
    const lee = raw => { const p = parse(raw) || { o: {}, body: raw }; return { status: p.o.status || 'active', next: p.o.next || '', toca: p.o.toca || '', body: lf(p.body || '') }; };
    const l = hay(file).map(x => ({ t: x.t, quien: x.quien, ...lee(leeV(file, x)) }));
    const ahora = lista(file).ahora, cur = lee(txt), u = l.at(-1);
    if (!u || u.status !== cur.status || u.next !== cur.next || u.toca !== cur.toca || u.body !== cur.body) l.push({ t: ahora.t, quien: ahora.quien, ...cur });
    else if (!u.quien && ahora.quien) u.quien = ahora.quien;
    return l;
  }
  return { CAMPOS, previa, luego, nueva, mueve, saca, trae, olvida, lista, una, pasos, error: () => error };
};

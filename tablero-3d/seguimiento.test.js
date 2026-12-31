// node --test : las 8 ideas de seguimiento y cola (visita, 48 h, cola, bloqueos, línea, hoy, IAs paradas, exportar).
const test = require('node:test'), ok = require('node:assert/strict');

const AHORA = Date.parse('2026-12-28T18:00:00');
const H = 36e5;
const tarea = (o = {}) => ({ file: 'a.md', title: 'A', status: 'active', toca: 'Me', priority: 'high', next: 'Seguir', created: '2026-12-20', mtime: AHORA - 2 * H, body: '', firmas: [], ...o });
const zona = t => t.status === 'done' ? 'done' : t.status === 'parked' ? 'parked' : t.status === 'waiting' ? 'wait' : t.toca === 'Me' ? 'mine' : 'claude';

async function mods() {
  const S = await import('./seguimiento.js'), L = await import('./linea-tiempo.js');
  return { ...S, lineaTiempo: L.lineaTiempo, htmlLinea: L.htmlLinea };
}

test('#1 ventana flotante: Cerrar deja el diff, Aceptar lo da por visto, sin empujar el tablero', async () => {
  const fs = require('node:fs'), path = require('node:path');
  const js = fs.readFileSync(path.join(__dirname, 'seguimiento.js'), 'utf8');
  const css = fs.readFileSync(path.join(__dirname, 'seguimiento.css'), 'utf8');
  const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  ok.match(js, /document\.body\.insertAdjacentHTML\('beforeend'/);
  ok.match(js, /id="seg-aviso"[^>]*role="dialog"/);
  ok.match(js, /id="seg-aviso-tit">Desde tu última visita/);
  ok.match(js, /id="seg-cerrar">Cerrar/);
  ok.match(js, /id="seg-visto"[^>]*>Aceptar/);
  ok.match(js, /id="seg-aviso-x"[^>]*aria-label="Cerrar"/);
  ok.doesNotMatch(js, /Marcar visto/);
  const tira = /insertAdjacentHTML\('afterend', `([\s\S]*?)`\);/.exec(js)?.[1] || '';
  ok.ok(tira.includes('id="seguimiento"'));
  ok.doesNotMatch(tira, /seg-aviso/);
  ok.match(js, /function cierraAviso\(\) \{ avisoAbierto = false; pinta\(\); \}/);
  ok.match(js, /\$\('#seg-visto'\)\.onclick = marcaVisto/);
  ok.match(js, /\$\('#seg-cerrar'\)\.onclick = cierraAviso/);
  ok.match(js, /\$\('#seg-aviso-x'\)\.onclick = cierraAviso/);
  ok.match(js, /cierraAviso\(\); abre\(b\.dataset\.f\)/);
  ok.match(js, /avisoAbierto = false; cierraCajas\(\)/);
  ok.match(html, /seguimiento\.cierra\(\)/);
  ok.match(css, /#seg-aviso\{position:fixed/);
  ok.match(css, /max-width:440px/);
  ok.match(css, /max-height:min\(72vh,540px\)/);
  ok.match(css, /#seg-aviso>ul\{[^}]*overflow:auto/);
  ok.match(css, /\.movil #seg-aviso\{width:calc\(100vw - 24px\)/);
  ok.match(css, /#seg-aviso\{width:calc\(100vw - 24px\)/);
  ok.match(css, /html\.quieto #seg-aviso/);
  ok.match(css, /\.movil #seg-cerrar,\.movil #seg-visto/);
  ok.doesNotMatch(css, /#seg-aviso\{flex:1 1 100%/);
});

test('#1 los movimientos dicen el nombre de la columna, y cambiar de estado sin cambiar de columna no es moverse', async () => {
  const { fotoTablero, diffVisita, htmlMovida } = await mods();
  const dice = (a, b) => diffVisita(fotoTablero([a], zona), fotoTablero([b], zona)).movidas.map(htmlMovida).join();
  ok.equal(dice(tarea(), tarea({ toca: 'Claude' })), ' <small>Me toca → IAs</small>');
  ok.equal(dice(tarea({ status: 'waiting' }), tarea({ status: 'parked' })), ' <small>Otros / espera → Aparcado</small>');
  ok.equal(dice(tarea({ status: 'done' }), tarea()), ' <small>Hecho → Me toca</small>');
  ok.equal(diffVisita({ 'a.md': { s: 'active', z: 'wait' } }, { 'a.md': { s: 'waiting', z: 'wait' } }).n, 0);
  // Sin columna, el estado
  ok.equal(diffVisita({ 'a.md': { s: 'waiting', z: '' } }, { 'a.md': { s: 'active', z: '' } }).movidas.map(htmlMovida).join(), ' <small>Otros / espera → Activa</small>');
  // La foto guardada sigue con sus claves: la de antes de actualizar se compara igual
  ok.equal(fotoTablero([tarea()], zona)['a.md'].z, 'mine');
});

test('#1 foto y diff desde la última visita: movidas, preguntadas y cerradas', async () => {
  const { fotoTablero, diffVisita } = await mods();
  const a = tarea({ file: 'm.md', title: 'Mover' }), b = tarea({ file: 'p.md', title: 'Pregunta', toca: 'Claude' }), c = tarea({ file: 'c.md', title: 'Cerrar' });
  const antes = fotoTablero([a, b, c], zona);
  const despues = fotoTablero([
    tarea({ file: 'm.md', title: 'Mover', toca: 'Claude' }),
    tarea({ file: 'p.md', title: 'Pregunta', toca: 'Claude', pregunta: '¿Sigo?' }),
    tarea({ file: 'c.md', title: 'Cerrar', status: 'done' }),
  ], zona);
  const d = diffVisita(antes, despues);
  ok.equal(d.n, 3);
  ok.equal(d.movidas[0].file, 'm.md'); ok.equal(d.movidas[0].de, 'mine'); ok.equal(d.movidas[0].a, 'claude');
  ok.equal(d.preguntadas[0].q, '¿Sigo?');
  ok.equal(d.cerradas[0].file, 'c.md');
  ok.equal(diffVisita(null, despues).n, 0, 'primera visita: nada');
  ok.equal(diffVisita(antes, antes).n, 0);
});

test('#2 filtro >48h: solo activas cuya mtime es más vieja', async () => {
  const { esVieja } = await mods();
  ok.equal(esVieja(tarea({ mtime: AHORA - 49 * H }), AHORA), true);
  ok.equal(esVieja(tarea({ mtime: AHORA - 47 * H }), AHORA), false);
  ok.equal(esVieja(tarea({ status: 'done', mtime: AHORA - 80 * H }), AHORA), false);
  ok.equal(esVieja(tarea({ status: 'parked', mtime: AHORA - 80 * H }), AHORA), false);
  ok.equal(esVieja(tarea({ mtime: 0, created: '2026-12-20' }), AHORA), true, 'sin mtime usa created');
});

test('#11 cola sugerida: toca Me, la más antigua primero', async () => {
  const { colaSugerida } = await mods();
  const l = colaSugerida([
    tarea({ file: 'nueva.md', title: 'Nueva', mtime: AHORA - 1 * H }),
    tarea({ file: 'ia.md', title: 'IA', toca: 'Claude', mtime: AHORA - 90 * H }),
    tarea({ file: 'vieja.md', title: 'Vieja', mtime: AHORA - 70 * H }),
    tarea({ file: 'hecha.md', title: 'Hecha', status: 'done', mtime: AHORA - 99 * H }),
    tarea({ file: 'otra.md', title: 'Otra', mtime: AHORA - 40 * H }),
  ], { dueño: 'Me' });
  ok.deepEqual(l.map(t => t.file), ['vieja.md', 'otra.md', 'nueva.md']);
});

test('#12 mapa de bloqueos: waiting agrupadas por responsable', async () => {
  const { mapaBloqueos, quienBloquea } = await mods();
  ok.equal(quienBloquea(tarea({ status: 'waiting', toca: 'Ana' })), 'Ana');
  ok.equal(quienBloquea(tarea({ status: 'waiting', toca: '', next: 'Espera a Luis' })), 'Luis');
  ok.equal(quienBloquea(tarea({ status: 'waiting', toca: 'Me', next: '' })), 'Sin responsable');
  const g = mapaBloqueos([
    tarea({ file: '1.md', title: 'Uno', status: 'waiting', toca: 'Ana', mtime: AHORA - 5 * H }),
    tarea({ file: '2.md', title: 'Dos', status: 'waiting', toca: '', next: '', mtime: AHORA - 9 * H }),
    tarea({ file: '3.md', title: 'Tres', status: 'waiting', toca: 'Ana', mtime: AHORA - 2 * H }),
    tarea({ file: '4.md', title: 'Viva', status: 'active', toca: 'Me' }),
  ]);
  ok.deepEqual(g.map(x => x.quien), ['Ana', 'Sin responsable']);
  ok.deepEqual(g[0].l.map(t => t.file), ['1.md', '3.md']);
  ok.equal(g[1].l[0].file, '2.md');
});

test('#19 línea de tiempo: creación, firmas, pregunta, respuesta y cierre; omite lo que falta', async () => {
  const { lineaTiempo, htmlLinea } = await mods();
  const t = tarea({
    created: '2026-12-20', creada_por: 'Me',
    firmas: [{ desde: Date.parse('2026-12-21T10:00'), ia: 'Claude', bot: 'Uno', fin: Date.parse('2026-12-21T12:00'), como: 'soltada', renov: 0, prorr: 0, aprox: false }],
    pregunta: '¿Azul?', pregunta_de: 'Claude@2026-12-22T09:00',
    body: '# A\n- 23/12 11:00: Pregunta: «¿Azul?» Respuesta, a Claude: Sí\n',
    status: 'done', cierre: Date.parse('2026-12-24T16:00'), cerrada: '2026-12-24T16:00',
  });
  const ev = lineaTiempo(t, { ahora: AHORA });
  const tipos = ev.map(x => x.tipo);
  ok.ok(tipos.includes('creada')); ok.ok(tipos.includes('firma')); ok.ok(tipos.includes('relevo'));
  ok.ok(tipos.includes('pregunta')); ok.ok(tipos.includes('respuesta')); ok.ok(tipos.includes('cierre'));
  ok.ok(ev.every((x, i) => !i || ev[i - 1].t <= x.t), 'orden cronológico');
  const mismoDia = lineaTiempo(tarea({
    created: '2026-12-21',
    firmas: [{ desde: Date.parse('2026-12-21T10:00'), ia: 'Claude', bot: '', fin: 0, como: '', renov: 0, prorr: 0, aprox: false }],
  }), { ahora: AHORA });
  ok.equal(mismoDia[0].tipo, 'creada', 'la creación del día va antes que una firma de esa mañana');
  const vacia = lineaTiempo(tarea({ created: '', firmas: [], body: '', status: 'active' }), { ahora: AHORA });
  ok.equal(vacia.length, 0);
  ok.match(htmlLinea([]), /Aún no hay fechas/);
  ok.match(htmlLinea(ev, { esc: s => s }), /linea-tiempo/);
});

test('#26 solo lo mío de hoy: turno Me, tocada hoy, vence hoy o permanente de hoy', async () => {
  const { esHoyMia, permanenteHoy } = await mods();
  const hoy = '2026-12-28';
  ok.equal(esHoyMia(tarea({ toca: 'Me', mtime: AHORA - 80 * H }), { ahora: AHORA }), true, 'su turno');
  ok.equal(esHoyMia(tarea({ toca: 'Claude', mtime: AHORA - 1 * H }), { ahora: AHORA }), true, 'tocada hoy');
  ok.equal(esHoyMia(tarea({ toca: 'Claude', due: hoy, mtime: AHORA - 80 * H }), { ahora: AHORA }), true, 'vence hoy');
  ok.equal(esHoyMia(tarea({ toca: 'Claude', created: hoy, mtime: AHORA - 80 * H }), { ahora: AHORA }), true, 'creada hoy');
  ok.equal(permanenteHoy(tarea({ permanente: '1', perm: { proxima: hoy, cuando: 'Hoy' } }), AHORA), true);
  ok.equal(esHoyMia(tarea({ toca: 'Claude', permanente: '1', perm: { proxima: hoy }, mtime: AHORA - 80 * H }), { ahora: AHORA }), true);
  ok.equal(esHoyMia(tarea({ toca: 'Claude', mtime: AHORA - 80 * H, created: '2026-12-01', due: '' }), { ahora: AHORA }), false);
  ok.equal(esHoyMia(tarea({ status: 'done', toca: 'Me' }), { ahora: AHORA }), false);
});

test('#29 parada en IAs: >24h sin cambiar next; si cambia next, se reinicia', async () => {
  const { marcaPasos, paradaEnIAs } = await mods();
  const t = tarea({ file: 'ia.md', toca: 'Claude', next: 'Revisar', mtime: AHORA - 30 * H });
  let mapa = marcaPasos([t], {}, AHORA);
  ok.equal(mapa['ia.md'].desde, t.mtime);
  ok.equal(paradaEnIAs(t, mapa, AHORA), true);
  ok.equal(paradaEnIAs(tarea({ ...t, toca: 'Me' }), mapa, AHORA), false);
  ok.equal(paradaEnIAs(t, mapa, t.mtime + 23 * H), false);
  ok.equal(paradaEnIAs(t, mapa, t.mtime + 25 * H), true);
  mapa = marcaPasos([tarea({ ...t, next: 'Otro paso' })], mapa, AHORA);
  ok.equal(mapa['ia.md'].next, 'Otro paso');
  ok.equal(mapa['ia.md'].desde, AHORA);
  ok.equal(paradaEnIAs(tarea({ ...t, next: 'Otro paso' }), mapa, AHORA + 2 * H), false);
  mapa = marcaPasos([tarea({ file: 'ia.md', toca: 'Me', next: 'Otro paso' })], mapa, AHORA);
  ok.equal(mapa['ia.md'], undefined, 'al salir de IAs se olvida');
});

test('#30 exportar lo que me toca: título, prioridad, paso y pregunta', async () => {
  const { textoMias } = await mods();
  const txt = textoMias([
    tarea({ file: 'b.md', title: 'Beta', priority: 'low', next: 'Llamar', mtime: AHORA - 3 * H, pregunta: '¿Mañana?' }),
    tarea({ file: 'a.md', title: 'Alfa', priority: 'high', next: 'Cerrar PR', mtime: AHORA - 10 * H }),
    tarea({ file: 'c.md', title: 'De Claude', toca: 'Claude' }),
  ], { dueño: 'Me', pregunta: t => t.pregunta || '' });
  ok.match(txt, /Lo que me toca \(2\)/);
  ok.ok(txt.indexOf('Alfa') < txt.indexOf('Beta'), 'más antigua primero');
  ok.match(txt, /Prioridad: Alta/);
  ok.match(txt, /Siguiente paso: Cerrar PR/);
  ok.match(txt, /Pregunta: ¿Mañana\?/);
  ok.doesNotMatch(txt, /De Claude/);
  ok.equal(textoMias([], { dueño: 'Me' }), 'No hay tareas que te toquen ahora.\n');
});

test('las que salen de «Hecho» avisan, salvo si fue el dueño, están en silencio o ya estaban fuera', async () => {
  const { reabiertas } = await mods(), saca = quien => ({ columnasHoy: [{ de: 'Hecho', a: 'IAs', quien }, { de: 'IAs', a: 'Me toca', quien: 'Otra' }] });
  const l = reabiertas(new Set(['a.md', 'b.md', 'c.md', 'd.md', 'viejo.md']), [tarea({ file: 'a.md', rastro: saca('Claude · Ada') }), tarea({ file: 'b.md', rastro: saca('Me') }), tarea({ file: 'c.md', silenciada: '1' }), tarea({ file: 'd.md', status: 'done' }), tarea({ file: 'nuevo.md', antes: ['viejo'] }), tarea({ file: 'e.md' })], 'Me');
  ok.deepEqual(l.map(x => [x.t.file, x.quien]), [['a.md', 'Claude · Ada'], ['nuevo.md', '']]);
});

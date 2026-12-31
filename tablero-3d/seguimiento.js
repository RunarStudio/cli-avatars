// Seguimiento y cola: qué cambió, lo parado, lo que te toca y los bloqueos. La lógica no toca el DOM: seguimiento.test.js.
import {lineaTiempo, htmlLinea} from './linea-tiempo.js';
import {ZONAS} from './tactil.js';

export const H48 = 48 * 36e5, H24 = 24 * 36e5;
const IAS = ['Claude', 'Cursor', 'Grok'];
const PRIO = { high: 'Alta', medium: 'Media', low: 'Baja' };
const viva = t => t && t.status !== 'done' && t.status !== 'parked';
const cuando = t => +(t?.mtime || 0) || +new Date((t?.created || '') + 'T12:00') || 0;
const hoyISO = (ahora = Date.now()) => { const d = new Date(ahora); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-'); };
const mismoDia = (ms, ahora) => ms > 0 && hoyISO(ms) === hoyISO(ahora);
const enIAs = t => t?.status === 'active' && IAS.includes(t.toca);

export function fotoTarea(t, zona) {
  return { s: t.status || '', z: typeof zona === 'function' ? zona(t) : (t.z || ''), q: String(t.pregunta || t.duda?.texto || ''), d: t.status === 'done' ? 1 : 0, title: t.title || '' };
}
export function fotoTablero(tareas, zona) {
  const o = {};
  for (const t of tareas || []) if (t?.file) o[t.file] = fotoTarea(t, zona);
  return o;
}

// Qué cambió desde la última visita. Primera visita (sin foto): nada que contar.
export function diffVisita(antes, ahora) {
  const vacio = { movidas: [], preguntadas: [], cerradas: [], n: 0 };
  if (!antes || typeof antes !== 'object') return vacio;
  const movidas = [], preguntadas = [], cerradas = [];
  for (const [file, n] of Object.entries(ahora || {})) {
    const a = antes[file]; if (!a) continue;
    if (!a.d && n.d) cerradas.push({ file, title: n.title, de: a.z, a: n.z });
    else if (a.z && n.z ? a.z !== n.z : a.s !== n.s) movidas.push({ file, title: n.title, de: a.z || a.s, a: n.z || n.s });
    if (n.q && n.q !== a.q) preguntadas.push({ file, title: n.title, q: n.q });
  }
  return { movidas, preguntadas, cerradas, n: movidas.length + preguntadas.length + cerradas.length };
}

// Las que estaban en «Hecho» y ya no, si no fue el dueño. hechas: los archivos que lo estaban en la lectura anterior
export function reabiertas(hechas, tareas, dueño) {
  return (tareas || []).filter(t => t.status !== 'done' && !t.silenciada && [t.file, ...(t.antes || []).map(n => n + '.md')].some(f => hechas.has(f)))
    .map(t => ({ t, quien: (t.rastro?.columnasHoy || []).filter(c => c.de === 'Hecho').at(-1)?.quien || '' })).filter(x => x.quien !== dueño);
}

// La foto guarda claves; el nombre de la columna, solo al enseñarlo. Sin columna, x.de y x.a son estados
const NOMBRES = { ...ZONAS, waiting: ZONAS.wait, active: 'Activa' };
export const htmlMovida = x => ` <small>${NOMBRES[x.de] || ''} → ${NOMBRES[x.a] || ''}</small>`;

export function esVieja(t, ahora = Date.now(), tope = H48) {
  if (!viva(t)) return false;
  const m = cuando(t); return m > 0 && ahora - m > tope;
}

export function colaSugerida(tareas, { dueño = 'Me', ahora = Date.now() } = {}) {
  return (tareas || []).filter(t => viva(t) && t.toca === dueño)
    .sort((a, b) => cuando(a) - cuando(b) || String(a.created || '').localeCompare(String(b.created || '')) || String(a.title).localeCompare(b.title, 'es'));
}

export function quienBloquea(t, dueño = 'Me') {
  const toca = String(t?.toca || '').trim();
  if (toca && toca !== dueño) return toca;
  const next = String(t?.next || '');
  const m = /(?:espera(?:ndo)?(?:\s+a)?|depende de|bloquead[oa]s? por|a cargo de)\s+([^.,;]+)/i.exec(next);
  if (m) return m[1].trim();
  const e = Array.isArray(t?.esperas) ? t.esperas[0] : null;
  if (e?.t || e?.n) return e.t || e.n;
  return 'Sin responsable';
}

export function mapaBloqueos(tareas, dueño = 'Me') {
  const g = new Map();
  for (const t of tareas || []) {
    if (t.status !== 'waiting') continue;
    const k = quienBloquea(t, dueño);
    if (!g.has(k)) g.set(k, []);
    g.get(k).push(t);
  }
  return [...g.entries()].sort((a, b) => a[0] === 'Sin responsable' ? 1 : b[0] === 'Sin responsable' ? -1 : a[0].localeCompare(b[0], 'es'))
    .map(([quien, l]) => ({ quien, l: l.sort((a, b) => cuando(a) - cuando(b)) }));
}

export function permanenteHoy(t, ahora = Date.now()) {
  if (t?.permanente !== '1' || t.status === 'done' || t.status === 'parked') return false;
  const hoy = hoyISO(ahora), p = t.perm || {};
  return p.proxima === hoy || t.due === hoy || t.proxima === hoy || p.cuando === 'Hoy' || p.hechaHoy;
}

export function esHoyMia(t, { dueño = 'Me', ahora = Date.now() } = {}) {
  if (!t || t.status === 'done') return false;
  if (viva(t) && t.toca === dueño) return true;
  if (permanenteHoy(t, ahora)) return true;
  if (t.due === hoyISO(ahora) && t.status !== 'parked') return true;
  if (mismoDia(+(t.mtime || 0), ahora) && viva(t)) return true;
  if (t.created === hoyISO(ahora) && viva(t)) return true;
  return false;
}

// Recuerda desde cuándo el siguiente paso no cambia en la zona de las IAs.
export function marcaPasos(tareas, mapa = {}, ahora = Date.now()) {
  const n = { ...mapa };
  const vistos = new Set();
  for (const t of tareas || []) {
    if (!enIAs(t) || !t.file) continue;
    vistos.add(t.file);
    const next = String(t.next || ''), prev = n[t.file];
    if (!prev || prev.next !== next) n[t.file] = { next, desde: prev ? ahora : (cuando(t) || ahora) };
  }
  for (const f of Object.keys(n)) if (!vistos.has(f)) delete n[f];
  return n;
}

export function paradaEnIAs(t, mapa = {}, ahora = Date.now(), tope = H24) {
  if (!enIAs(t)) return false;
  const p = mapa[t.file]; if (!p || p.next !== String(t.next || '')) return false;
  return ahora - (+p.desde || 0) > tope;
}

export function textoMias(tareas, { dueño = 'Me', pregunta } = {}) {
  const l = colaSugerida(tareas, { dueño });
  if (!l.length) return 'No hay tareas que te toquen ahora.\n';
  const lineas = ['Lo que me toca (' + l.length + ')', ''];
  for (const t of l) {
    lineas.push('- ' + (t.title || t.file));
    lineas.push('  Prioridad: ' + (PRIO[t.priority] || t.priority || 'Media'));
    const paso = String(t.next || '').trim();
    if (paso) lineas.push('  Siguiente paso: ' + paso);
    const q = String(pregunta?.(t) || t.pregunta || t.duda?.texto || '').trim();
    if (q) lineas.push('  Pregunta: ' + q);
    lineas.push('');
  }
  return lineas.join('\n');
}

export { lineaTiempo, htmlLinea };

const $ = s => document.querySelector(s);
const escHtml = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Con un diálogo abierto, fuera de él nada recibe el foco y se copiaría vacío
function copiaExec(s) {
  const a = document.createElement('textarea'); a.value = s; a.setAttribute('readonly', ''); a.style.cssText = 'position:fixed;top:0;left:0;width:2em;height:2em;padding:0;border:0;opacity:0;font-size:16px';
  ([...document.querySelectorAll('dialog[open]')].pop() || document.body).append(a); a.focus({ preventScroll: true }); a.select(); try { a.setSelectionRange(0, s.length); } catch {}
  let ok = false; try { ok = document.execCommand('copy'); } catch {}
  a.remove(); return ok;
}
export async function copiaTexto(s) {
  s = String(s ?? '');
  if (copiaExec(s)) return true;
  try { if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(s); return true; } } catch {}
  return false;
}

// El .txt, para cuando no se puede copiar
export async function bajaTexto(txt, nombre, say) {
  const { bajar } = await import('./bajar.js');
  bajar(new File([txt], nombre, { type: 'text/plain' }), { hecho() { say?.('Descargado.', [], 3000); }, lista() { say?.('Pulsa otra vez para guardar el archivo.', [], 6000); } });
}

export function crearSeguimiento({ esc = escHtml, store, tareas, zona, dueño, pregunta, abre, pulsa, tiene, repinta, say, topeIAs = H24 }) {
  document.querySelector('header').insertAdjacentHTML('afterend', `<div id="seguimiento" role="region" aria-label="Seguimiento">
<button type="button" id="seg-visita" hidden></button>
<button type="button" id="seg-vieja" aria-pressed="false">&gt;48h sin cambios</button>
<button type="button" id="seg-hoy" aria-pressed="false">Solo lo mío de hoy</button>
<button type="button" id="seg-cola">Cola sugerida</button>
<button type="button" id="seg-bloqueos">Bloqueos</button>
<button type="button" id="seg-exporta">Exportar lo que me toca</button>
<button type="button" id="seg-baja" title="Descargar .txt">.txt</button>
<span id="seg-hoy-pill" hidden><button type="button" id="seg-hoy-x">Solo lo mío de hoy · salir</button></span>
</div>
<aside id="seg-cola-caja" hidden aria-label="Cola sugerida"><div class="arriba"><h2>Cola sugerida</h2><button type="button" class="x" aria-label="Cerrar">✕</button></div><p class="m">Lo que te toca, la más antigua primero.</p><ol></ol></aside>
<aside id="seg-bloq-caja" hidden aria-label="Bloqueos"><div class="arriba"><h2>Bloqueos</h2><button type="button" class="x" aria-label="Cerrar">✕</button></div><p class="m">En «Otros / espera», agrupadas por de quién dependen.</p><div class="grupos"></div></aside>`);
  document.body.insertAdjacentHTML('beforeend', `<div id="seg-velo" hidden></div>
<div id="seg-aviso" hidden role="dialog" aria-modal="true" aria-labelledby="seg-aviso-tit">
<div class="arriba"><p id="seg-aviso-tit">Desde tu última visita</p><button type="button" class="x" id="seg-aviso-x" aria-label="Cerrar">✕</button></div>
<ul></ul>
<div class="row"><button type="button" id="seg-cerrar">Cerrar</button><button type="button" id="seg-visto" class="main">Aceptar</button></div>
</div>`);

  let visto = store.get('visita', null), pasos = store.get('ias-paso', {}), diff = { n: 0, movidas: [], preguntadas: [], cerradas: [] }, avisoAbierto = false;
  const cajaCola = $('#seg-cola-caja'), cajaBloq = $('#seg-bloq-caja');

  const lista = () => tareas() || [];
  const ahora = () => Date.now();

  function vieja(t) { return esVieja(t, ahora()); }
  function hoy(t) { return esHoyMia(t, { dueño: dueño(), ahora: ahora() }); }
  function parada(t) { return paradaEnIAs(t, pasos, ahora(), topeIAs); }

  function guardaPasos() { pasos = marcaPasos(lista(), pasos, ahora()); store.set('ias-paso', pasos); }
  function miraVisita() {
    const actual = fotoTablero(lista(), zona);
    if (!visto) { if (!lista().length) return; visto = actual; store.set('visita', visto); diff = { n: 0, movidas: [], preguntadas: [], cerradas: [] }; return; }
    diff = diffVisita(visto, actual);
  }
  function cierraAviso() { avisoAbierto = false; pinta(); }
  function marcaVisto() { visto = fotoTablero(lista(), zona); store.set('visita', visto); diff = { n: 0, movidas: [], preguntadas: [], cerradas: [] }; avisoAbierto = false; pinta(); }

  function htmlDiff() {
    const bloques = [];
    const grupo = (tit, l, extra) => l.length ? `<li><b>${tit}</b><ul>${l.map(x => `<li><button type="button" data-f="${esc(x.file)}">${esc(x.title)}</button>${extra ? extra(x) : ''}</li>`).join('')}</ul></li>` : '';
    bloques.push(grupo('Volvieron de «Hecho»', diff.movidas.filter(x => x.de === 'done'), htmlMovida));
    bloques.push(grupo('Se movieron', diff.movidas.filter(x => x.de !== 'done'), htmlMovida));
    bloques.push(grupo('Preguntaron', diff.preguntadas, x => ` <small>${esc(x.q)}</small>`));
    bloques.push(grupo('Se cerraron', diff.cerradas));
    return bloques.filter(Boolean).join('');
  }

  function pintaLista(el, items, vacio) {
    el.innerHTML = items.length ? items.map((t, i) => `<li><button type="button" data-f="${esc(t.file)}"><b>${i + 1}. ${esc(t.title)}</b><small>${esc(t.next || 'Sin siguiente paso')}</small></button></li>`).join('') : `<li class="m">${vacio}</li>`;
  }

  function pinta() {
    guardaPasos(); miraVisita();
    const bVis = $('#seg-visita'); bVis.hidden = false; bVis.disabled = !diff.n; bVis.textContent = diff.n ? `Qué cambió · ${diff.n}` : 'Qué cambió';
    $('#seg-vieja').setAttribute('aria-pressed', !!tiene?.('vieja'));
    $('#seg-hoy').setAttribute('aria-pressed', !!tiene?.('hoy'));
    $('#seg-hoy-pill').hidden = !tiene?.('hoy');
    const av = $('#seg-aviso'), velo = $('#seg-velo'), abierto = avisoAbierto && !!diff.n;
    av.hidden = !abierto; if (velo) velo.hidden = !abierto;
    if (abierto) av.querySelector('ul').innerHTML = htmlDiff();
    if (!cajaCola.hidden) pintaLista(cajaCola.querySelector('ol'), colaSugerida(lista(), { dueño: dueño() }), 'Nada te toca ahora.');
    if (!cajaBloq.hidden) {
      const g = mapaBloqueos(lista(), dueño());
      cajaBloq.querySelector('.grupos').innerHTML = g.length ? g.map(x => `<section><h3>${esc(x.quien)} <small>${x.l.length}</small></h3><ul>${x.l.map(t => `<li><button type="button" data-f="${esc(t.file)}">${esc(t.title)}</button></li>`).join('')}</ul></section>`).join('') : '<p class="m">Nada en espera.</p>';
    }
    document.querySelectorAll('#lista .tar').forEach(el => {
      const t = lista().find(x => x.file === el.dataset.f); if (!t) return;
      let p = el.querySelector('.seg-parada');
      if (parada(t)) { if (!p) { p = document.createElement('p'); p.className = 'seg-parada'; el.querySelector('.tit')?.after(p); } p.textContent = 'Parada en IAs · el siguiente paso no cambia'; }
      else p?.remove();
    });
  }

  function cierraCajas() { cajaCola.hidden = true; cajaBloq.hidden = true; }
  function abreCaja(el) { const abrir = el.hidden; cierraCajas(); el.hidden = !abrir; pinta(); }

  $('#seguimiento').onclick = async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.id === 'seg-visita') { avisoAbierto = !avisoAbierto; pinta(); return; }
    if (b.id === 'seg-vieja') { pulsa?.('vieja'); pinta(); return; }
    if (b.id === 'seg-hoy' || b.id === 'seg-hoy-x') { pulsa?.('hoy'); pinta(); return; }
    if (b.id === 'seg-cola') { abreCaja(cajaCola); return; }
    if (b.id === 'seg-bloqueos') { abreCaja(cajaBloq); return; }
    if (b.id === 'seg-exporta' || b.id === 'seg-baja') {
      const txt = textoMias(lista(), { dueño: dueño(), pregunta });
      if (b.id === 'seg-baja') return bajaTexto(txt, 'lo-que-me-toca.txt', say);
      const ok = await copiaTexto(txt);
      if (!ok) return say?.('El navegador no me deja copiar. Descarga el .txt.', [], 8000);
      b.textContent = 'Copiado ✓'; b.classList.add('ok'); clearTimeout(b._t); b._t = setTimeout(() => { b.textContent = 'Exportar lo que me toca'; b.classList.remove('ok'); }, 2500);
    }
  };
  $('#seg-visto').onclick = marcaVisto;
  $('#seg-cerrar').onclick = cierraAviso;
  $('#seg-aviso-x').onclick = cierraAviso;
  $('#seg-velo').onclick = cierraAviso;
  $('#seg-aviso').onclick = e => { const b = e.target.closest('button[data-f]'); if (b) { cierraAviso(); abre(b.dataset.f); } };
  for (const caja of [cajaCola, cajaBloq]) {
    caja.onclick = e => { if (e.target.closest('.x')) { caja.hidden = true; return; } const b = e.target.closest('button[data-f]'); if (b) { caja.hidden = true; abre(b.dataset.f); } };
  }

  function htmlTiempo(t) { return `<h3>Línea de tiempo</h3><div id="plinea-tiempo">${htmlLinea(lineaTiempo(t), { esc })}</div>`; }
  function htmlParada(t) { return parada(t) ? '<p id="pparada" class="seg-parada">Lleva más de un día en «IAs» sin cambiar el siguiente paso.</p>' : ''; }

  return {
    pinta, vieja, hoy, parada, htmlTiempo, htmlParada, marcaVisto, cierraAviso, cierra: () => { if (cajaCola.hidden && cajaBloq.hidden && !avisoAbierto) return false; avisoAbierto = false; cierraCajas(); pinta(); return true; },
    muda(c) { const pasa = m => { const n = {}; for (const [k, v] of Object.entries(m || {})) n[c(k)] = v; return n; }; if (visto) { visto = pasa(visto); store.set('visita', visto); } pasos = pasa(pasos); store.set('ias-paso', pasos); },
    get diff() { return diff; },
  };
}

// Bloque P2: posponer preguntas, historial de respuestas, respuesta corta, motivo al aparcar,
// aviso de tarea parecida, foto desde el móvil y recuento de preguntas por IA. Sin dependencias.
const IAS = ['Claude', 'Cursor', 'Grok'];
export const FREC = '<button type="button" class="frec" data-frec aria-label="Respuestas frecuentes" title="Respuestas frecuentes"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 3.75h11M2.5 8h11M2.5 12.25h6.5"/></svg></button>';
export const MOTIVOS = { luego: 'Luego', bloqueada: 'Bloqueada', descartada: 'Descartada por ahora' };
export const TOPE_FOTO = 12 << 20;
const HORA = 36e5;

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const pad = n => String(n).padStart(2, '0');

export function horaCorta(ms) {
  const d = new Date(ms);
  return Number.isFinite(+d) ? pad(d.getHours()) + ':' + pad(d.getMinutes()) : '';
}

export function sello(ms) {
  const d = new Date(ms);
  if (!Number.isFinite(+d)) return '';
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes());
}

export function parseHasta(v) {
  if (v == null || v === '') return 0;
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  const s = String(v).trim();
  if (/^\d{10,13}$/.test(s)) return +s;
  const t = Date.parse(s.length === 16 ? s + ':00' : s);
  return Number.isFinite(t) ? t : 0;
}

export function claveDe(q, file = '') {
  if (!q) return '';
  return (file || q.file || '') + '|' + (q.k || q.ids?.[0] || q.texto || '');
}

export function leeMapa(store) {
  const m = store?.get?.('pospuestas', {}) || {};
  return m && typeof m === 'object' && !Array.isArray(m) ? m : {};
}

export function guardaMapa(store, mapa) {
  store?.set?.('pospuestas', mapa || {});
}

// Frontmatter: JSON {clave: sello} o un sello suelto para la pregunta de la nota
export function parsePospuesta(raw) {
  const s = String(raw || '').trim();
  if (!s) return {};
  if (s[0] === '{') {
    try {
      const o = JSON.parse(s), out = {};
      if (o && typeof o === 'object' && !Array.isArray(o)) for (const [k, v] of Object.entries(o)) {
        const t = parseHasta(v); if (k && t) out[k] = t;
      }
      return out;
    } catch { return {}; }
  }
  const t = parseHasta(s);
  return t ? { '*': t } : {};
}

export function serializaPospuesta(mapa, ahora = Date.now()) {
  const o = {};
  for (const [k, v] of Object.entries(mapa || {})) {
    const t = parseHasta(v);
    if (k && t > ahora) o[k] = sello(t);
  }
  const s = JSON.stringify(o);
  return s === '{}' ? '' : s.slice(0, 600);
}

export function mapaDeTarea(t, store) {
  const local = leeMapa(store), nota = parsePospuesta(t?.pospuesta), out = { ...nota };
  const pref = (t?.file || '') + '|';
  for (const [k, v] of Object.entries(local)) if (k.startsWith(pref) || k === t?.file) out[k] = parseHasta(v);
  return out;
}

export function hastaDe(q, t, store, ahora = Date.now()) {
  if (!q) return 0;
  const mapa = mapaDeTarea(t, store), k = claveDe(q, t?.file), corta = q.k || '';
  const candidatos = [mapa[k], mapa[corta], mapa[t?.file + '|' + corta], mapa['*']];
  const hasta = Math.max(0, ...candidatos.map(parseHasta));
  return hasta > ahora ? hasta : 0;
}

export function estaPospuesta(q, t, store, ahora = Date.now()) {
  return hastaDe(q, t, store, ahora) > ahora;
}

export function filtraPospuestas(lista, t, store, ahora = Date.now()) {
  return (lista || []).filter(q => {
    const propia = t && (!q.file || q.file === t.file) ? t : { file: q.file, pospuesta: q.pospuesta };
    return !estaPospuesta(q, propia, store, ahora);
  });
}

export function vivasDe(lista, tareas, store, ahora = Date.now()) {
  const por = new Map((tareas || []).map(t => [t.file, t]));
  return (lista || []).filter(q => !estaPospuesta(q, por.get(q.file) || { file: q.file, pospuesta: q.pospuesta }, store, ahora));
}

export function presetsPosponer(ahora = Date.now()) {
  const d = new Date(ahora), manana = new Date(d);
  manana.setDate(manana.getDate() + 1); manana.setHours(9, 0, 0, 0);
  return [
    { id: '1h', l: '+1 h', hasta: ahora + HORA },
    { id: '3h', l: '+3 h', hasta: ahora + 3 * HORA },
    { id: 'manana', l: 'Mañana 9:00', hasta: +manana },
  ];
}

export function chipPospuesta(hasta) {
  const h = horaCorta(hasta);
  return h ? 'Pospuesta hasta ' + h : '';
}

export function despiertaMapa(mapa, ahora = Date.now()) {
  const out = {};
  let cambio = false;
  for (const [k, v] of Object.entries(mapa || {})) {
    const t = parseHasta(v);
    if (t > ahora) out[k] = t; else cambio = true;
  }
  return { mapa: out, cambio };
}

// #14 historial
export function lineaHistorial({ pregunta, respuesta, ia, cuando = Date.now() } = {}) {
  const d = new Date(cuando), dia = pad(d.getDate()) + '/' + pad(d.getMonth() + 1), hora = horaCorta(cuando);
  const quien = ia || 'IA';
  return `${dia} ${hora}: ${quien} preguntó: «${String(pregunta || '').trim()}» Respuesta: ${String(respuesta || '').trim()}`;
}

const LINEA_VIEJA = /(?:^|\n)\s*[-*]?\s*(?:(\d{1,2}\/\d{1,2})\s+)?(\d{1,2}:\d{2})?:?\s*(?:(Claude|Cursor|Grok|[A-Za-zÁÉÍÓÚáéíóúñÑ .]+)\s+preguntó|Pregunta):\s*«([^»]+)»\s*Respuesta(?:, a [^:]+)?:\s*(.+)/gi;
const LINEA_NUEVA = /(?:^|\n)\s*[-*]?\s*(\d{1,2}\/\d{1,2})\s+(\d{1,2}:\d{2}):\s*(Claude|Cursor|Grok|.+?)\s+preguntó:\s*«([^»]+)»\s*Respuesta:\s*(.+)/gi;

export function parseHistorial(body) {
  const txt = String(body || ''), out = [], visto = new Set();
  const pon = (fecha, hora, ia, pregunta, respuesta) => {
    const k = [pregunta, respuesta, ia].join('|');
    if (!pregunta || !respuesta || visto.has(k)) return;
    visto.add(k);
    out.push({ fecha: fecha || '', hora: hora || '', ia: (ia || '').trim(), pregunta: pregunta.trim(), respuesta: respuesta.trim() });
  };
  for (const re of [LINEA_NUEVA, LINEA_VIEJA]) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(txt))) {
      if (re === LINEA_NUEVA) pon(m[1], m[2], m[3], m[4], m[5]);
      else pon(m[1], m[2], m[3], m[4], m[5]);
    }
  }
  return out;
}

export function htmlHistorial(t, esc = s => String(s ?? '')) {
  const l = parseHistorial(t?.body);
  if (!l.length) return '';
  return `<details id="ppreg-hist" class="preg-hist"><summary>Preguntas respondidas <span>${l.length}</span></summary><ol>${[...l].reverse().map(x =>
    `<li><small>${esc([x.fecha, x.hora].filter(Boolean).join(' '))}${x.ia ? ' · ' + esc(x.ia) : ''}</small><p class="preg-h-q">${esc(x.pregunta)}</p><p class="preg-h-a">${esc(x.respuesta)}</p></li>`).join('')}</ol></details>`;
}

// #15 respuesta corta
export function payloadRespuestaCorta(texto) {
  const s = String(texto || '').replace(/\s+/g, ' ').trim();
  if (!s) return null;
  return { s: s.slice(0, 3000), corta: true };
}

export function htmlRespuestaCorta(s = '', ids = '') {
  return `<div class="resp-corta"><input type="text" class="presp-corta"${ids ? ' id="presp-corta"' : ''} maxlength="3000" autocomplete="off" aria-label="Tu respuesta" placeholder="O contesta con tus palabras" value="${String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))}">${FREC}<button type="button" class="penv-corta main">Enviar</button></div>`;
}

// #16 motivo al aparcar
export function motivoValido(v) {
  const s = String(v || '').trim().toLowerCase();
  return MOTIVOS[s] ? s : '';
}

export function htmlMotivo(t, esc = s => String(s ?? '')) {
  const m = motivoValido(t?.aparque);
  if (!m || t?.status !== 'parked') return '';
  return `<span class="aparque-pill" data-aparque="${esc(m)}">${esc(MOTIVOS[m])}</span>`;
}

export function htmlSelectorMotivo() {
  return `<div id="aparque-elige" class="aparque-elige" role="dialog" aria-label="Motivo al aparcar"><p>¿Por qué la aparcas?</p><div class="aparque-ops">${Object.entries(MOTIVOS).map(([k, l]) => `<button type="button" data-motivo="${k}">${l}</button>`).join('')}<button type="button" data-motivo="" class="aparque-salta">Saltar</button></div></div>`;
}

// #17 tareas parecidas
export function tokens(s) {
  return new Set(String(s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().match(/[\p{L}\d]{2,}/gu) || []);
}

export function jaccard(a, b) {
  const A = a instanceof Set ? a : tokens(a), B = b instanceof Set ? b : tokens(b);
  if (!A.size || !B.size) return 0;
  let n = 0;
  for (const x of A) if (B.has(x)) n++;
  return n / (A.size + B.size - n);
}

export function parecido(a, b) {
  const x = String(a || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
  const y = String(b || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
  if (!x || !y) return 0;
  if (x === y) return 1;
  if (x.length >= 8 && y.includes(x) || y.length >= 8 && x.includes(y)) return 0.86;
  return jaccard(x, y);
}

export function similares(titulo, tareas, { umbral = 0.5, max = 4 } = {}) {
  const t = String(titulo || '').trim();
  if (t.length < 4) return [];
  return (tareas || []).filter(x => x && x.status !== 'done' && x.title).map(x => ({ file: x.file, title: x.title, n: parecido(t, x.title) }))
    .filter(x => x.n >= umbral).sort((a, b) => b.n - a.n || a.title.localeCompare(b.title, 'es')).slice(0, max);
}

export function htmlSimilares(lista, esc = s => String(s ?? '')) {
  if (!lista?.length) return '';
  return `<div id="nsimilares" class="nsimilares" role="status"><p>Se parece a ${lista.length === 1 ? 'una tarea abierta' : lista.length + ' tareas abiertas'}:</p><ul>${lista.map(x =>
    `<li><span>${esc(x.title)}</span><button type="button" data-abre-sim="${esc(x.file)}">Abrir esa tarea</button></li>`).join('')}</ul></div>`;
}

// #20 foto
export function validaFoto(f) {
  if (!f) return { ok: false, error: 'no hay archivo' };
  const tipo = String(f.type || ''), nombre = String(f.name || '');
  const imagen = /^image\//.test(tipo) || /\.(heic|heif|png|jpe?g|gif|webp|avif)$/i.test(nombre);
  if (!imagen) return { ok: false, error: 'aquí solo se pueden añadir fotos' };
  if ((f.size || 0) > TOPE_FOTO) return { ok: false, error: 'pesa más de 12 MB' };
  return { ok: true, tipo: tipo || 'image/*', nombre };
}

export function htmlPreviaFoto(src, alt = 'Foto') {
  if (!src) return '';
  return `<div id="pfoto-previa" class="foto-previa"><img src="${src}" alt="${alt}"><span>Foto lista</span></div>`;
}

// #28 recuento
export function cuentaPorIA(preguntas) {
  const c = { Claude: 0, Cursor: 0, Grok: 0 };
  for (const q of preguntas || []) {
    const ia = IAS.includes(q?.ia) ? q.ia : '';
    if (ia) c[ia]++;
  }
  return c;
}

export function fraseCuenta(cuenta) {
  const partes = IAS.filter(ia => cuenta?.[ia] > 0).map(ia => ia + ' ' + cuenta[ia]);
  return partes.length ? '? ' + partes.join(' · ') : '';
}

export function htmlCuenta(cuenta, esc = s => String(s ?? '')) {
  const frase = fraseCuenta(cuenta);
  if (!frase) return '';
  return `<span id="preg-por-ia" class="preg-por-ia" role="group" aria-label="Preguntas abiertas por IA">${IAS.filter(ia => cuenta[ia] > 0).map(ia =>
    `<button type="button" data-preg-ia="${esc(ia)}" title="Ver las preguntas de ${esc(ia)}">? ${esc(ia)} ${cuenta[ia]}</button>`).join('<span class="preg-sep">·</span>')}</span>`;
}

export function htmlPosponer(hasta) {
  const chip = hasta ? `<span class="pospuesta-chip">${chipPospuesta(hasta)}</span>` : '';
  return `<div class="posponer">${chip}<button type="button" class="posponer-btn" data-posponer>Posponer</button><button type="button" class="posponer-btn" data-leida></button><div class="posponer-ops" hidden>${presetsPosponer().map(p =>
    `<button type="button" data-pos="${p.id}">${p.l}</button>`).join('')}<label class="pos-custom">Otra hora<input type="datetime-local" class="pos-cuando" aria-label="Posponer hasta"></label></div></div>`;
}

export function crearPreguntasExtra({
  esc, store, estado, fuente, fuente0, leidas, pregunta, write, saveText, say, load, select, refresh, tarea, IA,
  bandeja, filtros, solo,
} = {}) {
  const raiz = () => document;
  let motivoFile = '', previaUrl = '';

  const ahora = () => Date.now();
  const tOf = f => tarea?.(f) || estado?.()?.tasks?.find(t => t.file === f);

  function mapaLocal() { return leeMapa(store); }

  async function persistePospuesta(t, q, hasta) {
    if (!t || t.suelto) {
      const m = mapaLocal(); m[claveDe(q, t?.file)] = hasta; guardaMapa(store, m); return true;
    }
    const m = mapaLocal(); m[claveDe(q, t.file)] = hasta; guardaMapa(store, m);
    const nota = parsePospuesta(t.pospuesta); nota[q.k || claveDe(q, t.file)] = hasta;
    try { return await write(t, { pospuesta: serializaPospuesta(nota, ahora()) }); }
    catch { return true; }
  }

  async function quitaPospuesta(t, q) {
    const m = mapaLocal(); delete m[claveDe(q, t?.file)]; guardaMapa(store, m);
    if (t && !t.suelto && t.pospuesta) {
      const nota = parsePospuesta(t.pospuesta); delete nota[q?.k]; delete nota[claveDe(q, t.file)];
      try { await write(t, { pospuesta: serializaPospuesta(nota, ahora()) }); } catch {}
    }
  }

  function despierta() {
    const { mapa, cambio } = despiertaMapa(mapaLocal(), ahora());
    if (cambio) guardaMapa(store, mapa);
    const S = estado?.(); if (!S) return cambio;
    let hay = cambio;
    for (const t of S.tasks || []) {
      if (!t.pospuesta) continue;
      const n = parsePospuesta(t.pospuesta), vivos = {};
      let caduca = false;
      for (const [k, v] of Object.entries(n)) { if (v > ahora()) vivos[k] = v; else caduca = true; }
      if (caduca) { hay = true; t.pospuesta = serializaPospuesta(vivos, ahora()); if (!solo?.si) write(t, { pospuesta: t.pospuesta }).catch(() => {}); }
    }
    return hay;
  }

  async function registra({ file, pregunta: texto, respuesta, ia, cuando = Date.now() }) {
    if (!file || file.startsWith('chat|') || !texto || !respuesta) return;
    const linea = lineaHistorial({ pregunta: texto, respuesta, ia, cuando });
    try { await saveText?.(file, { add: linea }); } catch {}
    const loc = store.get('respondidas', []);
    loc.push({ file, pregunta: texto, respuesta, ia, cuando });
    store.set('respondidas', loc.slice(-80));
  }

  function pintaCuenta() {
    const host = $('#ias') || $('header');
    if (!host) return;
    const lista = fuente?.todas?.() || [];
    const html = htmlCuenta(cuentaPorIA(lista), esc);
    let el = $('#preg-por-ia');
    if (!html) { el?.remove(); return; }
    if (el) { if (el.outerHTML !== html) el.outerHTML = html; }
    else host.insertAdjacentHTML('beforeend', html);
    el = $('#preg-por-ia');
    if (el) el.onclick = e => {
      const b = e.target.closest('[data-preg-ia]'); if (!b) return;
      const ia = b.dataset.pregIa, q = (fuente.todas() || []).find(x => x.ia === ia);
      if (filtros?.pulsa && IA?.[ia]) filtros.pulsa(ia);
      if (q?.file) { select?.(q.file); bandeja?.muestra?.(); bandeja?.ve?.(q.ids); }
    };
  }

  function inyectaPregunta(caja, t, q) {
    if (!caja || !q) return;
    const hasta = hastaDe(q, t, store, ahora());
    if (!caja.querySelector('.posponer')) {
      const pills = caja.querySelector('.coment') || caja.querySelector('.pills');
      (pills || caja.querySelector('.texto') || caja).insertAdjacentHTML(pills ? 'afterend' : 'beforeend', htmlPosponer(hasta));
    } else {
      const chip = caja.querySelector('.pospuesta-chip');
      if (hasta && !chip) caja.querySelector('.posponer')?.insertAdjacentHTML('afterbegin', `<span class="pospuesta-chip">${chipPospuesta(hasta)}</span>`);
    }
    pintaLeida(caja, q);
    if (t.suelto) return enlazaCaja(caja, t, q);
    if (!caja.querySelector('.resp-corta') && !caja.querySelector('.presp-corta')) {
      const pills = caja.querySelector('.coment') || caja.querySelector('.pills');
      const html = htmlRespuestaCorta(pregunta?.texto?.({ file: t.file, k: q.k }) || '');
      if (pills) pills.insertAdjacentHTML('afterend', html);
      else caja.insertAdjacentHTML('beforeend', html);
    }
    caja.classList.add('con-corta');
    if (!caja.querySelector('.presp') && pregunta?.partes?.caja) {
      const v = pregunta.ficha?.({ file: t.file, k: q.k, pinta() {} }) || { q, a: null };
      caja.insertAdjacentHTML('beforeend', pregunta.partes.caja(v, pregunta.texto?.(v) || ''));
      pregunta.enlaza?.(v, caja);
    }
    enlazaCaja(caja, t, q);
  }

  function pintaLeida(caja, q) {
    const b = caja.querySelector('[data-leida]'), si = !!leidas?.tiene(q);
    caja.classList.toggle('leida', si);
    if (b) { b.textContent = si ? '✓ Leída' : 'Marcar leída'; b.setAttribute('aria-pressed', si); }
  }

  function enlazaCaja(caja, t, q) {
    const l = caja.querySelector('[data-leida]');
    if (l) l.onclick = e => {
      e.preventDefault(); e.stopPropagation();
      const si = !leidas.tiene(q); leidas.pon(q, si); pintaLeida(caja, q);
      say?.(si ? 'Leída. Sigue abierta en «Por responder», al final.' : 'Vuelve a estar sin leer.', [], 4000);
      refresh?.();
    };
    const btn = caja.querySelector('[data-posponer]'), ops = caja.querySelector('.posponer-ops');
    if (btn && !btn.dataset.ya) {
      btn.dataset.ya = '1';
      btn.onclick = e => { e.preventDefault(); e.stopPropagation(); if (ops) ops.hidden = !ops.hidden; };
    }
    caja.querySelectorAll('[data-pos]').forEach(b => {
      if (b.dataset.ya) return; b.dataset.ya = '1';
      b.onclick = async e => {
        e.preventDefault(); e.stopPropagation();
        const p = presetsPosponer().find(x => x.id === b.dataset.pos); if (!p) return;
        await persistePospuesta(t, q, p.hasta);
        say?.(chipPospuesta(p.hasta) + '. Vuelve sola a esa hora.', [], 5000);
        refresh?.();
      };
    });
    const cuando = caja.querySelector('.pos-cuando');
    if (cuando && !cuando.dataset.ya) {
      cuando.dataset.ya = '1';
      cuando.onchange = async e => {
        e.stopPropagation();
        const hasta = parseHasta(cuando.value); if (!hasta || hasta <= ahora()) return say?.('Elige una hora futura.', [], 4000);
        await persistePospuesta(t, q, hasta);
        say?.(chipPospuesta(hasta) + '. Vuelve sola a esa hora.', [], 5000);
        refresh?.();
      };
    }
    const inp = caja.querySelector('.presp-corta'), env = caja.querySelector('.penv-corta');
    const enviaCorta = async e => {
      e?.preventDefault?.(); e?.stopPropagation?.();
      const p = payloadRespuestaCorta(inp?.value); if (!p) return inp?.focus();
      const vista = pregunta?.ficha?.({ file: t.file, k: q.k, pinta() { refresh?.(); } }) || { file: t.file, k: q.k, q, el: caja, a: null };
      vista.el = caja; vista.q = q;
      const larga = caja.querySelector('.presp');
      if (larga) { larga.value = p.s; larga.dispatchEvent(new Event('input')); }
      const dest = caja.querySelector('.penv') || caja.querySelector('[data-op]');
      if (caja.querySelector('.penv')) caja.querySelector('.penv').click();
      else if (pregunta?.enlaza) {
        pregunta.enlaza(vista, caja);
        caja.querySelector('.penv')?.click();
      }
      if (inp) inp.value = '';
    };
    if (env && !env.dataset.ya) { env.dataset.ya = '1'; env.onclick = enviaCorta; }
    if (inp && !inp.dataset.ya) {
      inp.dataset.ya = '1';
      inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); enviaCorta(e); } };
      inp.oninput = () => { const l = caja.querySelector('.presp'); if (l) { l.value = inp.value; l.dispatchEvent(new Event('input')); } }; // a medias, no se pierde al repintar
      inp.onclick = e => e.stopPropagation();
      inp.onpointerdown = e => e.stopPropagation();
    }
  }

  function trasPanel() {
    const t = tOf(document.querySelector('#panel')?.dataset?.f) || tOf(estado?.() && document.querySelector('#panel') && [...(estado().tasks || [])].find(x => x.file === document.querySelector('#panel').dataset.f)?.file);
    const panel = $('#panel'); if (!panel || panel.hidden) return;
    const file = panel.dataset.f, task = tOf(file); if (!task) return;
    const abiertas = fuente0?.de?.(task) || fuente?.de?.(task) || [];
    const q = (fuente?.de?.(task) || [])[0] || abiertas.find(x => estaPospuesta(x, task, store, ahora()));
    const preg = $('#ppreg');
    if (preg && q) inyectaPregunta(preg, task, q);
    else if (preg && abiertas[0] && estaPospuesta(abiertas[0], task, store, ahora())) {
      if (!preg.querySelector('.pospuesta-chip')) preg.insertAdjacentHTML('afterbegin', `<p class="pospuesta-chip">${chipPospuesta(hastaDe(abiertas[0], task, store, ahora()))}</p>`);
    }
    const hist = htmlHistorial(task, esc);
    if (hist) {
      const resumen = $('#presumen'), historial = $('#phistorial');
      if (historial && !historial.querySelector('.preg-hist')) historial.insertAdjacentHTML('afterbegin', hist.replace('id="ppreg-hist"', 'id="ppreg-hist-h"'));
      if (resumen && !resumen.querySelector('.preg-hist')) resumen.insertAdjacentHTML('beforeend', hist);
    }
    const pill = htmlMotivo(task, esc);
    if (pill && !$('#panel .aparque-pill')) {
      const h2 = panel.querySelector('h2');
      h2?.insertAdjacentHTML('afterend', pill);
    }
    const foto = $('#pfoto');
    if (foto) { foto.style.minHeight = ''; }
  }

  function trasLista() {
    $$('#lista .tar').forEach(card => {
      const file = card.dataset.f, t = tOf(file); if (!t) return;
      const q = (fuente?.de?.(t) || [])[0];
      const preg = card.querySelector('.preg');
      if (preg && q) inyectaPregunta(preg, t, q);
      const pill = htmlMotivo(t, esc);
      if (pill && !card.querySelector('.aparque-pill')) card.querySelector('.tit')?.insertAdjacentHTML('afterend', pill);
      card.querySelectorAll('.resp-corta, .posponer, .presp-corta, .penv-corta, [data-posponer]').forEach(el => {
        el.addEventListener('click', e => e.stopPropagation());
        el.addEventListener('pointerdown', e => e.stopPropagation());
      });
    });
  }

  const trasBandeja = () => $$('#bandeja .pide').forEach(visteCaja);
  function visteCaja(caja) {
    const { f, k } = caja.dataset, t = f && (tOf(f) || fuente?.deSuelto?.(f));
    const q = t && !caja.classList.contains('hecha') && (fuente?.de?.(t) || []).find(x => x.k === k);
    if (q) inyectaPregunta(caja, t, q);
  }

  function miraTitulo() {
    const inp = $('#ntitle'); if (!inp) return;
    const pinta = () => {
      const lista = similares(inp.value, (estado?.()?.tasks || []).filter(t => t.status !== 'done'));
      let box = $('#nsimilares');
      const html = htmlSimilares(lista, esc);
      if (!html) { box?.remove(); return; }
      if (box) box.outerHTML = html; else inp.closest('label')?.insertAdjacentHTML('afterend', html);
      box = $('#nsimilares');
      box?.querySelectorAll('[data-abre-sim]').forEach(b => {
        b.onclick = e => { e.preventDefault(); e.stopPropagation(); $('#dlg')?.close(''); select?.(b.dataset.abreSim); };
      });
    };
    if (!inp.dataset.sim) { inp.dataset.sim = '1'; inp.addEventListener('input', pinta); }
    pinta();
  }

  function pideMotivo(t) {
    if (!t || solo?.si) return;
    motivoFile = t.file;
    $('#aparque-elige')?.remove();
    document.body.insertAdjacentHTML('beforeend', htmlSelectorMotivo());
    const el = $('#aparque-elige');
    const cierra = () => { el?.remove(); motivoFile = ''; };
    el.querySelectorAll('[data-motivo]').forEach(b => {
      b.onclick = async () => {
        const m = motivoValido(b.dataset.motivo), x = tOf(motivoFile);
        cierra();
        if (m && x) { try { await write(x, { aparque: m }); await load?.(); } catch (e) { say?.('No se guardó el motivo: ' + e.message + '.', [], 5000); } }
      };
    });
    setTimeout(() => { if ($('#aparque-elige') === el) cierra(); }, 20000);
  }

  function alAparcar(t, zona) {
    if (zona === 'parked') pideMotivo(t);
    else if (t?.aparque && zona && zona !== 'parked') write(t, { aparque: '' }).catch(() => {});
  }

  function fotoLista(file) {
    if (!file || !validaFoto(file).ok) return;
    if (previaUrl) URL.revokeObjectURL(previaUrl);
    previaUrl = URL.createObjectURL(file);
    $('#pfoto-previa')?.remove();
    $('#pmano')?.insertAdjacentHTML('afterend', htmlPreviaFoto(previaUrl));
  }

  function trasRefresh() {
    despierta();
    pintaCuenta();
    trasPanel();
    trasLista();
    trasBandeja();
    if ($('#dlg')?.open) miraTitulo();
    requestAnimationFrame(() => { pintaCuenta(); trasPanel(); trasLista(); trasBandeja(); });
  }

  document.addEventListener('click', e => {
    if (e.target.closest('#new')) setTimeout(miraTitulo, 0);
  });
  $('#ntitle')?.addEventListener('focus', miraTitulo);
  setInterval(() => { if (despierta()) refresh?.(); }, 15000);

  return {
    trasPanel, trasLista, trasBandeja, visteCaja, trasRefresh, pintaCuenta, pideMotivo, alAparcar, registra, miraTitulo, fotoLista, despierta,
    estaPospuesta: (q, t) => estaPospuesta(q, t, store, ahora()),
    muda() { trasRefresh(); },
  };
}

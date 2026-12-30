// Lote H: búsqueda por bot, títulos de antes, pasos repetidos, preguntas, vueltas a «Me toca», criterio de hecho y avisos. Sin DOM en lo que prueba lote-h.test.js.

const IAS = /^(Claude|Cursor|Grok)$/;
const SEMANA = 7 * 864e5;
const CORTE_LISTA = 160, CORTE_MENSAJE = 350;

const llano = s => String(s || '').normalize('NFD').replace(/[\u0300-\u0302\u0308]/g, '').toLowerCase();
const abierta = t => t && t.status !== 'done' && t.status !== 'parked';

// Nombres con los que una tarea se firmó: el bot de la nota, las firmas y los chats
export function nombresFirma(t) {
  const n = new Set();
  if (t?.ia_bot) n.add(t.ia_bot);
  for (const r of t?.firmas || []) if (r.bot) n.add(r.bot);
  for (const c of [t?.chat, ...(t?.team || [])]) if (c?.title && c.title !== c.ia) n.add(c.title);
  return [...n];
}

export function textoBusca(t) {
  return [t.title, ...(t.antes || []), t.next, t.toca, t.proyecto, t.criterio, t.ia, t.ia_bot, ...nombresFirma(t), t.body].filter(Boolean).join('\n');
}

export function mismosPasos(tareas) {
  const m = new Map();
  for (const t of tareas || []) {
    if (!abierta(t)) continue;
    const k = String(t.next || '').replace(/\s+/g, ' ').trim();
    if (!k) continue;
    if (!m.has(k)) m.set(k, []);
    m.get(k).push(t);
  }
  return [...m.values()].filter(l => l.length > 1);
}

export function pasoRepetido(t, tareas) {
  const k = String(t?.next || '').replace(/\s+/g, ' ').trim();
  if (!k || !abierta(t)) return [];
  return (tareas || []).filter(x => x.file !== t.file && abierta(x) && String(x.next || '').replace(/\s+/g, ' ').trim() === k);
}

export function preguntaMasVieja(todas) {
  const l = [...(todas || [])].sort((a, b) => (a.t || 1 / 0) - (b.t || 1 / 0) || String(a.titulo || '').localeCompare(b.titulo || '', 'es'));
  return l[0] || null;
}

export function cortePaso(next) {
  const s = String(next || '');
  if (s.length > CORTE_MENSAJE) return { n: s.length, donde: 'el mensaje a la IA lo corta a ' + CORTE_MENSAJE };
  if (s.length > CORTE_LISTA) return { n: s.length, donde: 'en la lista se corta a ' + CORTE_LISTA };
  return null;
}

export function deBot(t, bot) {
  const q = llano(bot);
  if (!q) return true;
  return nombresFirma(t).some(n => llano(n) === q) || llano(t?.ia_bot) === q;
}

export function botsDe(tareas) {
  const n = new Set();
  for (const t of tareas || []) for (const x of nombresFirma(t)) n.add(x);
  return [...n].sort((a, b) => a.localeCompare(b, 'es'));
}

export function permanenteQuieta(t, ahora = Date.now()) {
  if (t?.permanente !== '1' || t.status === 'done') return false;
  const toques = [t.mtime, ...(t.iteraciones || []).map(x => +new Date(x.t)), t.ia_desde && +new Date(t.ia_desde)].filter(n => n > 0);
  if (!toques.length) return false;
  return ahora - Math.max(...toques) >= SEMANA;
}

export function libresDesde(chats, bots, ahora = Date.now()) {
  const vistos = new Map();
  for (const c of [...(bots || []), ...(chats || [])]) {
    if (!c || c.archived || c.orq) continue;
    const id = c.id || c.title;
    if (!id || vistos.has(id)) continue;
    if (c.working || c.asks) continue;
    const last = +c.last || 0;
    vistos.set(id, { id, title: c.title || c.ia, ia: c.ia || '', desde: last, hace: last ? ahora - last : 0 });
  }
  return [...vistos.values()].sort((a, b) => (b.desde || 0) - (a.desde || 0) || a.title.localeCompare(b.title, 'es'));
}

export function horaFirma(t) {
  const ts = [t?.ia_desde && +new Date(t.ia_desde), ...(t?.firmas || []).map(r => +new Date(r.prorr || r.renov || r.desde || 0)), ...(t?.team || []).map(m => m.firma && +new Date(m.firma))].filter(n => n > 0);
  return ts.length ? Math.max(...ts) : 0;
}

export function grupoMine(t, preguntas) {
  return (preguntas?.(t) || []).length ? 'pregunta' : 'accion';
}

export function anadePaso(prev, linea) {
  const a = String(prev || '').replace(/\s+$/, ''), b = String(linea || '').replace(/\s+/g, ' ').trim();
  if (!b) return a;
  const n = a ? a + '\n' + b : b;
  return n.slice(0, 600);
}

export function notaPublica(t) {
  return String(t?.body || '').replace(/\r\n?/g, '\n');
}

export function htmlAntes(t, esc) {
  const l = t?.antes || [];
  if (!l.length) return '';
  return `<h3>Títulos de antes</h3><p class="m" id="pantes">${l.map(esc).join(' · ')}</p>`;
}

export function htmlCriterio(t, esc, solo) {
  const c = String(t?.criterio || '').trim();
  if (!c && solo) return '';
  return `<div class="cab"><h3>Para darla por hecha</h3></div>${solo ? `<p id="pcriterio-lee">${esc(c)}</p>` : `<textarea id="pcriterio" rows="2" maxlength="600" aria-label="Para darla por hecha">${esc(c)}</textarea>`}`;
}

export function htmlAvisoPaso(t, tareas, esc) {
  const otras = pasoRepetido(t, tareas), corte = cortePaso(t?.next);
  const bits = [];
  if (otras.length) bits.push(`El mismo siguiente paso está en ${otras.map(x => '«' + esc(x.title) + '»').join(', ')}.`);
  if (corte) bits.push(`El siguiente paso tiene ${corte.n} caracteres: ${corte.donde}.`);
  return bits.length ? `<p class="aviso-h" id="paviso-paso" role="status">${bits.join(' ')}</p>` : '';
}

export function htmlVueltas(t) {
  const n = t?.rastro?.vueltas;
  if (!n) return '';
  return `<p class="m" id="pvueltas">Esta semana volvió a «Me toca» ${n} ${n === 1 ? 'vez' : 'veces'}.</p>`;
}

export function fraseLibre(x, ahora = Date.now()) {
  if (!x.desde) return x.title + ': libre, sin hora de la última vez';
  const m = Math.round((ahora - x.desde) / 6e4);
  const h = m < 1 ? 'ahora mismo' : m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : `hace ${Math.round(m / 1440)} días`;
  return `${x.title}: libre desde ${h}`;
}

export { CORTE_LISTA, CORTE_MENSAJE, SEMANA, IAS };

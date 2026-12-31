import { nombreVisible } from './avatares-caja.js';
// Quién trabaja ahora, contado en un solo sitio: minimapa, lista, barra del móvil y tarea abierta dicen siempre lo mismo.
// curran(t): los que trabajan en una tarea (index.html). Quien lleva dos tareas sale en las dos cajas, y aquí cuenta en las dos
export function crearPresencia({curran,zona}){
  const de=t=>[...new Map(curran(t).map(c=>[c.id,c])).values()];
  // n: en todas esas tareas; zonas: cuántos en cada una, sin las que no tienen a nadie
  function cuenta(tareas){const zonas={};let n=0;for(const t of tareas){const k=de(t).length;if(k){n+=k;zonas[zona(t)]=(zonas[zona(t)]||0)+k}}return{n,zonas}}
  return{de,cuenta}}
// Lo que lee un lector de pantalla
export const frase=n=>n===1?'1 bot trabajando':n+' bots trabajando';
// Un punto por bot, del color de su IA, hasta tres, y cuántos son. l: lo que da de()
export const puntos=(l,IA)=>l.length?`<span class="bots" role="img" aria-label="${frase(l.length)}" title="${frase(l.length)}">${l.slice(0,3).map(c=>`<i style="--c:${IA[c.ia]}"></i>`).join('')}<b>${l.length}</b></span>`:'';

// Presencia: quién trabaja ahora, cuántos son y dónde está cada uno. El recuento no mira el DOM; la barra sí.
export const IAS = ['Claude', 'Cursor', 'Grok'];
export const LIMITE = 4 * 36e5;
const ahoraDe = ahora => ahora ?? Date.now();
const limiteDe = S => S?.limite || LIMITE;

// Un chat o una firma cuenta si trabaja o si la firma aún no ha caducado. El orquestador de Grok no.
export function enMarcha(c, limite = LIMITE, ahora) {
  if (!c || c.orq) return false;
  const t = ahoraDe(ahora);
  return !!((c.working && !c.orq) || (c.firma && t - new Date(c.firma) < limite));
}

export function firmaDe(t, bots = [], ahora, limite = LIMITE) {
  const t0 = ahoraDe(ahora);
  if (!(t?.ia && t.ia_desde && t0 - new Date(t.ia_desde) < limite)) return null;
  const bot = t.ia_bot ? bots.find(b => String(b.title || '').toLowerCase() === String(t.ia_bot).toLowerCase())
    : t.chat?.ia === t.ia && !t.chat.orq && t.chat;
  return { ...(bot || { id: t.ia + '@' + t.file, title: t.ia_bot || t.ia }), ia: t.ia, firma: t.ia_desde, puente: t.puente };
}

// Los que trabajan ahora en la tarea: la misma gente de la que salen el brillo y los avatares.
export function curranDe(t, bots = [], ahora, limite = LIMITE) {
  if (!t || t.status === 'done') return [];
  const f = firmaDe(t, bots, ahora, limite);
  const mates = [t.chat, ...(t.team || [])].map(c => c && enMarcha(c, limite, ahora) && (c.nochat ? { ...c, id: c.ia + '@' + t.file } : c)).filter(Boolean);
  return [f, ...mates].filter(Boolean);
}

export function idDe(c, quien) {
  if (!c) return '';
  if (quien) return quien(c).id;
  return c.id || '';
}

const unico = (l, id) => { const m = new Map(); for (const c of l) { const k = id(c); if (k && !m.has(k)) m.set(k, c); } return [...m.values()]; };

export function enCaja(t, bots, ahora, limite, quien) {
  return unico(curranDe(t, bots, ahora, limite), c => idDe(c, quien));
}

export function cuantosEnCaja(t, bots, ahora, limite, quien) {
  return enCaja(t, bots, ahora, limite, quien).length;
}

function nombraTarea(S, c) {
  return (S.tasks || []).some(t => t.status !== 'done' && [t.chat, ...(t.team || [])].some(x => x?.id === c.id));
}

// Recuento vivo: bots distintos, no tareas. «sin tarea» son los que trabajan y ninguna nota abierta los nombra.
export function recuento(S = {}, { ahora, quien } = {}) {
  const t0 = ahoraDe(ahora), limite = limiteDe(S), bots = S.bots || [], id = c => idDe(c, quien);
  const porId = new Map();
  const pon = (c, file, sinTarea) => {
    const k = id(c); if (!k) return;
    const x = porId.get(k) || { id: k, ia: c.ia, nombre: c.title || c.ia, files: [], sinTarea: true, chat: c };
    if (file && !x.files.includes(file)) x.files.push(file);
    if (!sinTarea) x.sinTarea = false;
    if (!x.nombre || x.nombre === x.ia) x.nombre = c.title || x.nombre;
    porId.set(k, x);
  };
  for (const t of S.tasks || []) {
    if (t.status === 'done') continue;
    for (const c of enCaja(t, bots, t0, limite, quien)) pon(c, t.file, false);
  }
  const enTarea = new Set([...porId.keys()]);
  for (const c of [...(S.chats || []), ...bots]) {
    if (!c?.working || c.orq) continue;
    const k = id(c); if (!k || enTarea.has(k) || porId.has(k)) continue;
    if (c.ia !== 'Grok' && nombraTarea(S, c)) continue;
    if (c.ia === 'Grok' && nombraTarea(S, c)) continue;
    pon(c, '', true);
  }
  const lista = [...porId.values()].map(x => ({ ...x, carga: x.files.length })).sort((a, b) => IAS.indexOf(a.ia) - IAS.indexOf(b.ia) || String(a.nombre).localeCompare(b.nombre, 'es') || a.id.localeCompare(b.id));
  const enTareasLista = lista.filter(x => !x.sinTarea), sinTareaLista = lista.filter(x => x.sinTarea);
  const porIA = Object.fromEntries(IAS.map(ia => [ia, lista.filter(x => x.ia === ia).length]));
  const porCaja = {};
  for (const t of S.tasks || []) {
    if (t.status === 'done') continue;
    const n = cuantosEnCaja(t, bots, t0, limite, quien);
    if (n) porCaja[t.file] = n;
  }
  return { n: lista.length, enTareas: enTareasLista.length, sinTarea: sinTareaLista.length, porIA, lista, enTareasLista, sinTareaLista, porCaja };
}

export function fraseAhora(n) {
  return n === 1 ? '1 bot trabajando ahora' : n + ' bots trabajando ahora';
}

export function desglose(enTareas, sinTarea) {
  return sinTarea ? enTareas + ' en tareas · ' + sinTarea + ' sin tarea' : '';
}

export function siguiente(lista, actual) {
  if (!lista?.length) return null;
  const i = lista.findIndex(x => x.id === actual);
  return lista[(i + 1) % lista.length];
}

export function cambio(antes = [], ahora = []) {
  const A = new Set(antes.map(x => x.id)), B = new Set(ahora.map(x => x.id));
  return { entra: ahora.filter(x => !A.has(x.id)), sale: antes.filter(x => !B.has(x.id)), delta: ahora.length - antes.length };
}

export function apagaCaja(t, solo, bots, ahora, limite, quien) {
  return !!solo && cuantosEnCaja(t, bots, ahora, limite, quien) === 0;
}

export function filtraIA(puestos, ia) {
  const s = new Set(puestos); s.delete(ia) || s.add(ia); return s;
}

export function retratoVars(cuerpo, fila, cuerpos) {
  const L = cuerpos?.length ? cuerpos : [cuerpo || 'goblin'], i = Math.max(0, L.indexOf(cuerpo));
  return `--n:${L.length < 2 ? 0 : i / (L.length - 1)};--f:${fila}`;
}

export function filaDe(ia, piel) {
  return piel && piel !== ia ? 3 : Math.max(0, IAS.indexOf(ia));
}

const $ = s => document.querySelector(s);

export function crearHudPresencia({ estado, quien, IA, cuerpos, cuerpoDe, filtros, ve, lista, veSinTarea, cerca, proyecta, avatares, cajas, nivel, despierta, esc, estrecha }) {
  const header = document.querySelector('header');
  header.insertAdjacentHTML('beforeend', `<div id="presencia" hidden>
    <button type="button" id="presencia-n" aria-pressed="false"></button>
    <span id="presencia-desglose" hidden></span>
    <span id="presencia-ias"></span>
    <span id="presencia-caras"></span>
    <button type="button" id="presencia-sigue" title="Siguiente bot activo (tecla B)">Siguiente</button>
  </div>`);
  const stage = $('#stage');
  stage.insertAdjacentHTML('beforeend', '<div id="presencia-mundo" aria-hidden="true"></div>');
  const caja = $('#presencia'), nBtn = $('#presencia-n'), des = $('#presencia-desglose'), iasEl = $('#presencia-ias'), caras = $('#presencia-caras'), mundo = $('#presencia-mundo');
  let solo = false, ciclo = '', prev = [], visto = false, flash = new Set(), ultimo = recuento(estado(), { quien });
  const quieto = () => (nivel?.() || '') === 'quietas' || document.documentElement.classList.contains('quieto');
  const suave = () => (nivel?.() || '') === 'suaves' || document.documentElement.classList.contains('suave');

  function anima(entraSale) {
    if (quieto()) { caja.classList.remove('pulso', 'salta'); return; }
    caja.classList.remove('pulso', 'salta'); void caja.offsetWidth;
    caja.classList.add('pulso');
    if (!suave()) caja.classList.add('salta');
    if (entraSale) for (const ia of flash) iasEl.querySelector(`[data-ia="${ia}"]`)?.classList.add('flash');
    flash = new Set();
    setTimeout(() => { caja.classList.remove('pulso', 'salta'); iasEl.querySelectorAll('.flash').forEach(e => e.classList.remove('flash')); }, quieto() ? 0 : 700);
  }

  // En una pantalla estrecha, el recuento y las tres IAs caben enteros: si no, se van la frase, «bots» y los nombres, por ese orden
  function ajusta() {
    if (!estrecha?.()) return delete caja.dataset.corto;
    for (const n of [0, 1, 2, 3]) { caja.dataset.corto = n; if (iasEl.getBoundingClientRect().right - caja.getBoundingClientRect().left + caja.scrollLeft <= caja.clientWidth + .5) break; }
  }
  addEventListener('resize', ajusta);

  function pinta() {
    const S = estado(), r = recuento(S, { quien });
    ultimo = r;
    caja.hidden = false;
    nBtn.innerHTML = `<b>${r.n}</b><span>${r.n === 1 ? 'bot' : 'bots'}<i> trabajando ahora</i></span>`;
    nBtn.title = solo ? 'Quitar «solo activos»' : 'Ver solo las cajas con alguien trabajando';
    nBtn.setAttribute('aria-pressed', solo);
    nBtn.setAttribute('aria-label', fraseAhora(r.n) + (solo ? '. Solo activos' : ''));
    const d = desglose(r.enTareas, r.sinTarea);
    des.hidden = !d; des.innerHTML = d ? `<button type="button" id="presencia-sin" >${esc(d)}</button>` : '';
    iasEl.innerHTML = IAS.map(ia => {
      const n = r.porIA[ia] || 0, on = filtros?.tiene?.(ia);
      return `<button type="button" class="presencia-ia" data-ia="${ia}" aria-pressed="${!!on}" style="--c:${IA[ia]}" title="Filtrar ${ia}"><i class="silueta"></i><span>${ia}</span> <b>${n}</b></button>`;
    }).join('');
    const cuerposL = cuerpos?.() || [];
    caras.innerHTML = r.lista.map(b => {
      const q = quien?.(b.chat || { id: b.id, ia: b.ia, title: b.nombre }) || b;
      const cuerpo = cuerpoDe?.(b) || 'goblin', fila = filaDe(q.ia || b.ia, q.piel);
      return `<button type="button" class="presencia-cara" data-id="${esc(b.id)}" title="${esc(b.nombre)}" style="--c:${IA[b.ia]};${retratoVars(cuerpo, fila, cuerposL)}"><i></i>${b.carga > 1 ? `<em>${b.carga}</em>` : ''}</button>`;
    }).join('');
    if (visto) {
      const c = cambio(prev, r.lista);
      if (c.delta || c.entra.length || c.sale.length) {
        flash = new Set([...c.entra, ...c.sale].map(x => x.ia));
        anima(true);
      }
    }
    ajusta(); prev = r.lista; visto = true;
    document.documentElement.classList.toggle('solo-activos', solo);
    return r;
  }

  function etiquetas({ hoverId, zoomCerca } = {}) {
    const r = ultimo, bits = [];
    const listaAv = avatares?.() || [];
    for (const a of listaAv) {
      if (!a || a.adios) continue;
      const trabaja = r.lista.some(x => x.id === a.id || x.id === a.bot?.id);
      if (!trabaja) continue;
      const file = a.piel?.userData?.f, enCaja = file ? listaAv.filter(x => x && !x.adios && x.piel?.userData?.f === file).length : 1;
      const hover = a.id === hoverId || a.bot?.id === hoverId;
      if (!nombreVisible({ enCaja, hover, zoomCerca })) continue;
      const p = proyecta?.(a); if (!p) continue;
      bits.push(`<span class="presencia-nombre" style="left:${p.x}px;top:${p.y}px;--c:${IA[a.bot?.ia] || '#fff'}">${esc(a.bot?.nombre || a.id)}</span>`);
    }
    for (const b of cajas?.() || []) {
      if (!b?.t) continue;
      const n = r.porCaja[b.t.file] || 0; if (n < 2) continue;
      const p = proyecta?.(b, 'caja'); if (!p) continue;
      bits.push(`<span class="presencia-xn" style="left:${p.x}px;top:${p.y}px">×${n}</span>`);
    }
    const html = bits.join('');
    if (mundo.dataset.k !== html) { mundo.dataset.k = html; mundo.innerHTML = html; }
  }

  nBtn.onclick = () => { solo = !solo; pinta(); despierta?.(); };
  des.onclick = e => { if (e.target.closest('#presencia-sin')) veSinTarea?.(); };
  iasEl.onclick = e => { const b = e.target.closest('[data-ia]'); if (b) filtros?.pulsa?.(b.dataset.ia); };
  caras.onclick = e => { const b = e.target.closest('[data-id]'); if (b) { ciclo = b.dataset.id; (lista || ve)?.(b.dataset.id); } };
  $('#presencia-sigue').onclick = () => salta();
  pinta();

  function salta() {
    const r = recuento(estado(), { quien });
    const x = siguiente(r.lista, ciclo); if (!x) return;
    ciclo = x.id; ve?.(x.id); despierta?.();
  }

  return {
    pinta, etiquetas, salta,
    get solo() { return solo; },
    apaga: t => !!solo && t?.status !== 'done' && !(ultimo.porCaja[t.file] > 0),
    recuento: () => ultimo,
  };
}

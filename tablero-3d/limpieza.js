// Limpieza del tablero: filtros, «Hecho» de hoy, aparcadas de un proyecto. Sin DOM en las funciones puras.
import { preguntaVieja } from './caja-marcas.js';
const DIA = 864e5, SEMANA = 7 * DIA;

export const proyectoDe = t => String(t?.proyecto || '').trim();
export const sinProyecto = t => t && t.status !== 'done' && !proyectoDe(t);

export function nuncaFirmada(t) {
  if (!t || t.status === 'done') return false;
  if (t.ia_desde || t.ia) return false;
  if ((t.firmas || []).length) return false;
  if ((t.team || []).some(m => m.firma)) return false;
  return true;
}

export function aparcadaVieja(t, ahora = Date.now()) {
  if (!t || t.status !== 'parked') return false;
  const desde = t.aparcada || t.aparcada_vista;
  if (desde) return ahora - +new Date(desde) > SEMANA;
  return false;
}

export function hechaHoy(t, ahora = Date.now()) {
  if (!t || t.status !== 'done') return false;
  if (!t.cierre) return false;
  const d = new Date(t.cierre), h = new Date(ahora);
  return d.getFullYear() === h.getFullYear() && d.getMonth() === h.getMonth() && d.getDate() === h.getDate();
}

export function ocultaHecho(t, { verAntes = false, ahora = Date.now(), sel } = {}) {
  if (!t || t.status !== 'done' || verAntes) return false;
  if (sel && t.file === sel) return false;
  if (!t.cierre) return false;
  return !hechaHoy(t, ahora);
}

export function aparcadasDe(tareas, proyecto) {
  const p = String(proyecto || '').trim().toLowerCase();
  if (!p) return [];
  return (tareas || []).filter(t => t.status === 'parked' && proyectoDe(t).toLowerCase() === p);
}

export function proyectosAparcados(tareas) {
  const m = new Map();
  for (const t of tareas || []) {
    if (t.status !== 'parked') continue;
    const p = proyectoDe(t); if (!p) continue;
    m.set(p, (m.get(p) || 0) + 1);
  }
  return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0], 'es')).map(([nombre, n]) => ({ nombre, n }));
}

// Desde cuándo está aparcada: su sello, lo que dice el rastro y, sin ellos, su último cambio
export const desdeAparcada = t => +new Date(t.aparcada || t.aparcada_vista || 0) || t.mtime || 0;
export const porAparcada = (a, b) => desdeAparcada(a) - desdeAparcada(b) || a.title.localeCompare(b.title, 'es');

export function faltaPasoAlPasar(t, zona) {
  return zona === 'claude' && t && t.status !== 'done' && !String(t.next || '').trim();
}

export function crearLimpieza({ esc, store, tareas, zona, pregunta, write, say, vista, filtros, dueño, refresca, sel }) {
  let verAntes = !!store.get('hecho-antes', false);
  const FIL = {
    preg24: ['preguntas de más de 24 h', t => preguntaViejaDe(t)],
    nunca: ['nunca firmadas', t => nuncaFirmada(t)],
    park7: ['aparcadas más de una semana', t => aparcadaVieja(t)],
    'sin-proy': ['sin proyecto', t => sinProyecto(t)],
    prueba: ['esperando tu prueba', t => !!(t.prueba && t.status !== 'done')],
  };
  function preguntaViejaDe(t) {
    return preguntaVieja(pregunta?.(t) || [], Date.now(), DIA);
  }
  function html() {
    const l = proyectosAparcados(tareas()), orden = store.get('orden-toca', 'mano');
    return `<h3>Qué me toca</h3>
<label class="inter"><input type="checkbox" data-k="orden"${orden === 'prioridad' ? ' checked' : ''}>Ordenar «Me toca» por prioridad</label>
<p>Si lo quitas, vuelve el orden a mano de este aparato.</p>
<label class="inter"><input type="checkbox" data-k="orden-park"${store.get('orden-aparcado', false) ? ' checked' : ''}>Ordenar «Aparcado» por fecha, la más antigua arriba</label>
<h3>Limpieza</h3>
<div class="etis">${Object.entries(FIL).map(([k, [n]]) => `<button data-k="${k}" aria-pressed="${!!filtros()?.tiene(k)}">${esc(n)}</button>`).join('')}</div>
<label class="inter"><input type="checkbox" data-k="hecho"${verAntes ? ' checked' : ''}>Ver en «Hecho» también las de otros días</label>
${l.length ? `<h3>Reactivar aparcadas</h3><div class="etis">${l.map(x => `<button data-proy="${esc(x.nombre)}">${esc(x.nombre)} · ${x.n}</button>`).join('')}</div>` : ''}`;
  }
  async function reactivar(nombre) {
    const l = aparcadasDe(tareas(), nombre);
    if (!l.length) return say('No hay aparcadas de «' + nombre + '».', [], 4000);
    if (!confirm(`¿Reactivar ${l.length} ${l.length === 1 ? 'tarea aparcada' : 'tareas aparcadas'} de «${nombre}»?`)) return;
    const hechas = [];
    for (const t of l) {
      const set = { status: 'active', aparque: '' };
      if (await write(t, set)) hechas.push({ file: t.file, status: 'parked', aparque: t.aparque || '' });
    }
    say(hechas.length + (hechas.length === 1 ? ' tarea reactivada.' : ' tareas reactivadas.'), hechas.length ? [['Deshacer', async () => {
      for (const x of hechas) { const t = tareas().find(z => z.file === x.file); if (t) await write(t, { status: 'parked', aparque: x.aparque }); }
    }]] : [], 8000);
    refresca?.();
  }
  function clic(b) {
    if (b.dataset.proy) return reactivar(b.dataset.proy);
    if (FIL[b.dataset.k]) filtros()?.pulsa(b.dataset.k);
  }
  function escribe(e) {
    if (e.dataset.k === 'orden') { store.set('orden-toca', e.checked ? 'prioridad' : 'mano'); refresca?.(); }
    if (e.dataset.k === 'orden-park') { store.set('orden-aparcado', e.checked); refresca?.(); }
    if (e.dataset.k === 'hecho') { verAntes = e.checked; store.set('hecho-antes', verAntes); refresca?.(); }
  }
  vista.suma('mi-limpieza', { html, clic, escribe });
  return {
    FIL, get verAntes() { return verAntes; },
    ocultaHecho: t => ocultaHecho(t, { verAntes, sel: sel?.() }),
    ordenPrio: () => store.get('orden-toca', 'mano') === 'prioridad',
    ordenAparcado: () => store.get('orden-aparcado', false),
    faltaPasoAlPasar,
  };
}

// Textos y acciones de IAs, bots e historial. El cálculo vive en rastro, que llega ya hecho en cada tarea.
const IAS = ['Claude', 'Cursor', 'Grok'];

export function quienTiene(t) {
  const ia = t?.ia || (IAS.includes(t?.toca) ? t.toca : '');
  const bot = t?.ia_bot || (t?.chat && !t.chat.archived && t.chat.ia === ia ? t.chat.title : '') || '';
  if (!ia) return 'Sin IA';
  return bot && bot !== ia ? ia + ' · ' + bot : ia;
}

export function firmasPorBot(tareas) {
  const m = new Map();
  for (const t of tareas || []) for (const r of t.firmas || []) {
    const k = r.bot || r.ia; if (!k) continue;
    m.set(k, (m.get(k) || 0) + 1);
  }
  return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([bot, n]) => ({ bot, n }));
}

export function semanaCierres(tareas, ahora = Date.now()) {
  const diaDe = t => { const d = new Date(t); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-'); };
  const out = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(ahora); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - i);
    const ini = +d, fin = ini + 864e5;
    out.push({ dia: diaDe(ini), n: (tareas || []).filter(t => t.status === 'done' && t.cierre >= ini && t.cierre < fin).length });
  }
  return out;
}

export function htmlPasa(t, { bots = [], solo = false, esc = s => s } = {}) {
  if (solo || t.status === 'done') return '';
  const ops = ['<option value="">Elegir…</option>', ...IAS.map(w => `<option value="${w}">${w}</option>`),
    ...bots.filter(b => b.ia === 'Grok' && b.title).map(b => `<option value="Grok · ${esc(b.title)}">Grok · ${esc(b.title)}</option>`)];
  return `<div id="ppasa" class="pasa"><label>Pasar a otra IA<select id="ppasa-quien">${ops.join('')}</select></label><button type="button" id="ppasa-ya" class="main">Pasar a otra IA</button></div>`;
}

export function setDePase(v) {
  const m = /^(Claude|Cursor|Grok)(?: · (.+))?$/.exec(String(v || '').trim());
  if (!m) return null;
  return { ia: m[1], ia_bot: m[2] || '', ia_desde: '', toca: m[1], status: 'active', puente: '' };
}

export function htmlChoque(t, esc = s => s) {
  const c = t?.rastro?.choque; if (!c) return '';
  return `<p class="choque" role="status">${esc(c.a)} y ${esc(c.b)} guardaron esta nota con menos de un minuto de diferencia.</p>`;
}

export function htmlBotsHoy(t, { dueño = '', esc = s => s } = {}) {
  const l = t?.rastro?.botsHoy || [];
  if (!l.length) return '';
  return `<p class="m" id="pbots-hoy">${l.length === 1 && l[0] === dueño ? 'Hoy la modificaste tú' : 'Hoy la modificaron: ' + l.map(q => q === dueño ? 'tú' : esc(q)).join(', ')}.</p>`;
}

export function cambioTexto(antes, ahora) {
  const a = String(antes || '').replace(/\s+/g, ' ').trim(), b = String(ahora || '').replace(/\s+/g, ' ').trim();
  if (a === b) return 0;
  let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++;
  let j = 0; while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
  const n = Math.max(a.length, b.length, 1);
  return Math.min(100, Math.max(1, Math.round(100 * (n - i - j) / n)));
}

const PRIO = { high: 'Alta', medium: 'Media', low: 'Baja' };
// Lo último, arriba
const htmlPrioridades = (l, { esc, dueño, cuando }) => l?.length ? `<h3>Prioridad</h3><ul id="pprioridades">${[...l].reverse().map(x => `<li><b>${PRIO[x.de] || esc(x.de)} → ${PRIO[x.a] || esc(x.a)}</b> <span>${x.quien === dueño ? 'Tú' : esc(x.quien || 'sin dato de quién')} · ${cuando(x.t)}</span></li>`).join('')}</ul>` : '';

export function htmlHistorialExtra(t, { leido = '', esc = s => s, solo = false, dueño = '', cuando = String } = {}) {
  const r = t?.rastro || {}, partes = [];
  if (r.nextAntes != null && r.nextAntes !== (t.next || '')) {
    partes.push(`<h3>Siguiente paso</h3><p id="pnext-cambio">Antes: «${esc(r.nextAntes || 'vacío')}». Ahora: «${esc(t.next || 'vacío')}».</p>${solo ? '' : '<button type="button" id="pnext-deshace">Deshacer solo el siguiente paso</button>'}`);
  }
  if (leido !== '' && leido !== (t.body || '')) {
    partes.push(`<p class="m" id="pnota-cambio">Desde la última lectura cambió un ${cambioTexto(leido, t.body)} % del texto de la nota.</p>`);
  }
  partes.push(htmlPrioridades(r.prioridades, { esc, dueño, cuando }));
  return partes.join('');
}

// Las que están en «Hecho» desde el lunes
export function hechasSemana(tareas, ahora = Date.now()) {
  const d = new Date(ahora), lunes = +new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getDay() + 6) % 7);
  return (tareas || []).filter(t => t.status === 'done' && t.cierre >= lunes && t.cierre <= ahora).length;
}
export const fraseSemana = n => `${n} ${n === 1 ? 'tarea pasó' : 'tareas pasaron'} a «Hecho» esta semana`;

export function htmlSemana(dias, n = 0) {
  if (!dias?.length) return '';
  return `<p class="semana-cierres" id="semana-cierres"><b>${fraseSemana(n)}.</b> Últimos siete días: ${dias.map(d => `${d.dia.slice(8)}/${d.dia.slice(5, 7)} · ${d.n}`).join(' · ')}</p>`;
}

export function htmlFirmasBot(l, esc = s => s) {
  if (!l?.length) return '';
  return `<p class="firmas-bot" id="firmas-bot">${l.map(x => `${esc(x.bot)} · ${x.n}`).join(' · ')}</p>`;
}

export function htmlCierres(tareas, dueño, esc = s => s) {
  const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
  const fin = +hoy + 864e5, del = (tareas || []).filter(t => t.status === 'done' && t.cierre >= +hoy && t.cierre < fin);
  if (!del.length) return '';
  const grupos = new Map();
  for (const t of del) {
    const q = t.rastro?.cerro || '';
    const k = !q ? 'Sin dato de quién cerró' : q === dueño ? 'Tú' : q;
    if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k).push(t);
  }
  const orden = [...grupos.keys()].sort((a, b) => a === 'Tú' ? -1 : b === 'Tú' ? 1 : a.localeCompare(b));
  return `<section class="cierres-quien" id="cierres-quien"><h3>Cerradas hoy, por quién</h3>${orden.map(k => `<p><b>${esc(k)}</b> · ${grupos.get(k).map(t => esc(t.title)).join(', ')}</p>`).join('')}</section>`;
}

// Lo que cambió hoy, separado: primero lo tuyo y luego cada IA
export function htmlCambiosHoy(tareas, { dueño, hoy, esc = s => s }) {
  const g = new Map(), hora = t => new Date(t).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' });
  for (const t of tareas || []) for (const c of t.rastro?.cambiosHoy || []) {
    const de = (t.rastro.columnasHoy || []).filter(x => x.quien === c.quien), va = de.length && de[0].de !== de.at(-1).a ? `${de[0].de} → ${de.at(-1).a}` : 'columna';
    const nueva = t.created === hoy && t.creada_por === c.quien, que = [nueva && 'la creó', ...c.que.map(q => q === 'columna' ? va : q)].filter(Boolean).join(', ') || 'otros datos';
    if (!g.has(c.quien)) g.set(c.quien, []);
    g.get(c.quien).push({ t: c.t, file: t.file, title: t.title, que: nueva && c.quien === dueño ? que.replace('la creó', 'la creaste') : que });
  }
  if (!g.size) return '';
  const rango = q => q === dueño ? 0 : q ? 1 : 2, quienes = [...g.keys()].sort((a, b) => rango(a) - rango(b) || a.localeCompare(b, 'es'));
  return `<section class="cambios-hoy" id="cambios-hoy"><h3>Cambios de hoy, por quién</h3>${quienes.map(q => `<h4>${q === dueño ? 'Tú' : esc(q || 'Sin dato de quién')} <small>${g.get(q).length}</small></h4><ul>${g.get(q).sort((a, b) => a.t - b.t).map(x => `<li><button data-f="${esc(x.file)}"><b>${esc(x.title)}</b><span>${hora(x.t)} · ${esc(x.que)}</span></button></li>`).join('')}</ul>`).join('')}</section>`;
}

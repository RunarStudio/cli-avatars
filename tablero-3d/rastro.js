// Lo que las versiones de una nota dicen sin inventar horas: quién cerró, choques de guardado, reaperturas y cambios de columna.
// Un paso sin quién es lo que cambió fuera del tablero.
// pasos: [{ t, quien, status, next, toca, body, prio?: [antes, después] }] en orden, la más vieja primero. Sin DOM.
const IAS = /^(Claude|Cursor|Grok)(?: · .+)?$/;
const MINUTO = 6e4;

const esIA = q => IAS.test(String(q || ''));
const diaDe = t => {
  const d = new Date(t);
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-');
};
const zona = (p, dueño) => p.status === 'done' ? 'Hecho' : p.status === 'parked' ? 'Aparcado' : p.status === 'waiting' ? 'Otros / espera' : p.toca === dueño ? 'Me toca' : /^(Claude|Cursor|Grok)$/.test(p.toca) ? 'IAs' : 'Otros / espera';

function de(pasos, { ahora = Date.now(), dueño = 'Me', hoy = diaDe(ahora) } = {}) {
  const l = Array.isArray(pasos) ? pasos : [];
  let cerro = '', reabre = 0, nextAntes = null, choque = null, vueltas = 0;
  const botsHoy = [], columnasHoy = [], prioridades = l.filter(p => p.prio).slice(-10).map(p => ({ t: p.t, quien: p.quien || '', de: p.prio[0], a: p.prio[1] }));
  const vistos = new Set(), cambios = new Map();
  const semana = ahora - 7 * 864e5;
  // Lo que cambió hoy cada uno. La primera vez que se apunta una nota no se sabe qué cambió
  l.forEach((b, i) => {
    if (diaDe(b.t) !== hoy || !i && !b.quien) return;
    const a = l[i - 1], q = b.quien || '', c = cambios.get(q) || { quien: q, que: [] };
    for (const [si, que] of [[a && (a.status !== b.status || a.toca !== b.toca), 'columna'], [a && a.next !== b.next, 'siguiente paso'], [a && a.body !== b.body, 'nota'], [b.prio, 'prioridad']]) if (si && !c.que.includes(que)) c.que.push(que);
    if (!q && !c.que.length) return;
    c.t = b.t; cambios.set(q, c);
  });
  for (let i = 1; i < l.length; i++) {
    const a = l[i - 1], b = l[i];
    if (a.status === 'done' && b.status !== 'done') reabre++;
    if (a.status !== 'done' && b.status === 'done') cerro = b.quien || '';
    if (zona(a, dueño) !== 'Me toca' && zona(b, dueño) === 'Me toca' && b.t >= semana) vueltas++;
    if ((a.status !== b.status || a.toca !== b.toca) && diaDe(b.t) === hoy) columnasHoy.push({ t: b.t, quien: b.quien || '', de: zona(a, dueño), a: zona(b, dueño) });
    if (esIA(b.quien)) for (let j = i - 1; j >= 0; j--) if (esIA(l[j].quien) && l[j].quien !== b.quien && b.t - l[j].t >= 0 && b.t - l[j].t < MINUTO) { choque = { a: l[j].quien, b: b.quien, t: b.t }; break; }
  }
  if (l.length && l.at(-1).status === 'done' && !cerro) cerro = l.at(-1).quien || '';
  for (let i = l.length - 1; i >= 0; i--) if (l[i].quien && diaDe(l[i].t) === hoy && !vistos.has(l[i].quien)) { vistos.add(l[i].quien); botsHoy.push(l[i].quien); }
  botsHoy.reverse();
  const actual = l.at(-1);
  if (actual) for (let i = l.length - 2; i >= 0; i--) if (l[i].next !== actual.next) { nextAntes = l[i].next; break; }
  if (choque && ahora - choque.t > 864e5) choque = null;
  return { cerro, reabre, nextAntes, choque, botsHoy, columnasHoy, vueltas, dueño, ...(prioridades.length && { prioridades }), ...(cambios.size && { cambiosHoy: [...cambios.values()] }) };
}

// Cada cambio de una tarea, lo último arriba: { t, quien, columna: [de, a] o nada, que: [[qué, cómo]] } con lo que cambió en la nota
function cambios(pasos, dueño = 'Me') {
  const corta = (s, n = 140) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; }, PRIO = { high: 'Alta', medium: 'Media', low: 'Baja' };
  return pasos.map((b, i) => {
    const a = pasos[i - 1]; if (!a) return null;
    const que = [], de = zona(a, dueño), va = zona(b, dueño), antes = new Set(a.body.split('\n').map(x => x.trim())), nueva = b.body.split('\n').find(x => x.trim() && !antes.has(x.trim()));
    if (a.next !== b.next) que.push(['Siguiente paso:', b.next ? '«' + corta(b.next) + '»' : 'se quitó']);
    if (a.body !== b.body) que.push(nueva ? ['Nota:', '«' + corta(nueva.replace(/^\s*(?:[-*]|#+) /, '')) + '»'] : ['Nota:', 'se quitó texto']);
    if (b.prio) que.push(['Prioridad:', b.prio.map(p => PRIO[p] || p).join(' → ')]);
    return { t: b.t, quien: b.quien || '', ...(de !== va && { columna: [de, va] }), que };
  }).filter(x => x && (x.columna || x.que.length)).reverse();
}

function cambioTexto(antes, ahora) {
  const a = String(antes || '').replace(/\s+/g, ' ').trim(), b = String(ahora || '').replace(/\s+/g, ' ').trim();
  if (a === b) return 0;
  if (!a && !b) return 0;
  let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++;
  let j = 0; while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
  const n = Math.max(a.length, b.length, 1);
  return Math.min(100, Math.max(1, Math.round(100 * (n - i - j) / n)));
}

function quienTiene(t) {
  const ia = t?.ia || (['Claude', 'Cursor', 'Grok'].includes(t?.toca) ? t.toca : '');
  const bot = t?.ia_bot || (t?.chat && !t.chat.archived && t.chat.ia === ia ? t.chat.title : '') || '';
  if (!ia) return 'Sin IA';
  return bot && bot !== ia ? ia + ' · ' + bot : ia;
}

function firmasPorBot(tareas) {
  const m = new Map();
  for (const t of tareas || []) for (const r of t.firmas || []) {
    const k = r.bot || r.ia; if (!k) continue;
    m.set(k, (m.get(k) || 0) + 1);
  }
  return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([bot, n]) => ({ bot, n }));
}

function semanaCierres(tareas, ahora = Date.now()) {
  const out = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(ahora); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - i);
    const dia = diaDe(+d), ini = +d, fin = ini + 864e5;
    out.push({ dia, n: (tareas || []).filter(t => t.status === 'done' && t.cierre >= ini && t.cierre < fin).length });
  }
  return out;
}

module.exports = { de, cambios, cambioTexto, quienTiene, firmasPorBot, semanaCierres, esIA, diaDe };

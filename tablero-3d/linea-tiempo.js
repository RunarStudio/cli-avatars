// Línea de tiempo de una tarea: creación, firmas, preguntas, cambios de zona y cierre.
// Sale de lo que ya está en la nota. Lo que falte se omite. Sin DOM: la prueba seguimiento.test.js.
import {fechadas} from './resumen.js';

const ms = x => { if (!x && x !== 0) return 0; const n = typeof x === 'number' ? x : +new Date(x); return n > 0 ? n : 0; };
const dia = s => { const t = ms(String(s || '').slice(0, 10) + (String(s || '').length <= 10 ? 'T00:00' : '')); return t; };
const RESP = /^(?:(\S+) preguntó|Pregunta): «([^]*?)» Respuesta, a [^:]+: ([^]*)$/;
const PREG = /^(?:(\S+) preguntó|Pregunta): «([^]*?)»/;

function zonaDeFirma(r) { return r?.ia ? 'IAs' : ''; }

// Eventos, del más viejo al más nuevo. Cada uno: {t, tipo, dice}
export function lineaTiempo(t, {ahora = Date.now()} = {}) {
  if (!t) return [];
  const ev = [], pon = (cuando, tipo, dice) => { const n = ms(cuando); if (!n || !dice) return; ev.push({ t: n, tipo, dice }); };

  if (t.created) pon(dia(t.created) || t.created, 'creada', 'Creada' + (t.creada_por ? ' por ' + t.creada_por : ''));

  for (const r of t.firmas || []) {
    const quien = r.ia + (r.bot ? ' · ' + r.bot : '');
    if (r.desde) pon(r.desde, 'firma', (r.aprox ? 'Ya la tenía ' : 'Firma: ') + quien);
    if (r.renov) pon(r.renov, 'firma', quien + ' renovó la firma');
    if (r.prorr) pon(r.prorr, 'firma', 'Firma prorrogada de ' + quien);
    if (r.fin) {
      const como = { soltada: 'la soltó', liberada: 'liberada', caducada: 'caducó', relevada: 'relevada' }[r.como] || r.como || 'terminó';
      pon(r.fin, 'relevo', quien + ': ' + como);
    }
    if (r.desde) pon(r.desde, 'zona', 'Pasó a «' + zonaDeFirma(r) + '»');
  }

  if (t.pregunta) {
    const de = t.pregunta_de || '', hora = /@(\d{4}-\d\d-\d\dT\d\d:\d\d)/.exec(de);
    pon(hora ? hora[1] : t.duda?.t || t.mtime || ahora, 'pregunta', 'Pregunta: «' + String(t.pregunta).trim() + '»');
  } else if (t.duda?.texto) {
    pon(t.duda.t || t.mtime || ahora, 'pregunta', (t.duda.ia ? t.duda.ia + ' preguntó: «' : 'Pregunta: «') + t.duda.texto + '»');
  }

  for (const x of fechadas(t.body || '', { creada: t.created, ahora })) {
    const r = RESP.exec(x.text), p = !r && PREG.exec(x.text);
    if (r) pon(x.t, 'respuesta', (r[1] ? r[1] + ': ' : '') + '«' + r[2] + '» → ' + r[3]);
    else if (p) pon(x.t, 'pregunta', (p[1] ? p[1] + ' preguntó: «' : 'Pregunta: «') + p[2] + '»');
    else if (/pas[oaó] a «|zona|Me toca|Otros \/ espera|Aparcado|Hecho/i.test(x.text)) pon(x.t, 'zona', x.text);
  }

  if (t.status === 'done' && (t.cierre || t.cerrada)) {
    pon(t.cierre || t.cerrada, 'cierre', t.aprox ? 'Cerrada (fecha aproximada)' : 'Cerrada');
  }
  if (t.archivada) pon(t.archivada, 'archivo', 'Archivada');

  ev.sort((a, b) => a.t - b.t || a.tipo.localeCompare(b.tipo));
  const visto = new Set();
  return ev.filter(x => { const k = x.tipo + '|' + x.t + '|' + x.dice; if (visto.has(k)) return false; visto.add(k); return true; });
}

export function htmlLinea(ev, {esc = s => String(s ?? ''), cuando = t => new Date(t).toLocaleString('es', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} = {}) {
  if (!ev?.length) return '<p class="m">Aún no hay fechas en esta nota para una línea de tiempo.</p>';
  return `<ol class="linea-tiempo">${ev.map(x => `<li data-tipo="${esc(x.tipo)}"><time>${esc(cuando(x.t))}</time><span>${esc(x.dice)}</span></li>`).join('')}</ol>`;
}

// Sellos que pone el servidor: desde cuándo te toca, cuándo se aparcó. Sin fecha inventada en notas viejas.
const HORA = /^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d)?$/;
const enMine = (o, owner) => (o.status || 'active') === 'active' && (o.toca || '') === owner;

function alCambiar(antes, set, owner, stamp) {
  const n = { ...antes, ...set }, out = {};
  const era = enMine(antes, owner), ahora = enMine(n, owner);
  if (!('toca_desde' in set)) {
    if (ahora && !era) out.toca_desde = stamp();
    else if (!ahora && era) out.toca_desde = '';
  }
  const aparca = (n.status || '') === 'parked', eraP = (antes.status || '') === 'parked';
  if (!('aparcada' in set)) {
    if (aparca && !eraP) out.aparcada = stamp();
    else if (!aparca && eraP) out.aparcada = '';
  }
  if ((n.status || '') === 'done' && (antes.prueba || set.prueba)) out.prueba = '';
  return out;
}

function valida(k, v, Bad) {
  if ((k === 'toca_desde' || k === 'aparcada') && v && !HORA.test(v)) throw new Bad(400, 'Hora no válida');
  if (k === 'prueba' && v && v !== '1') throw new Bad(400, 'Valor no válido para prueba');
}

// Fecha real de un estado, sin escribirla en la nota. historial: [{ t, status, toca }] de más vieja a más nueva.
function inicioRacha(historial, vale) {
  const l = historial || [];
  let desde = 0;
  for (let i = l.length - 1; i >= 0; i--) {
    if (!vale(l[i])) break;
    desde = l[i].t;
  }
  return desde;
}
function sello(ms) {
  if (!(ms > 0)) return '';
  const d = new Date(ms), p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
function ultimaSuelta(firmas) {
  let t = 0;
  for (const r of firmas || []) if (r && r.como === 'soltada' && r.fin > t) t = r.fin;
  return t;
}
// Sin sello: versión que entró en este estado, si no la última suelta, si no el mtime como mínimo.
function evidencia({ o, firmas, mtime, owner, historial } = {}) {
  const out = { toca_visto: '', toca_aprox: false, aparcada_vista: '', aparcada_aprox: false };
  const mine = enMine(o || {}, owner), parked = (o?.status || '') === 'parked';
  if (mine && !o.toca_desde) {
    const v = inicioRacha(historial, x => (x.status || 'active') === 'active' && (x.toca || '') === owner);
    const s = ultimaSuelta(firmas);
    const ms = v || s || (mtime > 0 ? mtime : 0);
    if (ms) { out.toca_visto = sello(ms); out.toca_aprox = !v && !s; }
  }
  if (parked && !o.aparcada) {
    const v = inicioRacha(historial, x => (x.status || '') === 'parked');
    const ms = v || (mtime > 0 ? mtime : 0);
    if (ms) { out.aparcada_vista = sello(ms); out.aparcada_aprox = !v; }
  }
  return out;
}

module.exports = { HORA, alCambiar, valida, enMine, evidencia, inicioRacha };

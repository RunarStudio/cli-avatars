// Tareas permanentes: programación, próxima fecha, racha y registro de iteraciones. Sin DOM: la prueba permanentes.test.js.
const MODOS = ['weekdays', 'times_per_week', 'every_n_days'];
const DIAS = { 1: 'L', 2: 'M', 3: 'X', 4: 'J', 5: 'V', 6: 'S', 7: 'D' };
const LETRA = { l: 1, m: 2, x: 3, j: 4, v: 5, s: 6, d: 7 };
const TOPE = 200, NOTA = 200, FECHA = /^\d{4}-\d\d-\d\d$/, HORA = /^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d)?$/;

const pad = n => String(n).padStart(2, '0');
function hoyISO(d = new Date()) { const x = d instanceof Date ? d : new Date(d); return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`; }
function isoDe(s) { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d, 12); }
function masDias(s, n) { const d = isoDe(s); d.setDate(d.getDate() + n); return hoyISO(d); }
function dow(s) { const n = isoDe(s).getDay(); return n === 0 ? 7 : n; }
function lunes(s) { return masDias(s, 1 - dow(s)); }
function domingo(s) { return masDias(lunes(s), 6); }
function diasEntre(a, b) { return Math.round((isoDe(b) - isoDe(a)) / 864e5); }
function selloISO(d = new Date()) { const x = d instanceof Date ? d : new Date(d); return new Date(x - x.getTimezoneOffset() * 6e4).toISOString().slice(0, 19); }

const si = v => v === '1' || v === 1 || v === true || /^(si|sí|true|yes)$/i.test(String(v || ''));
const es = o => si(o?.permanente) && MODOS.includes(o?.repite);

function weekdaysDe(v) {
  const l = String(v || '').split(/[,\s·|]+/).map(x => x.trim()).filter(Boolean).map(x => {
    if (/^[1-7]$/.test(x)) return +x;
    const k = x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()[0];
    return LETRA[k] || 0;
  }).filter(Boolean);
  return [...new Set(l)].sort((a, b) => a - b);
}
const weekdaysTxt = l => weekdaysDe(Array.isArray(l) ? l.join(',') : l).join(',');

function leeIter(s) {
  if (!s) return [];
  if (Array.isArray(s)) return s.map(limpiaIter).filter(Boolean);
  try { const j = JSON.parse(s); if (Array.isArray(j)) return j.map(limpiaIter).filter(Boolean); } catch {}
  return String(s).split('|').map(x => {
    const m = /^(\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d)?)\s+(\S+)(?:\s+(.*))?$/.exec(x.trim());
    return m && limpiaIter({ t: m[1], por: m[2], nota: m[3] || '' });
  }).filter(Boolean);
}
function limpiaIter(x) {
  if (!x || !HORA.test(x.t || '')) return null;
  return { t: x.t.length === 16 ? x.t + ':00' : x.t, por: String(x.por || '').replace(/\s+/g, ' ').trim().slice(0, 40) || 'Me', nota: String(x.nota || '').replace(/\s+/g, ' ').trim().slice(0, NOTA) };
}
const escribeIter = l => JSON.stringify(l.slice(-TOPE));

function deNota(o = {}) {
  const weekdays = weekdaysDe(o.weekdays), nSem = Math.max(0, Math.min(7, parseInt(o.times_per_week, 10) || 0)), nDias = Math.max(0, Math.min(365, parseInt(o.every_n_days, 10) || 0));
  return {
    permanente: es(o) ? '1' : '',
    repite: MODOS.includes(o.repite) ? o.repite : '',
    weekdays: weekdaysTxt(weekdays),
    times_per_week: nSem ? String(nSem) : '',
    every_n_days: nDias ? String(nDias) : '',
    proxima: FECHA.test(o.proxima || '') ? o.proxima : '',
    racha: String(Math.max(0, parseInt(o.racha, 10) || 0)),
    veces: String(Math.max(0, parseInt(o.veces, 10) || 0)),
    iteraciones: leeIter(o.iteraciones),
  };
}

function valida(o, Bad) {
  if (!si(o.permanente) && o.permanente) throw new Bad(400, 'Permanente no válido');
  if (o.repite && !MODOS.includes(o.repite)) throw new Bad(400, 'Modo de repetición no válido');
  if (o.weekdays && !weekdaysDe(o.weekdays).length) throw new Bad(400, 'Días de la semana no válidos');
  if (o.times_per_week && (!/^[1-7]$/.test(String(o.times_per_week)))) throw new Bad(400, 'Veces por semana no válidas');
  if (o.every_n_days && (!/^\d{1,3}$/.test(String(o.every_n_days)) || +o.every_n_days < 1 || +o.every_n_days > 365)) throw new Bad(400, 'Cada N días no válido');
  if (o.proxima && !FECHA.test(o.proxima)) throw new Bad(400, 'Próxima fecha no válida');
  if (o.racha && !/^\d{1,5}$/.test(String(o.racha))) throw new Bad(400, 'Racha no válida');
  if (o.veces && !/^\d{1,6}$/.test(String(o.veces))) throw new Bad(400, 'Total no válido');
  if (o.iteraciones) { const l = leeIter(o.iteraciones); if (!l.length && String(o.iteraciones).trim() && String(o.iteraciones).trim() !== '[]') throw new Bad(400, 'Registro de iteraciones no válido'); }
}

function hechasEnSemana(iters, dia) {
  const a = lunes(dia), b = domingo(dia);
  return iters.filter(x => { const d = x.t.slice(0, 10); return d >= a && d <= b; }).length;
}
function hechaHoy(iters, dia) { return iters.some(x => x.t.slice(0, 10) === dia); }

function siguienteWeekday(dias, desde, incluyeHoy) {
  if (!dias.length) return desde;
  for (let i = incluyeHoy ? 0 : 1; i <= 7; i++) { const d = masDias(desde, i); if (dias.includes(dow(d))) return d; }
  return masDias(desde, 7);
}

function proximaDe(o, hoy = hoyISO(), iters = leeIter(o.iteraciones)) {
  const p = deNota(o); if (!p.permanente) return '';
  if (p.repite === 'weekdays') {
    const dias = weekdaysDe(p.weekdays); if (!dias.length) return hoy;
    if (dias.includes(dow(hoy)) && !hechaHoy(iters, hoy)) return hoy;
    return siguienteWeekday(dias, hoy, false);
  }
  if (p.repite === 'times_per_week') {
    const n = +p.times_per_week || 1, hechas = hechasEnSemana(iters, hoy);
    return hechas >= n ? masDias(domingo(hoy), 1) : domingo(hoy);
  }
  const n = +p.every_n_days || 1, ult = iters.at(-1)?.t.slice(0, 10);
  if (!ult) return p.proxima && FECHA.test(p.proxima) ? p.proxima : hoy;
  return masDias(ult, n);
}

function aTiempo(o, hoy, iters) {
  const p = deNota({ ...o, iteraciones: iters });
  if (p.repite === 'times_per_week') return hechasEnSemana(iters, hoy) < (+p.times_per_week || 1) || hoy <= domingo(hoy);
  const due = p.proxima || proximaDe(o, hoy, iters);
  return !due || hoy <= due;
}

function badge(o) {
  const p = deNota(o); if (!p.permanente) return '';
  if (p.repite === 'weekdays') return weekdaysDe(p.weekdays).map(n => DIAS[n]).join(' · ') || 'Días';
  if (p.repite === 'times_per_week') return `${p.times_per_week || 1}×/sem`;
  return `Cada ${p.every_n_days || 1} día${+p.every_n_days === 1 ? '' : 's'}`;
}

function cuando(o, hoy = hoyISO()) {
  const p = deNota(o); if (!p.permanente) return '';
  const iters = p.iteraciones;
  if (p.repite === 'times_per_week') {
    const n = +p.times_per_week || 1, h = hechasEnSemana(iters, hoy);
    if (h >= n) return `${h}/${n} esta semana`;
    const due = p.proxima || domingo(hoy);
    if (hoy > due) return `Vencida hace ${diasEntre(due, hoy)} d`;
    return `${h}/${n} esta semana`;
  }
  const due = p.proxima || proximaDe(o, hoy, iters);
  if (!due) return '';
  if (hechaHoy(iters, hoy) && due > hoy) return due === masDias(hoy, 1) ? 'Mañana' : due;
  if (due === hoy) return 'Hoy';
  if (due === masDias(hoy, 1)) return 'Mañana';
  if (hoy > due) { const n = diasEntre(due, hoy); return `Vencida hace ${n} d`; }
  return isoDe(due).toLocaleDateString('es', { day: 'numeric', month: 'short' });
}

function vista(o, hoy = hoyISO()) {
  const p = deNota(o); if (!p.permanente) return null;
  const due = p.proxima || proximaDe(o, hoy, p.iteraciones);
  return {
    badge: badge(p), cuando: cuando({ ...p, proxima: due, iteraciones: p.iteraciones }, hoy),
    proxima: due, racha: +p.racha, veces: +p.veces, semana: p.repite === 'times_per_week' ? `${hechasEnSemana(p.iteraciones, hoy)}/${p.times_per_week || 1}` : '',
    vencida: !!(due && hoy > due && !(p.repite === 'times_per_week' && hechasEnSemana(p.iteraciones, hoy) >= (+p.times_per_week || 1))),
    hechaHoy: hechaHoy(p.iteraciones, hoy),
  };
}

function programa(o, hoy = hoyISO()) {
  const p = deNota(o);
  if (!si(o.permanente) && !p.repite) return { permanente: '', repite: '', weekdays: '', times_per_week: '', every_n_days: '', proxima: '', racha: '', veces: '', iteraciones: '' };
  if (!p.repite) throw Object.assign(Error('Falta el modo de repetición'), { code: 400 });
  if (p.repite === 'weekdays' && !weekdaysDe(p.weekdays).length) throw Object.assign(Error('Elige al menos un día de la semana'), { code: 400 });
  if (p.repite === 'times_per_week' && !(+p.times_per_week >= 1)) throw Object.assign(Error('Indica cuántas veces por semana'), { code: 400 });
  if (p.repite === 'every_n_days' && !(+p.every_n_days >= 1)) throw Object.assign(Error('Indica cada cuántos días'), { code: 400 });
  const proxima = proximaDe({ ...p, permanente: '1', proxima: '' }, hoy, p.iteraciones);
  return { permanente: '1', repite: p.repite, weekdays: p.repite === 'weekdays' ? p.weekdays : '', times_per_week: p.repite === 'times_per_week' ? p.times_per_week : '', every_n_days: p.repite === 'every_n_days' ? p.every_n_days : '', proxima, due: proxima, racha: p.racha || '0', veces: p.veces || '0', iteraciones: p.iteraciones.length ? escribeIter(p.iteraciones) : (o.iteraciones || '') };
}

function completar(o, { por, nota, ahora = new Date() } = {}) {
  if (!es(o)) throw Object.assign(Error('Esta tarea no es permanente'), { code: 400 });
  const hoy = hoyISO(ahora), iters = leeIter(o.iteraciones), p = deNota(o);
  if (p.repite !== 'times_per_week' && hechaHoy(iters, hoy)) throw Object.assign(Error('Ya está hecha hoy'), { code: 409 });
  const due = p.proxima || proximaDe(o, hoy, iters);
  const racha = (!due || hoy <= due || (p.repite === 'times_per_week' && hoy <= domingo(hoy))) ? (+p.racha || 0) + 1 : 1;
  const entrada = limpiaIter({ t: selloISO(ahora), por: por || 'Me', nota: nota || '' });
  const lista = [...iters, entrada].slice(-TOPE);
  const next = { ...o, permanente: '1', iteraciones: lista, racha: String(racha), veces: String((+p.veces || 0) + 1) };
  const proxima = proximaDe(next, hoy, lista);
  return {
    set: { permanente: '1', status: o.status === 'done' ? 'active' : (o.status || 'active'), proxima, due: proxima, racha: next.racha, veces: next.veces, iteraciones: escribeIter(lista), ...(o.status === 'done' ? { cerrada: '', archivada: '' } : {}) },
    entrada, racha: +next.racha, veces: +next.veces, proxima,
  };
}

function publico(o, hoy = hoyISO()) {
  const p = deNota(o), v = vista({ ...o, ...p, iteraciones: p.iteraciones }, hoy);
  return { permanente: p.permanente, repite: p.repite, weekdays: p.weekdays, times_per_week: p.times_per_week, every_n_days: p.every_n_days, proxima: v?.proxima || p.proxima, racha: p.racha, veces: p.veces, iteraciones: p.iteraciones, perm: v };
}

const CAMPOS = ['permanente', 'repite', 'weekdays', 'times_per_week', 'every_n_days', 'proxima', 'racha', 'veces', 'iteraciones'];
const CONFIG = ['permanente', 'repite', 'weekdays', 'times_per_week', 'every_n_days'];

module.exports = { MODOS, DIAS, TOPE, CAMPOS, CONFIG, FECHA, hoyISO, masDias, dow, lunes, domingo, weekdaysDe, weekdaysTxt, leeIter, escribeIter, deNota, valida, es, si, badge, cuando, vista, proximaDe, programa, completar, publico, hechasEnSemana, selloISO };

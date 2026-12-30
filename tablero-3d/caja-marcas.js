// Lo que se lee en la caja sin abrirla: fecha, espera en «Me toca», última firma, prueba y filo de prioridad.
// Sin inventar horas: el sello de la nota, o una prueba real (versión, suelta o mtime). caja-marcas.test.js
export const PRIO = { high: '#e24b4b', medium: '#d4a017', low: '#3d9a62' };
const DIA = 864e5, HORA = 36e5;

export const hoyISO = (ahora = Date.now()) => {
  const d = new Date(ahora);
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-');
};

export function estadoDue(t, ahora = Date.now()) {
  if (!t?.due || t.status === 'done' || t.permanente === '1') return '';
  const hoy = hoyISO(ahora);
  return t.due < hoy ? 'vencida' : t.due === hoy ? 'hoy' : 'luego';
}

export function textoDue(t, ahora = Date.now()) {
  const e = estadoDue(t, ahora); if (!e) return '';
  const [, m, d] = t.due.split('-');
  const dia = `${+d}/${+m}`;
  return e === 'vencida' ? 'Venció ' + dia : e === 'hoy' ? 'Hoy ' + dia : dia;
}

export function horasEspera(t, { zona, ahora = Date.now() } = {}) {
  if (!t || zona !== 'mine' || t.status === 'done' || t.status === 'parked') return '';
  const desde = t.toca_desde || t.toca_visto;
  if (!desde) return '';
  const ms = ahora - +new Date(desde);
  if (!(ms >= 0)) return '';
  const h = Math.floor(ms / HORA);
  if (h < 1) return Math.max(1, Math.floor(ms / 6e4)) + ' min';
  if (h < 48) return h + ' h';
  return Math.floor(h / 24) + ' d';
}

export function ultimaFirma(t, ahora = Date.now()) {
  const stamps = [];
  if (t?.ia_desde) stamps.push(+new Date(t.ia_desde));
  for (const m of t?.team || []) if (m?.firma) stamps.push(+new Date(m.firma));
  for (const r of t?.firmas || []) {
    const s = r.prorr || r.renov || r.desde; if (s) stamps.push(+new Date(s));
  }
  const t0 = Math.max(0, ...stamps.filter(n => n > 0));
  if (!t0) return '';
  const ms = Math.max(0, ahora - t0), h = Math.floor(ms / HORA), min = Math.floor(ms / 6e4);
  if (min < 1) return 'ahora';
  if (h < 1) return min + ' min';
  if (h < 48) return h + ' h';
  return Math.floor(ms / DIA) + ' d';
}

export const esperaPrueba = t => !!(t && t.prueba && t.status !== 'done');

export function colorPrio(t) {
  return PRIO[t?.priority] || PRIO.medium;
}

// Pastillas cortas para la cara 3D. Devuelve [{txt, fondo, tinta}]
export function pastillas(t, { zona, ahora = Date.now() } = {}) {
  const l = [];
  const due = textoDue(t, ahora), e = estadoDue(t, ahora);
  if (due) l.push({ txt: due, fondo: e === 'vencida' ? '#b3203a' : e === 'hoy' ? '#c47b12' : '#3a3344', tinta: '#fff' });
  const h = horasEspera(t, { zona, ahora });
  if (h) l.push({ txt: (t.toca_aprox ? '≥' : '') + 'Espera ' + h, title: (t.toca_aprox ? 'Al menos ' : 'Lleva ') + h + ' en «Me toca»', fondo: '#3d4a6b', tinta: '#fff' });
  const f = ultimaFirma(t, ahora);
  if (f && t.status !== 'done' && f !== h) l.push({ txt: 'Firma ' + f, title: f === 'ahora' ? 'Última firma ahora' : 'Última firma hace ' + f, fondo: '#2c2433', tinta: '#f3e9cf' });
  if (esperaPrueba(t)) l.push({ txt: 'Por probar', title: 'Esperando tu prueba', fondo: '#1f6f8a', tinta: '#fff' });
  const n = t?.rastro?.reabre; if (n > 0) l.push({ txt: n === 1 ? 'Reabierta' : 'Reabierta ' + n, title: n === 1 ? 'Se reabrió una vez' : 'Se reabrió ' + n + ' veces', fondo: '#4a3a62', tinta: '#fff' });
  return l;
}

export function dibujaPastillas(g, l, x, y, alto = 52) {
  if (!l.length) return 0;
  g.save(); g.font = `600 ${Math.round(alto * .62)}px Bahnschrift,"DIN Alternate","Segoe UI",sans-serif`;
  let w = 0;
  for (const p of l) {
    const q = g.measureText(p.txt).width + 28;
    g.fillStyle = p.fondo; g.beginPath(); g.roundRect(x + w, y, q, alto, 12); g.fill();
    g.fillStyle = p.tinta; g.fillText(p.txt, x + w + 14, y + alto * .72);
    w += q + 10;
  }
  g.restore();
  return w;
}

export function marcasLista(t, { zona, ahora = Date.now() } = {}) {
  return pastillas(t, { zona, ahora }).map(p => `<span class="marca-caja" title="${p.title || p.txt}" style="background:${p.fondo};color:${p.tinta}">${p.txt}</span>`).join('');
}

export function preguntaVieja(qs, ahora = Date.now(), tope = DIA) {
  return (qs || []).some(q => q?.t && ahora - q.t > tope);
}

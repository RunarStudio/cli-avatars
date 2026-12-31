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

// En «IAs» y sin que ningún bot la haya firmado nunca. Una permanente no espera firma
export const sinFirma = (t, zona) => zona === 'claude' && t.permanente !== '1' && !t.ia_desde && !t.firmas?.length && !(t.team || []).some(m => m.firma);

// Pastillas cortas para la cara 3D. Devuelve [{txt, prisa, fondo, tinta}]
export function pastillas(t, { zona, ahora = Date.now() } = {}) {
  const l = [];
  const due = textoDue(t, ahora), e = estadoDue(t, ahora);
  if (due) l.push({ txt: due, prisa: e === 'luego' ? 3 : 0, fondo: e === 'vencida' ? '#b3203a' : e === 'hoy' ? '#c47b12' : '#3a3344', tinta: '#fff' });
  const h = horasEspera(t, { zona, ahora });
  if (h) l.push({ txt: (t.toca_aprox ? '≥' : '') + 'Espera ' + h, prisa: 2, title: (t.toca_aprox ? 'Al menos ' : 'Lleva ') + h + ' en «Me toca»', fondo: '#3d4a6b', tinta: '#fff' });
  const f = ultimaFirma(t, ahora);
  if (f && t.status !== 'done' && f !== h) l.push({ txt: 'Firma ' + f, prisa: 5, title: f === 'ahora' ? 'Última firma ahora' : 'Última firma hace ' + f, fondo: '#2c2433', tinta: '#f3e9cf' });
  if (esperaPrueba(t)) l.push({ txt: 'Por probar', prisa: 1, title: 'Esperando tu prueba', fondo: '#1f6f8a', tinta: '#fff' });
  const n = t?.rastro?.reabre; if (n > 0) l.push({ txt: n === 1 ? 'Reabierta' : 'Reabierta ' + n, prisa: 4, title: n === 1 ? 'Se reabrió una vez' : 'Se reabrió ' + n + ' veces', fondo: '#4a3a62', tinta: '#fff' });
  if (sinFirma(t, zona)) l.push({ txt: 'Sin firma', prisa: 6, title: 'Ningún bot la ha firmado todavía', fondo: '#2c2433', tinta: '#f3e9cf' });
  return l;
}

// Lo más urgente, primero: es lo que se queda en la caja si no cabe todo. «Parada» la añade index.html
export const PARADA = { txt: 'Parada', prisa: 2, fondo: '#8a6230', tinta: '#fff' };
export const porPrisa = l => [...l].sort((a, b) => a.prisa - b.prisa);

const AIRE = 10;
const LETRA = 'Bahnschrift,"DIN Alternate","Segoe UI",sans-serif', PASOS = 104, ETIQ = 58;
const fuente = alto => `600 ${Math.round(alto * .62)}px ${LETRA}`;
export const anchoMarca = (g, txt, alto) => { g.save(); g.font = fuente(alto); const w = g.measureText(txt).width + 28; g.restore(); return w; };

// Las marcas en filas, pegadas abajo, enteras: si no caben todas, las últimas pasan a «+N». [] si no cabe ni la primera
function enFilas(l, { x, y0, y1, ancho, alto, mide }) {
  const tope = Math.floor((y1 - y0 + AIRE) / (alto + AIRE));
  const pon = m => {
    const out = []; let cx = 0, f = 0;
    for (const p of m) {
      const w = mide(p.txt, alto); if (cx && cx + w > ancho) { cx = 0; f++; }
      if (f >= tope || w > ancho) return null;
      out.push({ ...p, x: x + cx, f, w, alto }); cx += w + AIRE;
    }
    return out.map(({ f: k, ...p }) => ({ ...p, y: y1 - alto - (f - k) * (alto + AIRE) }));
  };
  // Las calladas se van antes que nada y sin contarse
  while (l.at(-1)?.calla && !pon(l)) l = l.slice(0, -1);
  for (let n = l.length; n; n--) {
    const r = pon(n < l.length ? [...l.slice(0, n), { txt: '+' + (l.length - n), fondo: '#2c2433', tinta: '#f3e9cf' }] : l); if (r) return r;
  }
  return pon(l.slice(0, 1)) || [];
}

// Un sitio para cada cosa entre el título (techo) y la banda (suelo): abajo los pasos y distintivos, encima las marcas y arriba
// las etiquetas. Sin hueco encima, las marcas van junto a los pasos. ancho: el de abajo; arriba: el que deja la cabeza del avatar.
// etiquetas null: no tienen fila; caben, si acaso, tras los distintivos
export function sitios(l, { x, techo, suelo, ancho, arriba = ancho, altos, mide, pasos = 0, distintivos = false, etiquetas = false }) {
  const abajo = pasos || distintivos, yp = suelo - PASOS, w = abajo ? arriba : ancho, y1 = abajo ? yp - AIRE : suelo, tras = pasos ? pasos + 16 : 0;
  const fila = y => ({ x, y, w: arriba, alto: ETIQ });
  if (!l.length) return { marcas: [], yp, dx: tras, etiquetas: etiquetas && y1 - ETIQ >= techo ? fila(y1 - ETIQ) : null };
  for (const alto of altos) for (const y0 of etiquetas ? [techo + ETIQ + AIRE, techo] : [techo]) {
    const m = enFilas(l, { x, y0, y1, ancho: w, alto, mide }); if (!m.length) continue;
    const u = m.at(-1), dx = u.x + u.w + AIRE - x;
    return { marcas: m, yp, dx: tras, etiquetas: !etiquetas ? null : y0 > techo ? fila(m[0].y - AIRE - ETIQ) : w - dx > 230 ? { x: x + dx, y: u.y, w: w - dx, alto } : null };
  }
  for (const alto of abajo ? altos : []) {
    const m = enFilas(l, { x: x + tras, y0: yp, y1: suelo, ancho: ancho - tras, alto, mide });
    if (m.length) return { marcas: m, yp, dx: Math.max(...m.map(p => p.x + p.w)) + 16 - x, etiquetas: null };
  }
  return { marcas: [], yp, dx: tras, etiquetas: null };
}

export function dibujaMarcas(g, l) {
  g.save();
  for (const p of l) {
    g.font = fuente(p.alto); g.fillStyle = p.fondo; g.beginPath(); g.roundRect(p.x, p.y, p.w, p.alto, 12); g.fill();
    g.fillStyle = p.tinta; g.fillText(p.txt, p.x + 14, p.y + p.alto * .72);
  }
  g.restore();
}

export function marcasLista(t, { zona, ahora = Date.now(), mas = [] } = {}) {
  return [...pastillas(t, { zona, ahora }), ...mas].map(p => `<span class="marca-caja" title="${p.title || p.txt}" style="background:${p.fondo};color:${p.tinta}">${p.txt}</span>`).join('');
}

export function preguntaVieja(qs, ahora = Date.now(), tope = DIA) {
  return (qs || []).some(q => q?.t && ahora - q.t > tope);
}

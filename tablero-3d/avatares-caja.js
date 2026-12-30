// Quién se dibuja encima de una caja: un avatar por bot que trabaja o pregunta, no uno por IA.
// Tope de dibujo: más allá, la caja enseña +N. Sin DOM: avatares-caja.test.js
export const TOPE = 8;
const ESC = .86;

// Un sitio por avatar: [x, z, escala]. La caja mide 3 × 1,9: con dos o más, las figuras van fuera del borde
// para que el título y la franja de abajo se lean. Una sola sigue en la esquina de siempre.
const BORDE = [[-1.58, -1.22], [-.5, -1.28], [.5, -1.28], [1.58, -1.22], [1.72, .15], [1.58, 1.38], [-1.58, 1.38], [-1.72, .15]];
// Con 4 a 8, más juntos al borde y un poco más grandes: se nota el grupo y el título sigue libre
const JUNTO = [[-1.48, -1.08], [-.42, -1.12], [.42, -1.12], [1.48, -1.08], [1.52, .12], [1.48, 1.12], [-1.48, 1.12], [-1.52, .12]];
export function lugares(n) {
  n = Math.max(0, n | 0);
  if (!n) return [];
  if (n === 1) return [[1.1, .74, ESC]];
  const k = n <= 2 ? .7 : n <= 4 ? .66 : n <= 6 ? .6 : .54;
  if (n === 2) return [[-1.62, .12, k], [1.62, .12, k]];
  const anillo = n >= 4 ? JUNTO : BORDE, paso = anillo.length / n;
  return Array.from({ length: n }, (_, i) => {
    const [x, z] = anillo[Math.round(i * paso) % anillo.length];
    return [x, z, k];
  });
}

// Con varios en la misma caja, el nombre solo al pasar por encima: si no, las etiquetas se pisan.
export function nombreVisible({ enCaja = 1, hover = false, zoomCerca = false } = {}) {
  if (enCaja > 1) return !!hover;
  return !!(hover || zoomCerca);
}

export function recorte(bots, tope = TOPE) {
  const l = bots || [];
  return { visibles: l.slice(0, tope), extra: Math.max(0, l.length - tope) };
}

// curran(t): firmas y chats que trabajan. open(t): chats abiertos. quien(c): identidad del avatar.
export function quienesEnCaja(t, { curran, open, quien, dirige, caida } = {}) {
  if (!t || t.status === 'done') return [];
  const m = new Map(), pon = (c, extra) => {
    if (!c || caida?.(c.ia)) return;
    const q = quien(c); if (!q?.id) return;
    const ya = m.get(q.id);
    if (ya) { if (extra.estado === 'pregunta') ya.estado = 'pregunta'; return; }
    m.set(q.id, { ...q, estado: extra.estado, puente: !!extra.puente, brilla: !!extra.brilla });
  };
  for (const c of curran?.(t) || []) pon(c, { estado: c.asks ? 'pregunta' : 'trabaja', puente: dirige?.(c), brilla: true });
  for (const c of (open?.(t) || []).filter(c => c.asks)) pon(c, { estado: 'pregunta', puente: false, brilla: false });
  return [...m.values()];
}

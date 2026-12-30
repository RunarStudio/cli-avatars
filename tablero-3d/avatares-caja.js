// Quién se dibuja encima de una caja: un avatar por bot que trabaja o pregunta, no uno por IA.
// Tope de dibujo: más allá, la caja enseña +N. Sin DOM: avatares-caja.test.js
export const TOPE = 8;
const ESC = .86;

// Un sitio por avatar: [x, z, escala]. Con muchos, más pequeños y por el borde, para que el título se lea.
export function lugares(n) {
  n = Math.max(0, n | 0);
  if (!n) return [];
  if (n === 1) return [[1.1, .74, ESC]];
  if (n === 2) return [[.34, .41, .62], [1.1, .41, .62]];
  if (n === 3) return [[-.3, .41, .58], [.4, .41, .58], [1.1, .41, .58]];
  const k = n <= 5 ? .46 : n <= 6 ? .42 : .38, cols = Math.ceil(n / 2), filas = [Math.min(cols, n), Math.max(0, n - cols)];
  const pon = (m, z) => Array.from({ length: m }, (_, i) => {
    const x = m === 1 ? .35 : -1.12 + i * (2.24 / (m - 1));
    return [x, z, k];
  });
  return [...pon(filas[0], -.52), ...pon(filas[1], .7)];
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

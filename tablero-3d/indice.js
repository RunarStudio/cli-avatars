// Índice de una tarea, listo para pegar en un chat de Claude, Cursor o Grok. Sin DOM: la prueba indice.test.js.

const llano = s => String(s || '').replace(/^---[\s\S]*?---\s*/, '').replace(/^#.*$/m, '').replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[#*_`>~]/g, '').replace(/^\s*[-*+]\s+/gm, '').replace(/\s+/g, ' ').trim();
const recorta = (s, n = 220) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const ruta = t => String(t?.path || t?.file || '').replace(/\\/g, '/');

function horario(t) {
  const p = t?.perm;
  if (t?.permanente !== '1' && t?.permanente !== 1 && !p) return '';
  if (p?.badge || p?.cuando) return [p.badge, p.cuando].filter(Boolean).join(' · ');
  if (t.repite === 'weekdays' && t.weekdays) return 'días ' + t.weekdays;
  if (t.repite === 'times_per_week') return (t.times_per_week || '') + ' veces por semana';
  if (t.repite === 'every_n_days') return 'cada ' + (t.every_n_days || '') + ' días';
  return 'permanente';
}

export function indiceTarea(t, { zona, dueño, pregunta, raiz } = {}) {
  if (!t) return '';
  const lineas = [`Tarea: «${t.title || ''}»`];
  const estado = [t.status && `Estado: ${t.status}`, zona && `Columna: ${zona}`, t.priority && `Prioridad: ${t.priority}`].filter(Boolean).join(' · ');
  if (estado) lineas.push(estado);
  const perm = horario(t);
  if (perm) lineas.push('Permanente: ' + perm);
  const turno = t.toca || dueño || '';
  if (turno) lineas.push('Turno: ' + turno);
  if (t.ia) lineas.push('IA: ' + t.ia + (t.ia_bot ? ' · ' + t.ia_bot : ''));
  const next = String(t.next || '').trim();
  if (next) lineas.push('Siguiente paso: ' + next);
  const q = String(pregunta || t.pregunta || '').trim();
  if (q) lineas.push('Pregunta abierta: ' + q);
  else {
    const resumen = recorta(llano(t.body) || next);
    if (resumen) lineas.push('Resumen: ' + resumen);
  }
  const nota = ruta(t);
  if (nota) lineas.push('Nota: ' + nota);
  if (raiz) lineas.push('Tablero: ' + String(raiz).replace(/\\/g, '/') + '/AGENTS.md');
  return lineas.join('\n');
}

// Tres líneas para mandar a una persona: qué es, qué falta y quién la tiene
export function fichaCorta(t, { dueño = '', ia = '' } = {}) {
  if (!t) return '';
  const una = s => String(s || '').replace(/\s+/g, ' ').trim();
  const conIA = ia && ia + (t.ia_bot ? ' · ' + t.ia_bot : ''), toca = una(t.toca) || dueño;
  const persona = toca === dueño && dueño === 'Me' ? 'yo' : toca;
  const quien = !conIA ? persona : !toca || toca === ia ? conIA : `${persona}, con ${conIA}`;
  return [una(t.title), 'Siguiente paso: ' + (una(t.next) || 'sin anotar'), t.status === 'done' ? 'Está hecha' : 'La tiene: ' + (quien || 'nadie')].join('\n');
}

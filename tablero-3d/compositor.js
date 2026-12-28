// Compositor de abajo: guardar el siguiente paso y el bot de una tarea. Sin DOM: la prueba compositor.test.js.
const IAS = ['Claude', 'Cursor', 'Grok'];
const CHAT = /^(local|grok|cursor)_[0-9a-f-]{8,36}$/;

export const limpiaPaso = s => String(s ?? '').replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 600);

// Claude, Cursor, Grok y cada bot de Grok que no reparte. El id vacío es «sin asignar».
export function opcionesBot(bots = []) {
  const l = [{ id: '', ia: '', l: 'Sin asignar', title: '' }, ...IAS.map(ia => ({ id: ia, ia, l: ia, title: ia }))];
  for (const b of bots) if (b?.ia === 'Grok' && !b.orq && b.id) l.push({ id: b.id, ia: 'Grok', l: 'Grok · ' + (b.title || b.id), title: b.title || '' });
  return l;
}

export function botElegido(ops, id) {
  return ops.find(o => o.id === id) || ops[0];
}

// Qué opción representa a la tarea ahora: el bot de Grok si lo hay, si no la IA.
export function elegidoDe(t, ops) {
  if (t?.ia === 'Grok' && t.ia_bot) {
    const b = ops.find(o => o.ia === 'Grok' && o.title && o.title.toLowerCase() === String(t.ia_bot).toLowerCase());
    if (b) return b.id;
  }
  if (t?.ia && IAS.includes(t.ia)) return t.ia;
  return '';
}

export function puedeGuardar({ texto, bot, enviando } = {}) {
  if (enviando) return false;
  return !!(limpiaPaso(texto) || bot?.ia);
}

export function rotuloPaso({ texto, bot, enviando } = {}) {
  if (enviando) return 'Guardando…';
  if (bot?.ia && !limpiaPaso(texto)) return 'Asignar';
  return 'Guardar paso';
}

// next solo si hay texto: un bot sin paso no borra el que ya estaba. El bot, si se eligió.
export function payloadPaso({ texto, bot } = {}) {
  const next = limpiaPaso(texto), set = {};
  if (next) set.next = next;
  if (!bot?.ia) return set;
  set.ia = bot.ia;
  set.toca = bot.ia;
  set.ia_bot = bot.ia === 'Grok' && bot.title && bot.title !== 'Grok' ? String(bot.title).slice(0, 40) : '';
  if (bot.id && CHAT.test(bot.id)) set.chat = bot.id;
  return set;
}

export function frasePaso(set, bot) {
  const trozos = [];
  if (set?.next) trozos.push('Siguiente paso guardado');
  if (set?.ia) trozos.push('asignado a ' + (bot?.l || set.ia));
  return (trozos.join(' · ') || 'Nada que guardar') + '.';
}

export function htmlPaso({ esc, texto = '', bots = [], elegido = '', ocupado = false } = {}) {
  const ops = opcionesBot(bots), bot = botElegido(ops, elegido), on = puedeGuardar({ texto, bot, enviando: ocupado });
  const e = typeof esc === 'function' ? esc : s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  return `<form id="ppaso" class="paso-asigna" autocomplete="off">
<label class="paso-txt">Siguiente paso<textarea id="ppaso-txt" rows="2" maxlength="600" aria-label="Siguiente paso" placeholder="Qué hay que hacer ahora">${e(texto)}</textarea></label>
<label class="paso-bot">Bot<select id="ppaso-bot" aria-label="Bot asignado">${ops.map(o => `<option value="${e(o.id)}"${o.id === elegido ? ' selected' : ''}>${e(o.l)}</option>`).join('')}</select></label>
<button type="submit" id="ppaso-guarda" class="main"${on ? '' : ' disabled'}>${e(rotuloPaso({ texto, bot, enviando: ocupado }))}</button>
</form>`;
}

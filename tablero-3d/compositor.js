// Compositor de abajo: guardar el siguiente paso y el bot de una tarea, y armar el envío a esa IA. Sin DOM: la prueba compositor.test.js.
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

export function puedeEnviar({ bot, enviando } = {}) {
  if (enviando) return false;
  return !!bot?.ia;
}

export function nombreBot(bot) {
  if (!bot?.ia) return '';
  if (bot.ia === 'Grok' && bot.title && bot.title !== 'Grok' && bot.id && bot.id !== 'Grok') return bot.title;
  return bot.ia;
}

export function rotuloPaso({ texto, bot, enviando } = {}) {
  if (enviando) return bot?.ia ? 'Enviando…' : 'Guardando…';
  if (bot?.ia) return 'Enviar a ' + nombreBot(bot);
  return 'Guardar paso';
}

export function rotuloSolo({ enviando } = {}) {
  return enviando ? 'Guardando…' : 'Solo guardar';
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

// El texto que recibe la IA: título, nota, el paso recién escrito (o el que ya había) y un poco de contexto.
export function promptPaso(t, { texto, raiz } = {}) {
  const next = limpiaPaso(texto) || String(t?.next || '').trim();
  const nota = String(t?.path || '').replace(/\\/g, '/');
  return [
    `Tarea «${t?.title || ''}».`,
    nota && `Nota: ${nota}`,
    next && `Siguiente paso: ${next}`,
    t?.pregunta && `Pregunta abierta: ${t.pregunta}`,
    t?.ia && `IA asignada: ${t.ia}${t.ia_bot ? ' · ' + t.ia_bot : ''}`,
    raiz && `Lee ${String(raiz).replace(/\\/g, '/')}/AGENTS.md y la nota, y sigue desde aquí.`,
    !raiz && 'Lee la nota y sigue desde aquí.',
  ].filter(Boolean).join('\n');
}

// A quién se entrega: chat de Claude abierto, Claude/Cursor nuevos, coordinador o el bot de Grok elegido.
export function destinoPaso(bot, t, { chats = [], orq = null, bots = [] } = {}) {
  if (!bot?.ia) return null;
  if (bot.ia === 'Claude') {
    const c = (chats || []).find(x => x && x.ia === 'Claude' && !x.archived && !x.nochat && !x.missing);
    return c || { id: 'Claude', ia: 'Claude', title: 'Claude', nochat: true };
  }
  if (bot.ia === 'Cursor') return { id: 'Cursor', ia: 'Cursor', title: 'Cursor', nochat: true };
  if (bot.ia === 'Grok') {
    if (bot.id && bot.id !== 'Grok') {
      const b = (bots || []).find(x => x.id === bot.id) || (chats || []).find(x => x.id === bot.id);
      return b || { id: bot.id, ia: 'Grok', title: bot.title || bot.id };
    }
    return orq || null;
  }
  return null;
}

export function htmlPaso({ esc, texto = '', bots = [], elegido = '', ocupado = false } = {}) {
  const ops = opcionesBot(bots), bot = botElegido(ops, elegido);
  const guarda = puedeGuardar({ texto, bot, enviando: ocupado }), envia = puedeEnviar({ bot, enviando: ocupado });
  const e = typeof esc === 'function' ? esc : s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const primario = bot.ia ? envia : guarda;
  return `<form id="ppaso" class="paso-asigna" autocomplete="off">
<label class="paso-txt">Siguiente paso<textarea id="ppaso-txt" rows="2" maxlength="600" aria-label="Nuevo siguiente paso" placeholder="Escribe el nuevo paso">${e(texto)}</textarea></label>
<label class="paso-bot">Bot<select id="ppaso-bot" aria-label="Bot asignado">${ops.map(o => `<option value="${e(o.id)}"${o.id === elegido ? ' selected' : ''}>${e(o.l)}</option>`).join('')}</select></label>
<div class="paso-acc"><button type="submit" id="ppaso-guarda" class="main"${primario ? '' : ' disabled'}>${e(rotuloPaso({ texto, bot, enviando: ocupado }))}</button><button type="button" id="ppaso-solo"${bot.ia ? '' : ' hidden'}${guarda ? '' : ' disabled'}>${e(rotuloSolo({ enviando: ocupado }))}</button></div>
</form>`;
}

// A dónde va un envío: chat de Claude, enlace de Grok, chat nuevo o el enlace del chat. Sin DOM: la prueba envio.test.js.

// Claude con chat abierto escribe por /api/enviar. Claude (chat nuevo) lleva nochat y no pasa por ahí.
export function viaDestino(c, text = '') {
  if (!c) return '';
  if (c.ia === 'Claude' && !c.nochat) return 'viaEnviar';
  if (c.ia === 'Grok' && [...String(text ?? '')].length <= 1000) return 'grokUrl';
  if (c.ia === 'Cursor' || c.nochat) return 'newUrl';
  return 'link';
}

export function grokUrl(c, text) {
  const id = String(c?.id || '').replace(/^grok_/, '');
  return 'grokbot://app/v1/prompt?' + new URLSearchParams({ id, text: String(text ?? '') }).toString().replace(/\+/g, '%20');
}

export function newUrl(ia, text, folder = '') {
  const enc = o => new URLSearchParams(o).toString().replace(/\+/g, '%20');
  return ia === 'Cursor'
    ? 'cursor://anysphere.cursor-deeplink/prompt?' + enc({ text: String(text ?? '') })
    : 'claude://code/new?' + enc({ q: String(text ?? ''), folder: folder || '' });
}

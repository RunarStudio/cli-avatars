// Las respuestas sugeridas de una pregunta: la recomendada y las alternativas. Sin DOM: la prueba sugeridas.test.js.
const escHtml = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function htmlSugeridas(ops, { esc = escHtml, alPulsar = '' } = {}) {
  if (!ops?.length) return '';
  const accion = alPulsar || 'Pulsa para enviarla';
  return `<div class="pills" role="group" aria-label="Respuestas sugeridas">${ops.map((o, i) => {
    const rec = !!o.rec;
    return `<button type="button" data-op="${i}" class="sug${rec ? ' rec' : ''}" aria-pressed="false" title="${esc([rec && 'Recomendada', o.d, accion].filter(Boolean).join('. '))}">
<span class="sug-top">${rec ? '<span class="badge">★ Recomendada</span>' : '<span class="alt">Alternativa</span>'}<span class="n">${i + 1}</span></span>
<span class="sug-t">${esc(o.t)}</span>
${o.d ? `<span class="sug-d">${esc(o.d)}</span>` : ''}
<span class="sug-act">${esc(rec ? accion : 'O pulsa esta alternativa')}</span>
</button>`;
  }).join('')}</div>`;
}

// La opción con el comentario del dueño detrás, en una sola frase
export function conComentario(op, comentario) {
  const o = String(op || '').trim(), c = String(comentario || '').replace(/\s+/g, ' ').trim();
  return !c ? op : o + (/[.!?…]$/.test(o) ? ' ' : '. ') + c;
}

// Jerarquía que la prueba y la hoja de estilos tienen que respetar: una recomendada delante, el resto alternativas, texto entero.
export function jerarquia(ops) {
  const l = ops || [];
  return { n: l.length, recomendada: l.findIndex(o => o.rec), alternativas: l.filter(o => !o.rec).length, textos: l.map(o => o.t) };
}

// Nota corta al pasar a «Hecho»: no bloquea el cierre. El dueño puede añadirla después, o la IA con --nota.
export function textoCierre(nota) {
  return String(nota || '').replace(/\s+/g, ' ').trim().slice(0, 200);
}

export function crearCierreNota({ say, post, load }) {
  function pide(file, titulo) {
    if (!file) return;
    say('Hecha. ¿Una nota de cierre?', [
      ['Añadir nota', () => {
        const n = typeof prompt === 'function' ? prompt('Nota corta de cierre (opcional)', '') : '';
        const t = textoCierre(n); if (!t) return;
        post('/api/text', { file, add: 'Cierre: ' + t }).then(() => load?.()).catch(e => say('No se guardó la nota: ' + e.message + '.'));
      }],
    ], 12000);
  }
  return { pide, textoCierre };
}

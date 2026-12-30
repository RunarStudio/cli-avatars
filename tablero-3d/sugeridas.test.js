// node --test : las tres respuestas sugeridas, con la recomendada delante y el texto entero.
const test = require('node:test'), ok = require('node:assert/strict');
let S;
test.before(async () => { S = await import('./sugeridas.js'); });

const OPS = [
  { t: 'Seguir con el compositor y dejar el botón Guardar paso siempre a la vista, aunque la pregunta sea muy larga', rec: true, d: 'Es lo que está fallando ahora' },
  { t: 'Esperar a que el panel se rediseñe entero antes de tocar el compositor', rec: false },
  { t: 'Guardar solo el paso y asignar el bot en otra pantalla', rec: false },
];

test('tres respuestas: la recomendada lleva la insignia y las otras dos son alternativas', () => {
  const html = S.htmlSugeridas(OPS, { alPulsar: 'Se envía al pulsarla' });
  const j = S.jerarquia(OPS);
  ok.equal(j.n, 3);
  ok.equal(j.recomendada, 0);
  ok.equal(j.alternativas, 2);
  ok.equal((html.match(/class="sug rec"/g) || []).length, 1);
  ok.equal((html.match(/class="sug"/g) || []).length, 2);
  ok.match(html, /★ Recomendada/);
  ok.equal((html.match(/Alternativa/g) || []).length, 2);
  ok.match(html, /Se envía al pulsarla/);
  ok.match(html, /O pulsa esta alternativa/);
});

test('el texto largo se enseña entero, sin puntos suspensivos', () => {
  const html = S.htmlSugeridas(OPS);
  for (const o of OPS) ok.match(html, new RegExp(o.t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  ok.doesNotMatch(html, /…/);
  ok.match(html, /Es lo que está fallando ahora/);
  ok.match(html, /white-space|sug-t/);
});

test('sin opciones no hay pastillas', () => {
  ok.equal(S.htmlSugeridas([]), '');
  ok.equal(S.htmlSugeridas(null), '');
});

test('el comentario va detrás de la opción, en una frase; sin él la opción sale tal cual', () => {
  ok.equal(S.conComentario('Siempre', ' pero solo\n de noche '), 'Siempre. pero solo de noche');
  ok.equal(S.conComentario('¿Y si no?', 'Pruébalo'), '¿Y si no? Pruébalo');
  for (const c of [undefined, '', '  ']) ok.equal(S.conComentario('Siempre', c), 'Siempre');
});

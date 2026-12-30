// node --test : los PR y commits que la nota lleva escritos con su dirección.
const test = require('node:test'), ok = require('node:assert/strict');
let E;
test.before(async () => { E = await import('./enlaces-nota.js'); });
const l = s => E.enlacesNota(s).map(x => x.l);

test('PR y commit de GitHub, GitLab y Bitbucket, con su repositorio', () => {
  ok.deepEqual(l('Ver https://github.com/acme/cielo/pull/12 y https://github.com/acme/cielo/commit/A1B2C3D4E5.'), ['PR 12 · cielo', 'commit a1b2c3d · cielo']);
  ok.deepEqual(l('https://gitlab.com/g/sub/mapa/-/merge_requests/3 https://gitlab.com/g/sub/mapa/-/commit/abcdef1234'), ['PR 3 · mapa', 'commit abcdef1 · mapa']);
  ok.deepEqual(l('https://bitbucket.org/acme/luna/pull-requests/7 https://bitbucket.org/acme/luna/commits/1234567'), ['PR 7 · luna', 'commit 1234567 · luna']);
});
test('en markdown, entre paréntesis o al final de una frase', () => {
  ok.equal(E.enlacesNota('[PR](https://github.com/a/b/pull/5).')[0].url, 'https://github.com/a/b/pull/5');
  ok.equal(E.enlacesNota('**https://github.com/a/b/pull/5**, y ya')[0].url, 'https://github.com/a/b/pull/5');
});
test('la misma dos veces, o en otra pestaña, sale una vez', () => ok.deepEqual(l('https://github.com/a/b/pull/5 https://github.com/a/b/pull/5/files#x'), ['PR 5 · b']));
test('ni http, ni otras páginas, ni una con contraseña dentro', () => ok.deepEqual(l('http://github.com/a/b/pull/5 https://github.com/a/b/issues/5 https://yo:clave@github.com/a/b/pull/5 https://github.com/a/b/pull/x #12 https://github.com/a/b/commit/corto https://'), []));
test('lo que se escribe en la página va escapado', () => {
  const h = E.htmlEnlaces({ next: '', body: 'https://github.com/a/b%3Cimg%3E/pull/5?x=1&y=2' }, { esc: s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;'), icono: () => '' });
  ok.match(h, /PR 5 · b&lt;img>/); ok.match(h, /x=1&amp;y=2/); ok.match(h, /rel="noopener noreferrer"/);
});
test('sin enlaces no sale el apartado', () => ok.equal(E.htmlEnlaces({ body: 'nada' }, {}), ''));

// node --test : la misma clave no vuelve a escribir, tampoco tras releer el disco.
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path');
const { crear } = require('./idem.js');

test('guarda la respuesta y la relee otro proceso', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'idem-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const a = crear({ dir });
  ok.equal(a.clave({ idem: 'abcd1234' }), 'abcd1234');
  ok.equal(a.clave({ idem: 'no' }), '');
  a.pon('abcd1234', { prev: { next: 'uno' } });
  const b = crear({ dir });
  ok.deepEqual(b.lee('abcd1234'), { prev: { next: 'uno' } });
  ok.equal(b.lee('otra-clave'), undefined);
});

// node --test : sello al pasar a «Me toca» y al aparcar; notas viejas sin sello.
const test = require('node:test'), ok = require('node:assert/strict');
const { alCambiar, valida, evidencia } = require('./toca-marcas.js');
const stamp = () => '2026-12-30T12:00';
const Bad = class extends Error { constructor(c, m) { super(m); this.code = c; } };

test('al pasar a Me toca se sella; al salir se quita', () => {
  ok.deepEqual(alCambiar({ status: 'active', toca: 'Claude' }, { toca: 'Me' }, 'Me', stamp), { toca_desde: '2026-12-30T12:00' });
  ok.deepEqual(alCambiar({ status: 'active', toca: 'Me', toca_desde: '2026-12-29T10:00' }, { toca: 'Claude' }, 'Me', stamp), { toca_desde: '' });
  ok.deepEqual(alCambiar({ status: 'active', toca: 'Me', toca_desde: '2026-12-29T10:00' }, { priority: 'high' }, 'Me', stamp), {});
});

test('al aparcar se sella; al reactivar se quita; una nota vieja no recibe fecha sola', () => {
  ok.deepEqual(alCambiar({ status: 'active', toca: 'Me' }, { status: 'parked' }, 'Me', stamp), { toca_desde: '', aparcada: '2026-12-30T12:00' });
  ok.deepEqual(alCambiar({ status: 'parked', aparcada: '2026-12-01T10:00' }, { status: 'active', toca: 'Me' }, 'Me', stamp), { toca_desde: '2026-12-30T12:00', aparcada: '' });
  ok.deepEqual(alCambiar({ status: 'done', toca: 'Me' }, { status: 'active', toca_desde: '' }, 'Me', stamp), {});
  ok.deepEqual(alCambiar({ status: 'parked', aparcada: '2026-12-01T10:00' }, { status: 'active', toca: 'Me' }, 'Me', stamp), { toca_desde: '2026-12-30T12:00', aparcada: '' });
  ok.deepEqual(alCambiar({ status: 'parked' }, { priority: 'low' }, 'Me', stamp), {});
});

test('sin sello: versión, luego la suelta, luego el mtime; nada inventado', () => {
  const hist = [
    { t: Date.parse('2026-12-28T10:00'), status: 'active', toca: 'Claude' },
    { t: Date.parse('2026-12-29T08:00'), status: 'active', toca: 'Me' },
  ];
  const a = evidencia({ o: { status: 'active', toca: 'Me' }, owner: 'Me', historial: hist, mtime: Date.parse('2026-12-30T10:00') });
  ok.equal(a.toca_visto, '2026-12-29T08:00'); ok.equal(a.toca_aprox, false);
  const b = evidencia({ o: { status: 'active', toca: 'Me' }, owner: 'Me', firmas: [{ como: 'soltada', fin: Date.parse('2026-12-29T11:00') }], mtime: Date.parse('2026-12-30T10:00') });
  ok.equal(b.toca_visto, '2026-12-29T11:00'); ok.equal(b.toca_aprox, false);
  const c = evidencia({ o: { status: 'active', toca: 'Me' }, owner: 'Me', mtime: Date.parse('2026-12-30T10:00') });
  ok.equal(c.toca_visto, '2026-12-30T10:00'); ok.equal(c.toca_aprox, true);
  ok.equal(evidencia({ o: { status: 'active', toca: 'Me' }, owner: 'Me' }).toca_visto, '');
  ok.equal(evidencia({ o: { status: 'active', toca: 'Me', toca_desde: '2026-12-20T10:00' }, owner: 'Me', mtime: Date.now() }).toca_visto, '');
  const p = evidencia({ o: { status: 'parked' }, owner: 'Me', historial: [{ t: Date.parse('2026-12-18T09:00'), status: 'parked', toca: 'Me' }] });
  ok.equal(p.aparcada_vista, '2026-12-18T09:00');
});

test('prueba solo admite vacío o 1', () => {
  valida('prueba', '1', Bad); valida('prueba', '', Bad);
  ok.throws(() => valida('prueba', 'si', Bad));
  ok.throws(() => valida('toca_desde', 'ayer', Bad));
});

// node --test : sello al pasar a «Me toca» y al aparcar; notas viejas sin sello.
const test = require('node:test'), ok = require('node:assert/strict');
const { alCambiar, valida } = require('./toca-marcas.js');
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

test('prueba solo admite vacío o 1', () => {
  valida('prueba', '1', Bad); valida('prueba', '', Bad);
  ok.throws(() => valida('prueba', 'si', Bad));
  ok.throws(() => valida('toca_desde', 'ayer', Bad));
});

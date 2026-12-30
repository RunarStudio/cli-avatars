// Sellos que pone el servidor: desde cuándo te toca, cuándo se aparcó. Sin fecha inventada en notas viejas.
const HORA = /^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d)?$/;
const enMine = (o, owner) => (o.status || 'active') === 'active' && (o.toca || '') === owner;

function alCambiar(antes, set, owner, stamp) {
  const n = { ...antes, ...set }, out = {};
  const era = enMine(antes, owner), ahora = enMine(n, owner);
  if (!('toca_desde' in set)) {
    if (ahora && !era) out.toca_desde = stamp();
    else if (!ahora && era) out.toca_desde = '';
  }
  const aparca = (n.status || '') === 'parked', eraP = (antes.status || '') === 'parked';
  if (!('aparcada' in set)) {
    if (aparca && !eraP) out.aparcada = stamp();
    else if (!aparca && eraP) out.aparcada = '';
  }
  if ((n.status || '') === 'done' && (antes.prueba || set.prueba)) out.prueba = '';
  return out;
}

function valida(k, v, Bad) {
  if ((k === 'toca_desde' || k === 'aparcada') && v && !HORA.test(v)) throw new Bad(400, 'Hora no válida');
  if (k === 'prueba' && v && v !== '1') throw new Bad(400, 'Valor no válido para prueba');
}

module.exports = { HORA, alCambiar, valida, enMine };

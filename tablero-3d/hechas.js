// Cuándo se cerró una tarea («cerrada») y si está archivada. Lo escribe el servidor, venga de donde venga, y se va si deja de estar hecha.
const fs = require('fs');
const FECHA = /^(~?)(\d{4}-\d\d-\d\d)(T\d\d:\d\d(?::\d\d)?)?$/;
const sello = (d = new Date()) => new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 19);

module.exports = { FECHA, sello, crear({ parse, patch }) {
  // Sin fecha (cerrada a mano o antes de que existiera) vale la del último cambio de la nota, que es aproximada
  function cuando(f, o) {
    const m = FECHA.exec(o.cerrada || ''), t = m && +new Date(m[2] + (m[3] || 'T12:00'));
    return t ? { cierre: t, aprox: !!m[1] } : { cierre: Math.floor(fs.statSync(f).mtimeMs), aprox: true };
  }
  // Antes de escribir en una de esas se le apunta, con «~»: si no, parecería recién cerrada
  function sella(f, txt) {
    const o = parse(txt)?.o; if (o?.type !== 'task' || o.status !== 'done') return txt;
    const { cierre, aprox } = cuando(f, o); return aprox && o.cerrada?.[0] !== '~' ? patch(txt, { cerrada: '~' + sello(new Date(cierre)) }) : txt;
  }
  // Lo que cambia con el estado, para sumarlo a lo que se va a escribir
  function alCambiar(o, set) {
    if ((set.status ?? o.status) !== 'done') return Object.fromEntries(['cerrada', 'archivada'].filter(k => o[k] || k in set).map(k => [k, '']));
    return { ...(o.status !== 'done' && { ...(!('cerrada' in set) && { cerrada: sello() }), ...(o.archivada && !('archivada' in set) && { archivada: '' }) }), ...(set.archivada === '1' && { archivada: sello() }) };
  }
  return { cuando, sella, alCambiar };
} };

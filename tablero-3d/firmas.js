// El historial de firmas de una tarea («firmas»): quién la ha tenido, desde cuándo y cómo acabó. Sale de comparar las firmas de antes y después de cada escritura.
const LIMITE = 4 * 36e5, TOPE = 15; // una firma sin renovar caduca a las 4 h
const H = '(\\d{4}-\\d\\d-\\d\\dT\\d\\d:\\d\\d)', HORA = new RegExp(`^${H}$`), UNA = new RegExp(`^(~?)${H}(?: renovada ${H})?(?: prorrogada ${H})?(?: (soltada|liberada|caducada|relevada) ${H})? (Claude|Cursor|Grok)(?:: (.+))?$`);
const lee = s => String(s || '').split('|').map(x => UNA.exec(x.trim())).filter(Boolean).map(m => ({ aprox: !!m[1], desde: m[2], renov: m[3] || '', prorr: m[4] || '', como: m[5] || '', fin: m[6] || '', ia: m[7], bot: m[8] || '' }));
const escribe = l => l.map(r => `${r.aprox ? '~' : ''}${r.desde}${r.renov && ' renovada ' + r.renov}${r.prorr && ' prorrogada ' + r.prorr}${r.como && ` ${r.como} ${r.fin}`} ${r.ia}${r.bot && ': ' + r.bot}`).join(' | ');
// Cuántas veces se renovó cada firma, en un campo aparte: «firmas» lo leen también tableros de antes, que no entenderían otra cosa ahí. «desde IA veces: bot»
const VECES = /^(\S+) (Claude|Cursor|Grok) (\d+)(?:: (.+))?$/, leeVeces = s => String(s || '').split('|').map(x => VECES.exec(x.trim())).filter(Boolean).map(m => ({ desde: m[1], ia: m[2], veces: +m[3], bot: m[4] || '' }));
const limpio = s => String(s || '').replace(/[|\s]+/g, ' ').trim(), casa = (a, b) => !a || !b || a.toLowerCase() === b.toLowerCase(), ult = r => r.prorr || r.renov || r.desde, caduca = t => +new Date(t) + LIMITE;

const suya = (l, r) => l.find(x => x.desde === r.desde && x.ia === r.ia && casa(x.bot, r.bot));
// El campo tras pasar el historial de «antes» a «luego». Solo desde que se cuenta: una firma ya renovada sin número se queda sin él
function renovaciones(campo, antes, luego) {
  const A = lee(antes), V = leeVeces(campo);
  return lee(luego).map(r => {
    const a = suya(A, r), v = suya(V, r)?.veces || 0, sabe = v || (a ? ult(a) === a.desde && !a.aprox : !r.aprox), va = a ? Math.sign(+new Date(ult(r)) - +new Date(ult(a))) : 0;
    return { r, veces: sabe ? v + va : 0 };
  }).filter(x => x.veces > 0).map(({ r, veces }) => `${r.desde} ${r.ia} ${veces}${r.bot && ': ' + r.bot}`).join(' | ');
}

module.exports = { LIMITE, TOPE, lee, escribe, caduca, renovaciones, crear({ IAS, equipo, stamp, bots }) {
  // Las firmas puestas en una nota: la principal y las del equipo
  function puestas(o) {
    const l = equipo(o.equipo).map(m => ({ ia: m.ia, id: m.id, t: m.firma }));
    if (IAS.includes(o.ia)) l.unshift({ ia: o.ia, id: '', t: o.ia_desde || '', bot: limpio(o.ia_bot) });
    return l.filter(x => HORA.test(x.t)).map(x => ({ ...x, bot: x.bot ?? (x.id.startsWith('grok_') ? limpio(bots().find(b => b.id === x.id && !b.orq)?.title) : '') }));
  }
  // La entrada de cada firma puesta, si la tiene
  function enlaza(l, P) {
    const m = new Map(), libres = new Set(l.filter(r => !r.fin).reverse());
    for (const vale of [(p, r) => ult(r) === p.t && r.bot === p.bot, (p, r) => ult(r) === p.t, (p, r) => r.desde <= p.t]) for (const p of P) if (!m.has(p)) { const r = [...libres].find(r => r.ia === p.ia && casa(r.bot, p.bot) && vale(p, r)); if (r) { m.set(p, r); libres.delete(r); } }
    return m;
  }
  // La misma firma antes y después: con su hora, aunque pase de principal a equipo; si no, en su mismo sitio
  const mismo = (a, b) => a.ia === b.ia && casa(a.bot, b.bot) && (a.id === b.id || !!a.id && !!b.id && [a.id, b.id].includes(a.ia));
  function parejas(A, B) {
    const m = new Map(), libres = new Set(B);
    for (const vale of [(a, b) => a.t === b.t && mismo(a, b), (a, b) => a.t === b.t && a.ia === b.ia && casa(a.bot, b.bot), mismo]) for (const a of A) if (!m.has(a)) { const b = [...libres].find(b => vale(a, b)); if (b) { m.set(a, b); libres.delete(b); } }
    return { m, nuevas: [...libres] };
  }
  // El historial tras pasar de «o» a «n», o nada si no cambia ninguna firma. por: la IA que escribe; sin ella, el dueño
  function tras(o, n, por) {
    if (['ia', 'ia_bot', 'ia_desde', 'equipo'].every(k => (o[k] || '') === (n[k] || ''))) return null;
    const l = lee(o.firmas), A = puestas(o), { m, nuevas } = parejas(A, puestas(n)), de = enlaza(l, A), ahora = stamp(); let cambia = nuevas.length > 0;
    const suma = (x, aprox) => { const r = { aprox, desde: x.t, renov: '', prorr: '', como: '', fin: '', ia: x.ia, bot: x.bot }; l.push(r); return r; };
    for (const a of A) {
      const b = m.get(a); if (b?.t === a.t) continue; cambia = true;
      const r = de.get(a) || suma(a, true); // de antes del historial: se sabe que la tenía a esa hora, no cuándo la cogió
      if (b) { // renovada: la IA. prorrogada: el dueño, o su «Deshacer», que vuelve a la hora de antes
        if (por) [r.renov, r.prorr] = [b.t === r.desde ? '' : b.t, '']; else if (b.t === r.desde) r.renov = r.prorr = ''; else r.prorr = b.t === r.renov ? '' : b.t;
        r.bot ||= b.bot; continue;
      }
      const vencida = Date.now() >= caduca(a.t);
      r.como = por ? por.ia === a.ia && casa(limpio(por.bot), a.bot) ? 'soltada' : vencida ? 'caducada' : 'relevada' : o.status === 'done' && vencida ? 'caducada' : 'liberada';
      r.fin = r.como === 'caducada' ? stamp(new Date(caduca(a.t))) : ahora;
    }
    for (const b of nuevas) {
      const r = !por && [...l].reverse().find(r => r.fin && r.ia === b.ia && casa(r.bot, b.bot) && ult(r) === b.t); // «Deshacer» devuelve una firma con su hora: es la misma de antes
      if (r) r.como = r.fin = ''; else suma({ ...b, bot: b.bot || por?.ia === b.ia && limpio(por.bot) || '' }, !por);
    }
    if (!cambia) return null;
    l.sort((a, b) => a.desde < b.desde ? -1 : +(a.desde > b.desde));
    while (l.length > TOPE) { const i = l.findIndex(r => r.fin); l.splice(Math.max(i, 0), 1); }
    return escribe(l);
  }
  // Lo que hizo cada IA: coger, renovar y soltar. Lo que hace el dueño no cuenta
  const actos = o => { const l = lee(o.firmas), P = puestas(o), de = enlaza(l, P); return [...l.map(r => ({ ia: r.ia, t: r.como === 'soltada' ? r.fin : r.renov || r.desde })), ...P.filter(p => !de.has(p))].map(x => ({ ia: x.ia, t: +new Date(x.t) })); };
  // Para la página, en ms. viva: sigue puesta, en la principal (en: '') o en ese sitio del equipo. sola: no hay entrada, solo la firma
  function ver(o) {
    const l = lee(o.firmas), V = leeVeces(o.renovaciones), P = puestas(o), de = enlaza(l, P), vivas = new Map([...de].map(([p, r]) => [r, p])), ms = t => t ? +new Date(t) : 0;
    return [...l, ...P.filter(p => !de.has(p)).map(p => { const r = { sola: true, aprox: true, desde: p.t, como: '', fin: '', ia: p.ia, bot: p.bot }; vivas.set(r, p); return r; })].map(r => ({ ia: r.ia, bot: r.bot, aprox: r.aprox, desde: ms(r.desde), fin: ms(r.fin), como: r.como, ...(suya(V, r) && { veces: suya(V, r).veces }), viva: vivas.has(r), ...(vivas.has(r) && { en: vivas.get(r).id, firma: ms(vivas.get(r).t), sola: !!r.sola }) }));
  }
  return { tras, ver, actos };
} };

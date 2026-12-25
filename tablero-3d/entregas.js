// Respuestas desde el móvil: esperan en el campo «entregas» de su nota hasta que la IA las recoge con tarea.js o el dueño las abre en su PC. Lo que llegue antes; nunca las dos.
const TOPE = 20, HECHAS = 3, PARA = /^(?:Claude|Cursor|Grok|(?:local|grok|cursor)_[0-9a-f-]{8,36})$/, low = s => String(s || '').trim().toLowerCase();
// Un campo que alguien estropeó a mano se lee vacío: la respuesta sigue en su línea con fecha
const lista = o => { try { const l = JSON.parse(o.entregas); return Array.isArray(l) ? l.filter(e => e && e.id && e.ia && typeof e.s === 'string') : []; } catch { return []; } };
const suya = (e, ia, bot) => !e.fin && e.ia === ia && (!e.bot || low(e.bot) === low(bot));

module.exports = { lista, crear({ IAS, Bad, abrir, conLinea }) {
  const una = (s, n = 600) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);
  const deja = l => { const h = l.filter(e => e.fin).reverse().sort((a, b) => b.fin.t - a.fin.t).slice(0, HECHAS); return l.length ? JSON.stringify(l.filter(e => !e.fin || h.includes(e))) : ''; };
  // Guardarla cierra la pregunta en la misma escritura: de otro aparato no llega una segunda a la misma
  function guarda({ file, id, pregunta, q, de, para, ia, l, bot, propia, s }) {
    s = String(s || '').replace(/\r\n?/g, '\n').trim(); if (!s || s.length > 3000) throw new Bad(400, s ? 'Es demasiado larga: 3000 caracteres como mucho' : 'No hay texto');
    if (!IAS.includes(ia) || !PARA.test(para)) throw new Bad(400, 'No sé a qué IA va');
    const n = abrir(file), { o } = n; id = /^[\w-]{6,40}$/.test(id || '') ? id : Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    if (lista(o).some(e => e.id === id)) return { id }; // el móvil perdió la conexión y repite
    const e = { id, ia, para, l: una(l, 80) || ia, bot: ia === 'Grok' ? una(bot, 80) : '', q: una(q, 1000), de: una(de, 40), ...(propia && { propia: 1 }), s, t: Date.now() }, set = {};
    if (pregunta !== undefined) { if (!pregunta || o.pregunta !== pregunta) throw new Bad(409, 'esa pregunta ya no está abierta'); e.nota = [o.pregunta, o.respuestas || '', o.pregunta_de || '']; for (const k of ['pregunta', 'respuestas', 'pregunta_de']) set[k] = ''; }
    if (lista(o).filter(x => !x.fin).length >= TOPE) throw new Bad(409, `ya hay ${TOPE} respuestas esperando en esta tarea`);
    n.guarda({ ...set, entregas: deja([...lista(o), e]) }, conLinea(n.body, e.q ? `${e.de ? e.de + ' preguntó' : 'Pregunta'}: «${e.q}» Respuesta, a ${e.l}, desde el móvil: ${s}` : `Para ${e.l}, desde el móvil: ${s}`)); return { id: e.id };
  }
  // Desde la página. abrir: el dueño la abre en su PC; soltar: al final no salió; quitar: no se entrega, y su pregunta vuelve
  function cambia({ file, ids, que }) {
    if (!['abrir', 'soltar', 'quitar'].includes(que) || !Array.isArray(ids)) throw new Bad(400, 'No sé qué hacer con la respuesta');
    const n = abrir(file), l = lista(n.o), x = ids.map(id => l.find(e => e.id === id)), ya = x.find(e => e?.fin && (que !== 'soltar' || e.fin.via === 'ia'));
    if (ya) throw new Bad(409, ya.fin.via === 'ia' ? `ya la ha recogido ${ya.fin.por}` : 'ya se ha abierto en tu PC');
    if (!x.length || x.some(e => !e || que === 'soltar' && !e.fin)) throw new Bad(409, 'esa respuesta ya no está esperando');
    if (que !== 'quitar') { for (const e of x) if (que === 'abrir') e.fin = { via: 'pc', t: Date.now() }; else delete e.fin; n.guarda({ entregas: deja(l) }); return {}; }
    const v = !n.o.pregunta && x.find(e => e.nota)?.nota;
    n.guarda({ entregas: deja(l.filter(e => !x.includes(e))), ...(v && { pregunta: v[0], respuestas: v[1], pregunta_de: v[2] }) }, x.reduce((b, e) => conLinea(b, `Respuesta para ${e.l} quitada antes de que la recogiera ${e.ia}: «${una(e.s, 80)}»`), n.body)); return { vuelve: !!v };
  }
  // Una IA, con tarea.js: queda apuntado antes de que la lea
  function recoge(file, ia, bot) {
    const n = abrir(file), l = lista(n.o), x = l.filter(e => suya(e, ia, bot)); if (!x.length) return [];
    for (const e of x) e.fin = { via: 'ia', por: ia + (ia === 'Grok' && (e.bot || bot) ? ' · ' + (e.bot || una(bot, 80)) : ''), t: Date.now() };
    n.guarda({ entregas: deja(l) }, undefined, { ia, bot: bot || '' }); return x;
  }
  return { guarda, cambia, recoge };
}, espera: (o, ia) => lista(o).filter(e => !e.fin && e.ia === ia), suya };

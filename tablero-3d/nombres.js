// Renombrar y duplicar tareas. El nombre de una tarea es el de su nota. Al cambiarlo, los de antes se guardan en ella («antes») para que siga apareciendo con cualquiera.
const fs = require('fs'), path = require('path');
const igual = s => s.normalize('NFC').toLowerCase().trim();
const limpiaTitulo = s => String(s || '').replace(/[\\/:*?"<>|#^[\]\r\n]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 110).replace(/[\s.]+$/, '');
// Los nombres de antes, el último primero
const antiguos = o => String(o.antes || '').split('|').map(x => x.trim()).filter(Boolean).reverse();
const { mira, frase } = require('./cabecera.js'), { nuevo } = require('./ident.js'), utf8 = b => { const s = b.toString('utf8'); return Buffer.from(s).equals(b) ? s : null; };

const titular = (body, a, b) => body.replace(/^(# +)(.+?)(?=[ \t]*$)/m, (l, c, t) => igual(t) === igual(a) ? c + b : l);

module.exports = { igual, limpiaTitulo, antiguos, titular, crear({ versiones, TASKS, OWNER, FM, Bad, parse, patch, save, sella, listNotes, stamp, rastroLog, conId = x => x }) {
  const de = f => path.join(TASKS, f), notas = () => listNotes().filter(f => f.endsWith('.md'));
  // La nota de ese nombre; si no la hay, la única que se llamó así
  function actual(file) {
    const l = notas(); if (l.includes(file)) return file;
    if (typeof file === 'string' && file.endsWith('.md')) {
      const n = igual(file.slice(0, -3)), m = l.filter(f => igual(f.slice(0, -3)) === n), v = m.length ? m : l.filter(f => { try { return antiguos(parse(fs.readFileSync(de(f), 'utf8'))?.o || {}).some(a => igual(a) === n); } catch { return false; } });
      if (v.length === 1) return v[0];
    }
    throw new Bad(404, 'La nota ya no existe');
  }
  // [[Vieja]], [[Vieja|así]], [[Vieja#parte]]. En la cabecera, una línea entre comillas simples no admite otro apóstrofo
  function enlazar(txt, a, b) {
    const re = new RegExp('(\\[\\[\\s*)' + a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?=(?:\\.md)?\\s*[\\]|#\\\\])', 'gi'), pon = s => s.replace(re, (_, c) => c + b), m = FM.exec(txt);
    if (!m) return pon(txt);
    return m[0].split('\n').map(l => b.includes("'") && /(?:^|[\s:,[-])'/.test(l) ? l : pon(l)).join('\n') + pon(txt.slice(m[0].length));
  }
  const ocupada = e => ['EBUSY', 'EPERM', 'EACCES'].includes(e.code) ? new Bad(423, 'Otro programa tiene abierta la nota. Ciérrala allí y prueba otra vez') : e;
  // La nota vieja no se quita hasta que la nueva está entera
  function mover(A, B, buf, txt) {
    try { fs.writeFileSync(B, txt, { flag: 'wx' }); } catch (e) { if (e.code === 'EEXIST') throw new Bad(409, 'Ya hay una tarea con ese nombre'); fs.rmSync(B, { force: true }); throw ocupada(e); }
    try {
      if (!fs.readFileSync(A).equals(buf)) throw new Bad(409, 'Otro chat cambió esta nota antes que tú');
      try { fs.unlinkSync(A); } catch (e) { if (e.code !== 'ENOENT') throw e; }
    } catch (e) { fs.rmSync(B, { force: true }); throw ocupada(e); }
  }
  function abre(f) {
    const buf = fs.readFileSync(f), mal = mira(buf); if (mal) throw new Bad(422, frase(mal));
    const txt = utf8(buf), p = txt !== null && parse(txt); if (!p) throw new Bad(422, txt === null ? 'La nota no está en UTF-8: hazlo a mano' : 'La nota no tiene frontmatter');
    return { buf, txt, p };
  }
  function renombrar({ file, title, expect }) {
    file = actual(file); title = limpiaTitulo(title); if (!title) throw new Bad(400, 'Falta el título');
    if (expect !== undefined && file.slice(0, -3) !== expect) throw new Bad(409, 'Otro chat le ha cambiado el nombre antes que tú');
    const viejo = file.slice(0, -3), nuevo = title + '.md', A = de(file), B = de(nuevo);
    if (nuevo === file) return { file, enlaces: 0, sin: 0 };
    if (notas().some(f => f !== file && igual(f.slice(0, -3)) === igual(title))) throw new Bad(409, 'Ya hay una tarea con ese nombre');
    const { buf, txt } = abre(A), s = sella(A, txt), p = parse(s);
    const antes = [...antiguos(p.o).reverse(), viejo].filter((x, i, l) => x !== title && l.lastIndexOf(x) === i).join(' | ');
    const body = titular(p.body, viejo, title);
    const listo = conId(enlazar(patch(s.slice(0, s.length - p.body.length) + body, { antes }), viejo, title));
    if (igual(viejo) !== igual(title)) mover(A, B, buf, listo);
    else { save(A, listo); try { fs.renameSync(A, B); } catch (e) { save(A, txt); throw ocupada(e); } }  // solo mayúsculas: en Windows es el mismo archivo
    versiones.mueve(file, nuevo); rastroLog?.mueve(file, nuevo);
    let enlaces = 0, sin = 0;
    for (const f of notas()) if (f !== nuevo) try {
      const b = fs.readFileSync(de(f)), s = b.toString('utf8'), n = enlazar(s, viejo, title); if (n === s) continue;
      if (utf8(b) === null || mira(b)) sin++; else { save(de(f), sella(de(f), n)); enlaces++; }
    } catch { sin++; }
    return { file: nuevo, enlaces, sin };
  }
  // Una copia es el encargo sin lo ya hecho: ni firmas, ni chats, ni pregunta, ni líneas con fecha, y los pasos sin marcar
  const NADA = Object.fromEntries(['due', 'chat', 'ia', 'ia_bot', 'ia_desde', 'puente', 'equipo', 'refs', 'archivos', 'pregunta', 'respuestas', 'pregunta_de', 'antes', 'cerrada', 'archivada', 'fijada', 'firmas', 'renovaciones', 'entregas', 'proxima', 'racha', 'veces', 'iteraciones', 'favorita', 'silenciada', 'recordar', 'prueba', 'toca_desde', 'aparcada'].map(k => [k, ''])), copias = new Set();
  function duplicar({ file }) {
    file = actual(file); const { txt, p } = abre(de(file)), viejo = file.slice(0, -3), base = viejo.replace(/ \(\d{1,2}\)$/, '');
    const usados = new Set(notas().flatMap(f => { let a = []; try { a = antiguos(parse(fs.readFileSync(de(f), 'utf8'))?.o || {}); } catch {} return [f.slice(0, -3), ...a].map(igual); }));
    let n = 2, title; do { const s = ` (${n++})`; title = base.slice(0, 110 - s.length).trim() + s; } while (usados.has(igual(title)));
    const nl = txt.includes('\r\n') ? '\r\n' : '\n', body = titular(p.body, viejo, title).replace(/\r\n?/g, '\n').replace(/^[ \t]*[-*] \d\d\/\d\d \d\d:\d\d: .*\n?(?:  .+\n?)*/gm, '').replace(/^- Chat:.*(?:local|grok|cursor)_[0-9a-f-]{8}.*\n?/gm, '').replace(/^(\s*(?:[-*+]|\d+[.)])\s+\[)[xX]\]/gm, '$1 ]').replace(/\n*$/, '\n');
    const perm = require('./permanentes.js'), baseSet = { status: 'active', toca: OWNER, created: stamp().slice(0, 10), creada_por: OWNER, creada_hora: stamp().slice(11), ...NADA, id: nuevo() };
    if (perm.es(p.o)) Object.assign(baseSet, perm.programa({ ...p.o, permanente: '1', racha: '0', veces: '0', iteraciones: '', proxima: '' }));
    const copia = patch(txt.slice(0, txt.length - p.body.length) + body.replace(/\n/g, nl), baseSet);
    try { fs.writeFileSync(de(title + '.md'), copia, { flag: 'wx' }); } catch (e) { throw e.code === 'EEXIST' ? new Bad(409, 'Ya hay una tarea con ese nombre') : e; }
    versiones.nueva(title + '.md', copia); copias.add(copia); return { file: title + '.md' };
  }
  // Quita una copia recién hecha. Si alguien la ha tocado, se queda
  function descopiar({ file }) {
    file = actual(file); const { txt } = abre(de(file)), igualita = patch(txt, { antes: '' });
    if (!copias.has(igualita)) throw new Bad(409, 'La copia ya tiene cambios');
    try { fs.unlinkSync(de(file)); } catch (e) { throw ocupada(e); } copias.delete(igualita); versiones.olvida(file); return {};
  }
  return { actual, renombrar, duplicar, descopiar };
} };

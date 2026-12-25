// El nombre de una tarea es el de su nota. Al cambiarlo, los de antes se guardan en ella («antes») para que siga apareciendo con cualquiera.
const fs = require('fs'), path = require('path');
const igual = s => s.normalize('NFC').toLowerCase().trim();
const limpiaTitulo = s => String(s || '').replace(/[\\/:*?"<>|#^[\]\r\n]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 110).replace(/[\s.]+$/, '');
// Los nombres de antes, el último primero
const antiguos = o => String(o.antes || '').split('|').map(x => x.trim()).filter(Boolean).reverse();
const utf8 = b => { const s = b.toString('utf8'); return Buffer.from(s).equals(b) ? s : null; };

module.exports = { igual, limpiaTitulo, antiguos, crear({ TASKS, FM, Bad, parse, patch, save, listNotes }) {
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
  // [[Vieja]], [[Vieja|así]], [[Vieja#parte]]. En la cabecera, una línea con comillas simples no admite otro apóstrofo
  function enlazar(txt, a, b) {
    const re = new RegExp('(\\[\\[\\s*)' + a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?=(?:\\.md)?\\s*[\\]|#\\\\])', 'gi'), pon = s => s.replace(re, (_, c) => c + b), m = FM.exec(txt);
    if (!m) return pon(txt);
    return m[0].split('\n').map(l => b.includes("'") && l.includes("'") ? l : pon(l)).join('\n') + pon(txt.slice(m[0].length));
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
  function renombrar({ file, title }) {
    file = actual(file); title = limpiaTitulo(title); if (!title) throw new Bad(400, 'Falta el título');
    const viejo = file.slice(0, -3), nuevo = title + '.md', A = de(file), B = de(nuevo);
    if (nuevo === file) return { file, enlaces: 0, sin: 0 };
    if (notas().some(f => f !== file && igual(f.slice(0, -3)) === igual(title))) throw new Bad(409, 'Ya hay una tarea con ese nombre');
    const buf = fs.readFileSync(A), txt = utf8(buf); if (txt === null) throw new Bad(422, 'La nota no está en UTF-8: cambia su nombre a mano');
    const p = parse(txt); if (!p) throw new Bad(422, 'La nota no tiene frontmatter');
    const antes = [...antiguos(p.o).reverse(), viejo].filter((x, i, l) => x !== title && l.lastIndexOf(x) === i).join(' | ');
    const body = p.body.replace(/^(# +)(.+?)(?=[ \t]*$)/m, (l, c, t) => igual(t) === igual(viejo) ? c + title : l);
    const listo = enlazar(patch(txt.slice(0, txt.length - p.body.length) + body, { antes }), viejo, title);
    if (igual(viejo) !== igual(title)) mover(A, B, buf, listo);
    else { save(A, listo); try { fs.renameSync(A, B); } catch (e) { save(A, txt); throw ocupada(e); } }  // solo mayúsculas: en Windows es el mismo archivo
    let enlaces = 0, sin = 0;
    for (const f of notas()) if (f !== nuevo) try {
      const b = fs.readFileSync(de(f)), s = b.toString('utf8'), n = enlazar(s, viejo, title); if (n === s) continue;
      if (utf8(b) === null) sin++; else { save(de(f), n); enlaces++; }
    } catch { sin++; }
    return { file: nuevo, enlaces, sin };
  }
  return { actual, renombrar };
} };

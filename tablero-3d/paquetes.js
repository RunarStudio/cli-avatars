// Junta el JS y el CSS de la página en el servidor, al vuelo. Sin npm y sin paso de construcción.
// Si algo no cuadra, quien llama sirve los archivos sueltos como siempre.
const fs = require('fs'), path = require('path'), { createHash } = require('crypto');
const { archivos } = require('./pagina.js');

const IMP = /^import\s+(?:(\*\s+as\s+(\w+))|(\w+)|(?:\{([^}]*)\})|)\s*(?:from\s*)?['"]([^'"]+)['"]\s*;?\s*$/;
const EXP_FN = /^export\s+(async\s+)?function\s+(\w+)/;
const EXP_CL = /^export\s+class\s+(\w+)/;
const EXP_VAR = /^export\s+(const|let|var)\s+(\w+)/;
const EXP_LIST = /^export\s+\{([^}]*)\}\s*;?\s*$/;

function nombres(lista) {
  return lista.split(',').map(s => s.trim()).filter(Boolean).map(s => {
    const m = /^(\w+)(?:\s+as\s+(\w+))?$/.exec(s);
    if (!m) throw new Error('exportación rara: ' + s);
    return { de: m[1], a: m[2] || m[1] };
  });
}

// Un `export let` cambia después (SKIN): quien lo exporta avisa en cada `=` y cada importador pone al día su copia.
const vivosDe = src => src.split('\n').filter(l => /^export\s+let\s/.test(l)).flatMap(declarados);
const avisa = n => `{let v;const s=__exp.$${n}=[];Object.defineProperty(__exp,'${n}',{enumerable:true,get:()=>v,set(x){v=x;for(const f of s)f(x)}})}`;
const sigue = (a, m, de) => `let ${a}=${m}.${de};${m}.$${de}.push(v=>{${a}=v});`;

let importaN = 0;
function importa(linea, pide) {
  const m = IMP.exec(linea.trim());
  if (!m) throw new Error('importación rara: ' + linea.trim());
  const spec = m[5], id = JSON.stringify(spec.startsWith('./') ? spec.slice(2) : spec);
  const llama = typeof pide === 'function' ? pide(id) : `${pide}(${id})`;
  if (m[2]) return `const ${m[2]}=${llama};`;
  if (m[3]) throw new Error('import por defecto: ' + linea.trim());
  if (m[4] != null) {
    const tmp = '__m' + (++importaN);
    const vivos = pide.vivos?.(JSON.parse(id)) || [];
    const partes = nombres(m[4]).map(({ de, a }) => vivos.includes(de) ? sigue(a, tmp, de) : `const ${a}=${tmp}[${JSON.stringify(de)}];`);
    return `const ${tmp}=${llama};${partes.join('')}`;
  }
  return `${llama};`;
}

function declarados(linea) {
  const s = linea.replace(/^export\s+(?:const|let|var)\s+/, '');
  const names = []; let depth = 0, str = '', espera = true;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (str) { if (c === '\\') i++; else if (c === str) str = ''; continue; }
    if (c === '"' || c === "'" || c === '`') { str = c; continue; }
    if (c === '{' || c === '(' || c === '[') depth++;
    else if (c === '}' || c === ')' || c === ']') depth--;
    else if (!depth && espera) {
      const m = /^[A-Za-z_$][\w$]*/.exec(s.slice(i));
      if (m) { names.push(m[0]); espera = false; i += m[0].length - 1; }
    } else if (!depth && c === ',') espera = true;
    else if (!depth && c === ';') break;
  }
  if (!names.length) throw new Error('exportación rara: ' + linea.trim());
  return names;
}

function modulo(src, pide) {
  importaN = 0;
  const hoisted = [], tarde = [], cuerpo = [];
  const lineas = [];
  for (const linea of src.split('\n')) {
    const t = linea.trim();
    if (/^import\b/.test(t) && /;\s*\S/.test(t)) {
      let resto = t;
      while (resto) {
        const i = resto.indexOf(';');
        if (i < 0) { lineas.push(resto); break; }
        lineas.push(resto.slice(0, i + 1)); resto = resto.slice(i + 1).trim();
      }
    } else lineas.push(linea);
  }
  for (const linea of lineas) {
    const t = linea.trim();
    if (t.startsWith('import ') || t.startsWith('import\t')) { cuerpo.push(importa(t, pide)); continue; }
    let m;
    if ((m = EXP_FN.exec(t))) { hoisted.push(m[2]); cuerpo.push(linea.replace(/^export\s+/, '')); continue; }
    if ((m = EXP_CL.exec(t))) { tarde.push(`__exp.${m[1]}=${m[1]};`); cuerpo.push(linea.replace(/^export\s+/, '')); continue; }
    if ((m = EXP_VAR.exec(t))) { for (const n of declarados(t)) tarde.push(`__exp.${n}=${n};`); cuerpo.push(linea.replace(/^export\s+/, '')); continue; }
    if ((m = EXP_LIST.exec(t))) { for (const { de, a } of nombres(m[1])) tarde.push(`__exp.${a}=${de};`); continue; }
    if (t.startsWith('export ')) throw new Error('exportación rara: ' + t);
    cuerpo.push(linea.replace(/\bimport\s*\(\s*['"]\.\/([^'"]+)['"]\s*\)/g, (_, f) => { const id = JSON.stringify(f); return pide.suelto?.(f) || `Promise.resolve(${typeof pide === 'function' ? pide(id) : `${pide}(${id})`})`; }));
  }
  const vivos = vivosDe(src), cabeza = vivos.map(avisa).join('') + hoisted.map(n => `__exp.${n}=${n};`).join('');
  const texto = vivos.reduce((t, n) => t.replace(new RegExp(`(?<![.\\w$])${n}\\s*=(?![=>])`, 'g'), m => `${m}__exp.${n}=`), cuerpo.join('\n'));
  return `${cabeza}${texto}\n${tarde.join('')}`;
}

function entrada(html) {
  const todos = [...html.matchAll(/<script type="module">([\s\S]*?)<\/script>/g)];
  const m = todos.find(x => /from\s*['"]three['"]/.test(x[1])) || todos.at(-1);
  if (!m) throw new Error('la página no tiene el módulo');
  return m[1];
}

function cssDe(html) {
  return [...html.matchAll(/<link rel="stylesheet" href="([\w.-]+\.css)">/g)].map(m => m[1]);
}

// Lo que no hace falta para abrir el tablero: otra skin, Ajustes, Consumo y los paneles que casi no se abren.
const APARTE = ['mazmorra.js', 'cyberpunk.js', 'playa.js', 'ajustes.js', 'consumo-ui.js', 'dia.js', 'comparar.js', 'eliminadas.js'];

function citas(src, todas) {
  const out = [];
  for (const re of [/\bfrom\s*['"]\.\/([\w.-]+)['"]/g, /\bimport\s+['"]\.\/([\w.-]+)['"]/g]) for (const [, c] of src.matchAll(re)) out.push(c);
  if (todas) for (const [, c] of src.matchAll(/\bimport\s*\(\s*['"]\.\/([\w.-]+)['"]\s*\)/g)) out.push(c);
  return out;
}

function cierra(inicio, mapa, salta) {
  const visto = new Set(), cola = [...inicio];
  while (cola.length) {
    const f = cola.pop();
    if (!f || visto.has(f) || (salta && salta(f))) continue;
    visto.add(f);
    const b = mapa.get(f); if (!b || !f.endsWith('.js')) continue;
    for (const c of citas(b.toString('utf8'), true)) cola.push(c);
  }
  return visto;
}

function defsDe(nombres, mapa, pide) {
  const defs = [];
  for (const f of nombres) {
    const b = mapa.get(f); if (!b) throw new Error('falta ' + f);
    defs.push(`__def(${JSON.stringify(f)},(__exp)=>{\n${modulo(b.toString('utf8'), pide)}\n});`);
  }
  return defs;
}

function arma(dir, html, disco = fs) {
  const lista = archivos(dir, disco);
  const mapa = new Map(lista);
  const aparte = new Set(APARTE.filter(f => mapa.get(f)));
  const pageSrc = entrada(html);
  const semillas = citas(pageSrc, false);
  for (const [, c] of pageSrc.matchAll(/\bimport\s*\(\s*['"]\.\/([\w.-]+)['"]\s*\)/g)) if (!aparte.has(c)) semillas.push(c);
  const main = cierra(semillas, mapa, f => aparte.has(f));
  const pide = id => `__req(${id})`, vivos = f => vivosDe(mapa.get(f)?.toString('utf8') || '');
  pide.vivos = vivos;
  pide.suelto = f => aparte.has(f) ? `import(${JSON.stringify('/b/' + 'HASH' + '/parte-' + f)})` : '';
  const js = [...main].filter(f => f.endsWith('.js')).sort();
  const defs = defsDe(js, mapa, pide);
  const page = modulo(pageSrc, pide);
  const codigo = `import * as __three from 'three';
import * as __primera from '/primera.js';
const __mods=Object.create(null),__hechos=Object.create(null);
function __def(id,fn){__mods[id]=fn}
function __req(id){if(id==='three')return __three;if(id==='primera.js')return __primera;if(__hechos[id])return __hechos[id];const exp={};__hechos[id]=exp;const fn=__mods[id];if(!fn)throw new Error('falta '+id);fn(exp);return exp}
${defs.join('\n')}
${page}
`;
  const hojas = cssDe(html);
  let css = '';
  for (const f of hojas) {
    const b = mapa.get(f) || disco.readFileSync(path.join(dir, f));
    css += `/* ${f} */\n` + b.toString('utf8').replace(/url\((['"]?)(?!\/|https?:|data:)([^'")]+)\1\)/g, 'url($1/$2$1)') + '\n';
  }
  if (!css) throw new Error('la página no tiene hojas');
  const partes = {};
  for (const entradaParte of aparte) {
    const propios = [...cierra([entradaParte], mapa, f => f !== entradaParte && main.has(f))].filter(f => f.endsWith('.js')).sort();
    const pideParte = id => { const n = id.startsWith('"') ? JSON.parse(id) : id, q = JSON.stringify(n); return main.has(n) ? `globalThis.__tableroReq(${q})` : `__req(${q})`; };
    pideParte.suelto = pide.suelto; pideParte.vivos = vivos;
    const defsParte = defsDe(propios, mapa, pideParte);
    const nombres = exportados(mapa.get(entradaParte).toString('utf8')), cambian = vivos(entradaParte);
    partes[entradaParte] = `import * as __three from 'three';
const __mods=Object.create(null),__hechos=Object.create(null);
function __def(id,fn){__mods[id]=fn}
function __req(id){if(id==='three')return __three;if(__hechos[id])return __hechos[id];const exp={};__hechos[id]=exp;const fn=__mods[id];if(!fn)throw new Error('falta '+id);fn(exp);return exp}
${defsParte.join('\n')}
const __exp=${pideParte(entradaParte)};
${nombres.map(n => cambian.includes(n) ? 'export ' + sigue(n, '__exp', n) : `export const ${n}=__exp[${JSON.stringify(n)}];`).join('\n')}
`;
  }
  const conPuente = codigo.replace('function __def(id,fn){__mods[id]=fn}', 'function __def(id,fn){__mods[id]=fn}\nglobalThis.__tableroHechos=__hechos;globalThis.__tableroReq=__req;');
  return { js: conPuente, css, hojas, modulos: js, partes };
}

function exportados(src) {
  const n = [];
  for (const linea of src.split('\n')) {
    const t = linea.trim();
    let m;
    if ((m = EXP_FN.exec(t))) n.push(m[2]);
    else if ((m = EXP_CL.exec(t))) n.push(m[1]);
    else if ((m = EXP_VAR.exec(t))) for (const x of declarados(t)) n.push(x);
    else if ((m = EXP_LIST.exec(t))) for (const { a } of nombres(m[1])) n.push(a);
  }
  return n;
}

function hash(s) { return createHash('sha1').update(s).digest('hex').slice(0, 12); }

function crear({ dir, disco = fs }) {
  let marca = '', visto = '', hecho = null, fallo = '', nombres = ['index.html'];
  function huella() {
    return nombres.map(f => { try { const s = disco.statSync(path.join(dir, f)); return f + ':' + s.mtimeMs + ':' + s.size; } catch { return f + ':0'; } }).join('|');
  }
  function mira() {
    const ahora = huella();
    if (ahora === visto && (hecho || fallo)) return;
    const html = disco.readFileSync(path.join(dir, 'index.html'), 'utf8');
    const lista = archivos(dir, disco);
    nombres = lista.map(([f]) => f);
    const firmas = lista.map(([f, b]) => f + ':' + (b ? b.length : 0) + ':' + (b ? createHash('sha1').update(b).digest('hex').slice(0, 8) : '')).join('|');
    visto = huella();
    if (firmas === marca && (hecho || fallo)) return;
    marca = firmas; hecho = null; fallo = '';
    try {
      const a = arma(dir, html, disco);
      const h = hash(a.js + '\0' + a.css + '\0' + Object.values(a.partes).join('\0'));
      const js = a.js.replaceAll('/b/HASH/', '/b/' + h + '/');
      const partes = {};
      for (const [n, src] of Object.entries(a.partes)) partes[n] = Buffer.from(src.replaceAll('/b/HASH/', '/b/' + h + '/'));
      hecho = { hash: h, js: Buffer.from(js), css: Buffer.from(a.css), modulos: a.modulos, hojas: a.hojas, partes };
    } catch (e) { fallo = e.message; console.error('paquetes: ' + e.message); }
  }
  return {
    estado() { mira(); return hecho ? { hash: hecho.hash, modulos: hecho.modulos.length, hojas: hecho.hojas.length } : { fallo }; },
    archivo(url) {
      mira(); if (!hecho) return null;
      const m = /^\/b\/([0-9a-f]{12})\/(tablero\.js|tablero\.css|parte-([\w.-]+\.js))$/.exec(url);
      if (!m || m[1] !== hecho.hash) return null;
      if (m[2] === 'tablero.js') return { b: hecho.js, t: 'text/javascript' };
      if (m[2] === 'tablero.css') return { b: hecho.css, t: 'text/css' };
      const p = hecho.partes[m[3]];
      return p ? { b: p, t: 'text/javascript' } : null;
    },
    html(html) {
      mira(); if (!hecho) return html;
      let h = html.replace(/<link rel="stylesheet" href="[\w.-]+\.css">/g, '');
      h = h.replace('</head>', `<link rel="stylesheet" href="/b/${hecho.hash}/tablero.css"></head>`);
      h = h.replace(/<script type="module">(?:(?!<\/script>)[\s\S])*from\s*['"]three['"](?:(?!<\/script>)[\s\S])*<\/script>/, `<script type="module" src="/b/${hecho.hash}/tablero.js"></script>`);
      return h;
    },
  };
}

module.exports = { arma, crear, modulo, APARTE };

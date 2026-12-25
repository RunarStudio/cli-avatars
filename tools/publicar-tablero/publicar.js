#!/usr/bin/env node
// Lleva «tablero-3d/» a tu clon del repositorio público. Uso: node tools/publicar-tablero/publicar.js <carpeta del clon> [--copiar]
// Sin --copiar solo dice qué cambiaría. Nunca hace commit, tag ni push: al final te da los comandos.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const CARPETA = 'tablero-3d', RAIZ = '2cca148028a056a8ba9b306f80bb197da1c03a50'; // el primer commit de cli-avatars-3d
const BASE = 'e3c5d41'; // de aquí salió 0.1.0. Después lo dice la línea «Origen:» del último commit público que la lleve
// Del repositorio público: aquí no se tocan, solo se avisa si nuestra versión ha cambiado
const PROPIOS = ['LICENSE', 'README.md', 'AGENTS.md', '.gitignore', 'config.example.json', 'tasks/'];
const PALABRAS = path.join(__dirname, 'palabras.txt');
const FUGAS = [
  ['una ruta de un PC', /(?:[a-z]:[\\/]+users[\\/]+|\/(?:home|users)\/)(?!(?:usuario|user|tu-usuario|you|me)\b)[\w.-]+/gi],
  ['un correo', /[\w.+-]+@(?!(?:[\w-]+\.)*example\.(?:com|org|net)\b)(?!github\.com:?)[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}\b/gi],
  ['una clave', /\b(?:gh[pousr]_\w{20,}|github_pat_\w{20,}|sk-[\w-]{20,}|xox[abprs]-[\w-]{10,}|AKIA[0-9A-Z]{16}|AIza[\w-]{30,}|tskey-[\w-]{10,})|-----BEGIN [A-Z ]*PRIVATE KEY-----(?:\s*$|(?:\\n)?[\w+\/=]{20,})/g],
  ['una dirección de Tailscale', /(?<![\w.-])(?!(?:tu|mi|your)-[\w-]+\.(?:tu|mi|your)-|[\w-]+\.example\.)[\w-]+\.[\w-]+\.ts\.net\b/gi],
];
const crudo = (d, ...a) => execFileSync('git', ['-C', d, ...a], { maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' } }), git = (...a) => crudo(...a).toString('utf8').trim();
const intenta = (...a) => { try { return git(...a); } catch { return null; } };
const arbol = (d, c, de = '') => new Map(crudo(d, 'ls-tree', '-r', '-z', c, ...(de ? ['--', de + '/'] : [])).toString('utf8').split('\0').filter(Boolean).map(l => { const [m, f] = [l.slice(0, l.indexOf('\t')).split(' '), l.slice(l.indexOf('\t') + 1)]; return [de ? f.slice(de.length + 1) : f, { modo: m[0], id: m[2] }]; }));
// Muchos archivos de una vez: abrir git uno a uno tarda
function leeTodos(d, ids) {
  const b = execFileSync('git', ['-C', d, 'cat-file', '--batch'], { input: ids.join('\n') + '\n', maxBuffer: 1 << 28 }), m = new Map(); let i = 0;
  for (const id of ids) { const n = b.indexOf(10, i), largo = +b.subarray(i, n).toString().split(' ')[2]; m.set(id, b.subarray(n + 1, n + 1 + largo)); i = n + 2 + largo; } return m;
}
const suyo = f => PROPIOS.some(p => p.endsWith('/') ? f.startsWith(p) : f === p);
const llano = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

// «Bot Secreto» también es bot-secreto y BotSecreto. Las cortas, solo enteras: «Ana» no está en «ventana»
function prohibidas(archivo) {
  let l; try { l = fs.readFileSync(archivo, 'utf8').split(/\r?\n/).map(x => x.trim()).filter(x => x && x[0] !== '#'); } catch { return null; }
  return l.length ? l.map(w => { const p = llano(w).split(/[\s_.-]+/).filter(Boolean).map(x => x.replace(/[^\p{L}\d]/gu, '\\$&')).join('[\\s_.-]*'), corta = llano(w).length < 6; return { w, corta, re: new RegExp(corta ? `(?<![\\p{L}\\d])${p}(?![\\p{L}\\d])` : p, 'u') }; }) : null;
}
function revisa(f, b, palabras) {
  const mal = [], binario = b.includes(0), texto = binario ? b.toString('latin1').replace(/\0/g, '') : b.toString('utf8');
  for (const { w, re } of palabras) if (re.test(llano(f))) mal.push(`${f}: la palabra prohibida «${w}», en su nombre`);
  texto.split('\n').forEach((l, i) => {
    const en = binario ? f : `${f}:${i + 1}`, ll = llano(l); for (const { w, corta, re } of palabras) if (!(binario && corta) && re.test(ll)) mal.push(`${en}: la palabra prohibida «${w}»`);
    if (!binario) for (const [que, re] of FUGAS) for (const [x] of l.matchAll(re)) mal.push(`${en}: ${que}, «${que === 'una clave' ? x.slice(0, 8) + '…' : x}»`);
  });
  return mal;
}

function examina({ origen, clon, palabras = PALABRAS, raiz = RAIZ, base = BASE }) {
  const errores = [], avisos = [], r = { origen, clon, errores, avisos, nuevos: [], cambian: [], borran: [], comandos: [] };
  const arriba = intenta(clon, 'rev-parse', '--show-toplevel'); if (!arriba || fs.realpathSync(arriba) !== fs.realpathSync(clon)) { errores.push(`«${clon}» no es la carpeta principal de un repositorio de git`); return r; }
  if (!(intenta(clon, 'rev-list', '--max-parents=0', 'HEAD') || '').split('\n').includes(raiz)) { errores.push(`«${clon}» no es el repositorio público${intenta(clon, 'rev-parse', '--is-shallow-repository') === 'true' ? ' entero: tráelo con git fetch --unshallow' : ''}`); return r; }
  if (git(clon, 'status', '--porcelain')) errores.push('El clon tiene cambios sin guardar: guárdalos o quítalos antes');
  if (git(origen, 'status', '--porcelain', '--', CARPETA)) errores.push(`${CARPETA}/ tiene cambios sin guardar: solo se lleva lo que está en un commit`);
  const lista = prohibidas(palabras); if (!lista) errores.push(`Falta la lista de palabras prohibidas, o está vacía: ${palabras}`);
  const commit = r.commit = git(origen, 'rev-parse', 'HEAD'), nuestro = arbol(origen, commit, CARPETA), publico = arbol(clon, 'HEAD'); if (!nuestro.size) { errores.push(`No hay nada en ${CARPETA}/`); return r; }
  const dicho = /^Origen: ([0-9a-f]{40})$/m.exec(git(clon, 'log', '--format=%B'))?.[1], desde = [dicho, base].find(c => c && intenta(origen, 'cat-file', '-e', c + '^{commit}') !== null), antes = desde && arbol(origen, desde, CARPETA);
  // Todo lo que cada archivo ha sido aquí: así se sabe si en el público lo tocaron a mano, o si nunca fue nuestro
  const historia = new Map(); for (const l of crudo(origen, '-c', 'core.quotePath=false', 'log', '--format=', '--raw', '--no-abbrev', '--no-renames', '-m', commit, '--', CARPETA + '/').toString('utf8').split('\n')) { const m = /^:\S+ \S+ (\S+) (\S+) \S+\t(.*)$/.exec(l); if (m) { const f = m[3].slice(CARPETA.length + 1); historia.set(f, (historia.get(f) || new Set()).add(m[1]).add(m[2])); } }

  r.van = new Map(); const blobs = leeTodos(origen, [...new Set([...nuestro.values()].filter(x => /^100/.test(x.modo)).map(x => x.id))]);
  for (const [f, { id, modo }] of nuestro) {
    if (suyo(f)) { if (antes?.get(f)?.id !== id) avisos.push(`${f} es del público y no se toca, pero aquí ha cambiado${desde ? '' : ' o no sé desde cuándo'}. Míralo: git diff ${desde ? desde.slice(0, 9) + ' ' : ''}HEAD -- ${CARPETA}/${f}`); continue; }
    if (!/^100/.test(modo)) { errores.push(`${f}: no es un archivo normal`); continue; }
    const p = publico.get(f), b = blobs.get(id); if (lista) errores.push(...revisa(f, b, lista)); if (p?.id === id) continue;
    if (p && !historia.get(f)?.has(p.id)) avisos.push(`${f}: lo cambiaron allí. Al copiar se pierde ese cambio`);
    (p ? r.cambian : r.nuevos).push(f); r.van.set(f, b);
  }
  for (const [f, { id }] of publico) if (!nuestro.has(f) && !suyo(f)) { if (!historia.has(f)) avisos.push(`${f}: solo está en el público. Se queda`); else { r.borran.push(f); if (!historia.get(f).has(id)) avisos.push(`${f}: lo cambiaron allí, y aquí ya no existe. Se borra`); } }
  if (!r.van.size && !r.borran.length) return r;

  const leido = f => blobs.get(nuestro.get(f)?.id)?.toString('utf8') ?? '', v = r.version = leido('VERSION').trim(), tags = git(clon, 'tag').split('\n').filter(Boolean), entrada = leido('CHANGELOG.md').split(/^## /m).slice(1).find(x => x.split(/[\s,]/)[0] === v);
  if (!/^\d+\.\d+\.\d+$/.test(v)) errores.push(`VERSION tiene que ser un número como 0.2.0, y pone «${v}»`);
  else { if (tags.includes('v' + v)) errores.push(`La versión ${v} ya está publicada: sube el número en ${CARPETA}/VERSION`); if (!entrada?.split('\n').slice(1).join('').trim()) errores.push(`CHANGELOG.md no cuenta nada de la versión ${v}`); }
  const rama = intenta(clon, 'symbolic-ref', '--short', 'HEAD'), g = `git -C "${clon}"`, primera = !tags.length && !publico.has('VERSION') && v !== '0.1.0'; if (!rama) errores.push('El clon no está en ninguna rama: ponlo en main');
  r.comandos = [...(primera ? [`${g} tag -a v0.1.0 ${git(clon, 'rev-parse', 'HEAD')} -m "0.1.0"`] : []), `${g} add -A`, `${g} commit -m "${v}" -m "Origen: ${commit}"`, `${g} tag -a v${v} -m "${v}"`, `${g} push origin ${rama} ${primera ? 'v0.1.0 ' : ''}v${v}`]; return r;
}

function copia(r) {
  if (r.errores.length) throw new Error('No se copia nada: ' + r.errores[0]);
  const de = f => { const p = path.join(r.clon, f); for (let d = p; d !== r.clon && d.length > r.clon.length; d = path.dirname(d)) if (fs.lstatSync(d, { throwIfNoEntry: false })?.isSymbolicLink()) throw new Error(`${f}: en el clon hay un enlace en su sitio`); return p; };
  for (const f of [...r.borran, ...r.van.keys()]) de(f);
  for (const f of r.borran) { fs.rmSync(de(f)); for (let d = path.dirname(de(f)); d.length > r.clon.length && !fs.readdirSync(d).length; d = path.dirname(d)) fs.rmdirSync(d); }
  for (const [f, b] of r.van) { const p = de(f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, b); }
}

function main(a) {
  const mal = a.filter(x => x.startsWith('--') && x !== '--copiar'), [clon, ...mas] = a.filter(x => !x.startsWith('--'));
  if (mal.length || mas.length || !clon) { console.error(`${mal.length ? `No conozco ${mal.join(', ')}. ` : ''}Uso: node tools/publicar-tablero/publicar.js <carpeta de tu clon del repositorio público> [--copiar]`); return 1; }
  const r = examina({ origen: git(__dirname, 'rev-parse', '--show-toplevel'), clon: path.resolve(clon) }), di = (t, l) => l.length && console.log(`\n${t} (${l.length})\n${l.map(x => '  ' + x).join('\n')}`);
  di('Nuevos', r.nuevos); di('Cambian', r.cambian); di('Se borran', r.borran); di('OJO', r.avisos);
  if (r.errores.length) { console.error(`\nNO SE PUEDE PUBLICAR (${r.errores.length})\n${r.errores.map(x => '  ' + x).join('\n')}`); return 1; }
  if (!r.comandos.length) { console.log('\nEl repositorio público ya está al día.'); return 0; }
  if (!a.includes('--copiar')) { console.log(`\nNo he tocado nada. Para copiarlo a tu clon, la versión ${r.version}: la misma orden con --copiar`); return 0; }
  copia(r); console.log(`\nCopiado a tu clon, sin publicar nada. Mira antes los cambios:\n  git -C "${r.clon}" status\nY si todo está bien, uno a uno:\n${r.comandos.map(x => '  ' + x).join('\n')}`); return 0;
}
module.exports = { examina, copia, PROPIOS };
if (require.main === module) try { process.exitCode = main(process.argv.slice(2)); } catch (e) { console.error('ERROR: ' + (e.stderr?.toString().trim() || e.message)); process.exitCode = 1; }

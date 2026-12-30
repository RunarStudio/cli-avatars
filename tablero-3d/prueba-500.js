// Prueba de rendimiento, aparte de «node --test»:  node prueba-500.js
// 500 tareas inventadas en una carpeta temporal: cuánto tarda y ocupa el estado, y cuánto tarda «tarea.js lista». Los límites van en veces lo que tarda una calibración en este mismo equipo. Sale con 1 si algo empeora.
const fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');
const N = 500, VUELTAS = 3, LIMITE = { estado: 6, lista: 6, bytes: 2400 }; // hoy: 4, 3 y 1650
const mediana = l => [...l].sort((a, b) => a - b)[l.length >> 1];

// n tareas en dir, siempre las mismas: columnas, prioridades, preguntas, firmas, esperas y listas de pasos
function crea(dir, n, desde = 0) {
  fs.mkdirSync(dir, { recursive: true });
  for (let i = desde; i < desde + n; i++) {
    const s = ['active', 'active', 'waiting', 'parked', 'done'][i % 5], ia = ['Claude', 'Cursor', 'Grok'][i % 3];
    fs.writeFileSync(path.join(dir, `Tarea de ejemplo ${i}.md`), `---\ntype: task\nstatus: ${s}\ntoca: ${i % 5 === 1 ? ia : 'Me'}\npriority: ${['high', 'medium', 'low'][i % 3]}\nnext: Repasar la parte ${i} y dejarla lista\ndue: \ncreated: 2026-01-${String(i % 28 + 1).padStart(2, '0')}\nia: ${ia}\n${i % 9 === 1 ? 'pregunta: ¿Lo dejo así?\nrespuestas: Así | Otra\npregunta_de: ' + ia + '@2026-01-02T10:00\n' : ''}${i % 11 === 2 && i ? `espera: Tarea de ejemplo ${i - 1}\n` : ''}proyecto: Proyecto ${i % 6}\n---\n# Tarea de ejemplo ${i}\n\n${'Una línea de contexto inventada para que la nota pese lo normal.\n'.repeat(4)}\n- [x] Primer paso\n- [ ] Segundo paso\n- [ ] Tercer paso\n`);
  }
}

// En un proceso aparte, con todo en la carpeta temporal: el estado y la calibración, a turnos para que un pico del equipo les toque a los dos. La calibración toca los mismos archivos por tarea que el estado: en un disco lento suben los dos
function mide(dir) {
  const { state } = require('./server.js'), T = path.join(dir, 'tareas'), notas = fs.readdirSync(T), tarda = f => { const t = performance.now(); f(); return performance.now() - t; };
  const calibra = () => { const l = []; for (const n of notas) { const f = path.join(T, n); let b; for (let i = 0; i < 4; i++) b = fs.readFileSync(f, 'utf8'); for (let i = 0; i < 3; i++) try { fs.readdirSync(f + '.no'); } catch {} fs.statSync(f); fs.statSync(f); l.push({ n, l: b.split(/\r?\n/).map(x => x.replace(/^(\w+): *(.*)$/, '$2').normalize('NFD').toLowerCase()) }); } return JSON.stringify(l).length; };
  let bytes; const estado = [], base = []; for (let i = 0; i < 12; i++) { const c = tarda(calibra), e = tarda(() => { bytes = Buffer.byteLength(JSON.stringify(state())); }); if (i > 2) { base.push(c); estado.push(e); } }
  console.log(JSON.stringify({ base: mediana(base), estado: mediana(estado), bytes }));
}

function prueba() {
  const D = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'tablero-500-'))), T = path.join(D, 'tareas'), arg = ['--tasks', T, '--config', path.join(D, 'config.json')];
  const env = { ...process.env, HOME: D, USERPROFILE: D, APPDATA: D, LOCALAPPDATA: D, CLI_AVATARS_DATA_DIR: path.join(D, 'datos') }; delete env.TABLERO_TASKS_DIR; delete env.TABLERO_ORIGIN;
  const corre = a => { const t = performance.now(), r = spawnSync(process.execPath, a, { env, encoding: 'utf8', maxBuffer: 1 << 26 }); if (r.status !== 0) throw new Error(r.stderr || 'no arrancó: ' + a[0]); return { ms: performance.now() - t, sale: r.stdout }; };
  try {
    crea(T, N); fs.writeFileSync(arg[3], '{}'); const m = [], nada = [], lista = [];
    for (let i = 0; i < VUELTAS; i++) { m.push(JSON.parse(corre([__filename, '--mide', D, ...arg]).sale)); for (let k = 0; k < 3; k++) { nada.push(corre(['-e', '0']).ms); const l = corre([path.join(__dirname, 'tarea.js'), 'lista', ...arg]); lista.push(l.ms); if (!l.sale.includes('Tarea de ejemplo')) throw new Error('«tarea.js lista» no enseñó las tareas'); } }
    const veces = { estado: mediana(m.map(x => x.estado / x.base)), lista: mediana(lista) / mediana(nada), bytes: m[0].bytes / N }, u = x => x.toLocaleString('es', { maximumFractionDigits: 1 });
    console.log(`${N} tareas, ${VUELTAS} vueltas`);
    const filas = [['estado', `El estado tarda ${u(mediana(m.map(x => x.estado)))} ms`, 'veces la calibración'], ['lista', `«tarea.js lista» tarda ${u(mediana(lista))} ms`, 'veces arrancar Node'], ['bytes', `El estado ocupa ${u(m[0].bytes / 1024)} KB`, 'bytes por tarea']];
    let mal = 0; for (const [k, dice, en] of filas) { const no = veces[k] > LIMITE[k]; mal += no; console.log(`${no ? 'REGRESIÓN' : 'bien'}: ${dice}, ${u(veces[k])} ${en} (límite ${LIMITE[k]})`); }
    return mal ? 1 : 0;
  } finally { fs.rmSync(D, { recursive: true, force: true }); }
}
module.exports = { crea };
if (require.main === module) { if (process.argv[2] === '--mide') mide(process.argv[3]); else process.exitCode = prueba(); }

// node --test : qué archivos lee el tablero y cuáles no. Todo en una carpeta temporal, con un servidor propio.
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), { spawn } = require('child_process');
const D = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'tablero-'))), H = path.join(D, 'home'), K = path.join(H, 'notas'), W = path.join(H, 'web'), A = path.join(D, 'appdata');
const pon = (f, s = 'hola') => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); return f; };
process.env.HOME = process.env.USERPROFILE = H; process.env.APPDATA = A; fs.mkdirSync(K, { recursive: true }); fs.mkdirSync(W, { recursive: true });
const a = require('./archivos.js'), rs = a.raices([{ d: K, n: 'notas' }, { d: W, n: 'web' }]);
pon(path.join(W, 'docs/plan.md'), '# Plan\n<script>1</script>'); pon(path.join(W, 'src/pago.ts')); pon(path.join(W, 'dibujo.svg'), '<svg onload="x()"/>'); pon(path.join(W, 'foto.png'), Buffer.from([137, 80, 78, 71]));
pon(path.join(H, 'fuera.md'), 'SECRETO'); pon(path.join(D, 'web-vecina/a.md'), 'SECRETO'); pon(path.join(H, 'web2/a.md'), 'SECRETO');
pon(path.join(W, '.env.txt')); pon(path.join(W, '.git/config.txt')); pon(path.join(W, 'credentials.json')); pon(path.join(W, 'mis-secrets/a.txt')); pon(path.join(W, 'token.json')); pon(path.join(W, 'tokens.css')); pon(path.join(W, 'id_rsa')); pon(path.join(W, 'servidor.pem'));
pon(path.join(W, 'clave.md'), '-----BEGIN OPENSSH PRIVATE KEY-----\nx'); pon(path.join(W, 'binario.txt'), Buffer.from([65, 0, 66])); pon(path.join(W, 'enorme.log'), Buffer.alloc((1 << 20) + 1, 65)); fs.mkdirSync(path.join(W, 'carpeta.md'));
let enlaces = true; try { fs.symlinkSync(path.join(H, 'fuera.md'), path.join(W, 'enlace.md')); fs.symlinkSync(H, path.join(W, 'casa')); fs.symlinkSync(path.join(W, 'id_rsa'), path.join(W, 'llave.md')); fs.symlinkSync(path.join(W, 'docs/plan.md'), path.join(W, 'mismo.md')); } catch { enlaces = false; } // Windows sin permiso
const es = s => { const x = a.resuelve(s, rs); return x.estado === 'ok' ? 'ok' : x.por || x.estado; };
test.after(() => fs.rmSync(D, { recursive: true, force: true }));

test('lee lo que está dentro', () => { for (const s of ['docs/plan.md', 'src/pago.ts', 'dibujo.svg', 'foto.png', 'tokens.css', path.join(W, 'docs/plan.md'), 'docs/../src/pago.ts', '~/web/docs/plan.md']) ok.equal(es(s), 'ok', s); ok.equal(es('no-existe.md'), 'falta'); ok.equal(es('carpeta.md'), 'falta'); });
test('nada de fuera', () => { for (const s of ['../fuera.md', '../../web-vecina/a.md', '../web2/a.md', path.join(H, 'fuera.md'), '~/fuera.md', '/etc/hosts.txt', 'docs/../../fuera.md']) ok.equal(es(s), 'fuera', s); });
test('ni por un enlace', { skip: !enlaces }, () => { ok.equal(es('enlace.md'), 'fuera'); ok.equal(es('casa/fuera.md'), 'fuera'); ok.equal(es('llave.md'), 'privado'); ok.equal(es('mismo.md'), 'ok'); });
test('ni ocultos, claves u otros tipos', () => { for (const s of ['.env.txt', '.git/config.txt', 'credentials.json', 'mis-secrets/a.txt', 'token.json']) ok.equal(es(s), 'privado', s); for (const s of ['id_rsa', 'servidor.pem', 'docs/plan.md:otro.md', 'a|b.md', 'a\0.md']) ok.equal(es(s), 'tipo', s); });
test('el contenido también se mira', () => { const l = a.deTarea('clave.md binario.txt enorme.log', '', rs), code = i => { try { a.lee(l, l[i].id); } catch (e) { return e.code; } }; ok.deepEqual([0, 1, 2].map(code), [403, 415, 413]); });
test('carpetas que no valen', () => { pon(path.join(H, '.claude/worktrees/x/a.md')); pon(path.join(H, '.ssh/a.md')); const n = d => a.raices([{ d, n: '' }]).length; ok.deepEqual([H, D, path.parse(D).root, path.join(H, '.ssh'), path.join(H, '.claude'), 'web', path.join(H, '.claude/worktrees/x'), W].map(n), [0, 0, 0, 0, 0, 0, 1, 1]); });
test('citas', () => { const c = s => a.buscar(s).map(x => x.s);
  ok.deepEqual(c('Ver docs/pagos/SPEC.md, `src/pago.ts:42` y toma.png. ![[mi foto.png]] [plan](docs/plan%20b.md) `docs/mi plan.md` (ver notas.md).'), ['docs/pagos/SPEC.md', 'src/pago.ts', 'toma.png', 'mi foto.png', 'docs/mi plan.md', 'notas.md', 'docs/plan b.md']);
  ok.deepEqual(c('https://x.com/a/b.md www.x.com a.md.exe v1.2 `rm -rf`'), []); ok.deepEqual(c('C:\\demo\\a.txt'), ['C:\\demo\\a.txt']);
  ok.deepEqual(a.deTarea('Node.js y [[Una persona]]', '', rs), []); });

test('por la red: solo por tarea y elemento', async t => {
  pon(path.join(K, 'Una.md'), '---\ntype: task\nstatus: active\ntoca: Me\nchat: local_00000001-aaaa\n---\n# Una\nVer docs/plan.md, dibujo.svg, ../fuera.md y foto.png\n'); pon(path.join(K, 'Otra.md'), '---\ntype: task\n---\n# Otra\n');
  pon(path.join(A, 'Claude/claude-code-sessions/a/b/local_00000001-aaaa.json'), JSON.stringify({ sessionId: 'local_00000001-aaaa', cliSessionId: 's1', cwd: W, title: 'Web' }));
  const port = await require('./puerto-libre.js').libre(), s = spawn(process.execPath, [path.join(__dirname, 'server.js'), '--port', port, '--tasks', K, '--config', path.join(D, 'no.json')], { env: { ...process.env, HOME: H, USERPROFILE: H, APPDATA: A, LOCALAPPDATA: A }, stdio: 'pipe' }); t.after(() => s.kill());
  await new Promise((si, no) => { s.stdout.once('data', si); s.once('exit', no); });
  const pide = (u, host = 'localhost:' + port) => new Promise((si, no) => http.get({ port, host: '127.0.0.1', path: u, headers: { host } }, r => { let b = ''; r.on('data', d => b += d); r.on('end', () => si({ c: r.statusCode, h: r.headers, b })); }).on('error', no)), U = 'file=' + encodeURIComponent('Una.md');
  const st = await pide('/api/state'), una = JSON.parse(st.b).tasks.find(t => t.file === 'Una.md'), id = n => una.archivos.find(x => x.nombre === n).id;
  ok.deepEqual(una.archivos.map(x => x.estado), ['ok', 'ok', 'no', 'ok']); ok.ok(!st.b.includes('"q":'));
  const plan = await pide(`/api/archivo?${U}&id=${id('plan.md')}`); ok.equal(plan.c, 200); ok.match(JSON.parse(plan.b).texto, /# Plan/);
  ok.equal((await pide(`/api/archivo?${U}&id=${id('plan.md')}`, 'malo.example')).c, 403);
  ok.equal((await pide(`/api/archivo?file=Otra.md&id=${id('plan.md')}`)).c, 404);
  for (const ruta of ['/api/archivo', '/api/archivo/crudo']) { const f = await pide(`${ruta}?${U}&id=${id('fuera.md')}`); ok.equal(f.c, 403); ok.ok(!f.b.includes('SECRETO')); for (const i of ['../fuera.md', 'docs/plan.md', encodeURIComponent(path.join(H, 'fuera.md')), '']) ok.equal((await pide(`${ruta}?${U}&id=${i}`)).c, 404); }
  const svg = await pide(`/api/archivo/crudo?${U}&id=${id('dibujo.svg')}`); ok.match(svg.h['content-type'], /^text\/plain/); ok.match(svg.h['content-security-policy'], /sandbox/); ok.equal((await pide(`/api/archivo/crudo?${U}&id=${id('foto.png')}`)).h['content-type'], 'image/png');
  ok.equal((await pide('//')).c, 404); ok.equal((await pide('/archivos.js')).c, 404);
});

// node --test : la copia a un repositorio privado. Repos locales y visibilidad simulada. Sin red.
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const D = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'tablero-git-')));
// Git, sin la configuración de este PC. Antes del require: copia-git.js copia el entorno al cargar
process.env.GIT_CONFIG_NOSYSTEM = '1'; process.env.XDG_CONFIG_HOME = D; process.env.GIT_CONFIG_GLOBAL = path.join(D, 'gitconfig'); fs.writeFileSync(process.env.GIT_CONFIG_GLOBAL, '');
const copiaGit = require('./copia-git.js'), guardado = require('./guardado.js');
process.env.HOME = process.env.USERPROFILE = path.join(D, 'casa'); // el clon va en la carpeta personal: aquí, una de prueba
test.after(() => fs.rmSync(D, { recursive: true, force: true }));
const git = (cwd, ...a) => execFileSync('git', ['-c', 'user.email=demo@example.com', '-c', 'user.name=Demo', ...a], { cwd, encoding: 'utf8' });

function bare() {
  const b = fs.mkdtempSync(path.join(D, 'bare-'));
  git(b, 'init', '--bare');
  const tmp = fs.mkdtempSync(path.join(D, 'seed-'));
  git(tmp, 'init'); git(tmp, 'checkout', '-b', 'main');
  fs.writeFileSync(path.join(tmp, 'README.md'), 'trabajo\n');
  git(tmp, 'add', 'README.md'); git(tmp, 'commit', '-m', 'inicio');
  git(tmp, 'remote', 'add', 'origin', b); git(tmp, 'push', 'origin', 'main');
  git(b, 'symbolic-ref', 'HEAD', 'refs/heads/main');
  return b;
}
function tareas(nombre) {
  const T = path.join(D, nombre); fs.mkdirSync(T, { recursive: true });
  fs.writeFileSync(path.join(T, 'Una.md'), '---\ntype: task\nstatus: active\n---\n# Una\n');
  return T;
}
function monta(T, remoto, mas = {}) {
  const g = guardado({ tasksDir: T, configPath: path.join(D, path.basename(T) + '.json') });
  const c = copiaGit({ TASKS: T, guardado: g, repo: remoto, rama: 'tablero-notas', remoto, permiteLocal: true, confirma: async () => {}, ...mas });
  c.guardado = g;
  return c;
}

test('apagada si falta el repo o la rama', () => {
  const c = copiaGit({ TASKS: D, guardado: { dir: D }, repo: '', rama: '' });
  ok.deepEqual(c.estado(), { activa: false });
});

test('la URL solo admite GitHub por https o ssh, sin opciones ni claves', () => {
  ok.equal(copiaGit.leeRepo('https://github.com/OWNER/REPO.git').clave, 'owner/repo');
  ok.equal(copiaGit.leeRepo('git@github.com:OWNER/REPO.git').owner, 'OWNER');
  ok.equal(copiaGit.leeRepo('ssh://git@github.com/OWNER/REPO.git').repo, 'REPO');
  for (const u of ['-u', 'https://evil.example/OWNER/REPO.git', 'https://github.com/OWNER/REPO.git --upload-pack=x', 'https://user:secreto@github.com/OWNER/REPO.git', 'file:///tmp/x', 'https://github.com/OWNER/cli-avatars.git']) {
    const r = copiaGit.leeRepo(u);
    if (u.includes('cli-avatars')) ok.equal(r.repo, 'cli-avatars');
    else ok.equal(r, null);
  }
  ok.equal(copiaGit.ramaOk('main'), false); ok.equal(copiaGit.ramaOk('master'), false); ok.equal(copiaGit.ramaOk('-x'), false); ok.equal(copiaGit.ramaOk('tablero-notas'), true);
});

test('sube archivos sueltos a una rama huérfana y no toca otro clon', async () => {
  const remoto = bare(), T = tareas('tareas-a');
  fs.mkdirSync(path.join(T, 'adjuntos')); fs.writeFileSync(path.join(T, 'adjuntos', 'nota.md'), '# aparte\n');
  fs.writeFileSync(path.join(T, 'adjuntos', 'foto.png'), 'no');
  const otro = path.join(D, 'otro-clon'); git(D, 'clone', remoto, otro);
  const antes = git(otro, 'status', '--porcelain') + git(otro, 'rev-parse', 'HEAD') + git(otro, 'branch', '--show-current');
  let cuando = new Date('2026-03-01T10:00:00');
  const c = monta(T, remoto, { ahora: () => cuando });
  const priv = path.join(c.guardado.dir, 'privadas'); fs.mkdirSync(priv, { recursive: true }); fs.writeFileSync(path.join(priv, 'Una.txt'), 'secreto-inventado');
  await c.haz();
  ok.equal(c.estado().error, '');
  ok.equal(c.estado().notasPrivadas, false);
  const rama = git(remoto, 'rev-parse', 'tablero-notas').trim();
  ok.ok(rama);
  const lista = git(remoto, 'ls-tree', '-r', '--name-only', 'tablero-notas');
  ok.match(lista, /Una\.md/); ok.match(lista, /adjuntos\/nota\.md/); ok.match(lista, /TABLERO-COPIA/);
  ok.doesNotMatch(lista, /foto\.png/); ok.doesNotMatch(lista, /secreto-inventado/);
  ok.equal(git(remoto, 'rev-parse', 'main').trim() === rama, false);
  ok.equal(git(otro, 'status', '--porcelain') + git(otro, 'rev-parse', 'HEAD') + git(otro, 'branch', '--show-current'), antes);
  const otra = git(remoto, 'rev-parse', 'tablero-notas').trim();
  await c.haz();
  ok.equal(git(remoto, 'rev-parse', 'tablero-notas').trim(), otra);
  fs.writeFileSync(path.join(T, 'Una.md'), '---\ntype: task\nstatus: done\n---\n# Una\n');
  await c.haz();
  ok.equal(git(remoto, 'rev-parse', 'tablero-notas').trim(), otra);
  cuando = new Date('2026-03-02T10:00:00');
  await c.haz();
  ok.notEqual(git(remoto, 'rev-parse', 'tablero-notas').trim(), otra);
  ok.equal(git(remoto, 'merge-base', '--is-ancestor', otra, 'tablero-notas').trim(), '');
  ok.throws(() => git(c.dir(), 'rev-parse', '--verify', 'refs/remotes/origin/main'));
  ok.equal(fs.existsSync(path.join(c.dir(), 'README.md')), false);
  ok.equal(path.relative(T, c.dir()).startsWith('..'), true);
});

test('no pisa una rama que ya existía y no creó esta copia', async () => {
  const remoto = bare(), T = tareas('tareas-b');
  const tmp = fs.mkdtempSync(path.join(D, 'ajena-'));
  git(tmp, 'clone', remoto, '.'); git(tmp, 'checkout', '-b', 'tablero-notas');
  fs.writeFileSync(path.join(tmp, 'mia.txt'), 'no tocar\n'); git(tmp, 'add', 'mia.txt'); git(tmp, 'commit', '-m', 'ajena'); git(tmp, 'push', 'origin', 'tablero-notas');
  const antes = git(remoto, 'rev-parse', 'tablero-notas').trim();
  const c = monta(T, remoto);
  await c.haz();
  ok.match(c.estado().error, /no la creó/);
  ok.equal(git(remoto, 'rev-parse', 'tablero-notas').trim(), antes);
});

test('si no se confirma que es privado, o es público, no sube', async () => {
  const T = tareas('tareas-c'), g = guardado({ tasksDir: T, configPath: path.join(D, 'c.json') });
  const publico = copiaGit({ TASKS: T, guardado: g, repo: 'https://github.com/OWNER/REPO.git', rama: 'tablero-notas', confirma: async () => { throw new Error('El repositorio de la copia no es privado. No he subido nada.'); } });
  await publico.haz();
  ok.match(publico.estado().error, /no es privado/);
  ok.equal(fs.existsSync(path.join(g.dir, 'copia-git', '.git')), false);
  const duda = copiaGit({ TASKS: T, guardado: g, repo: 'https://github.com/OWNER/REPO.git', rama: 'tablero-notas', confirma: async () => { throw new Error('No he podido confirmar que el repositorio sea privado. No he subido nada.'); } });
  await duda.haz();
  ok.match(duda.estado().error, /confirmar/);
});

test('un archivo grande no se sube, y el error no lleva claves', async () => {
  const remoto = bare(), T = tareas('tareas-d');
  fs.writeFileSync(path.join(T, 'Una.md'), 'x'.repeat(100));
  const c = monta(T, remoto, { tope: 20 });
  await c.haz();
  ok.match(c.estado().error, /demasiado grande/);
  ok.doesNotMatch(c.estado().error, /ghp_|github_pat_|secreto/);
  ok.doesNotMatch(fs.readFileSync(path.join(__dirname, 'copia-git.js'), 'utf8'), /push --force|push -f/);
});

test('rechaza el mismo remoto que el tablero y un repositorio cli-avatars', async () => {
  const T = tareas('tareas-e'), g = guardado({ tasksDir: T, configPath: path.join(D, 'e.json') });
  const mismo = copiaGit({ TASKS: T, guardado: g, repo: 'https://github.com/OWNER/cli-avatars.git', rama: 'tablero-notas', confirma: async () => {} });
  await mismo.haz();
  ok.match(mismo.estado().error, /cli-avatars/);
  const otroNombre = copiaGit({ TASKS: T, guardado: g, repo: 'https://github.com/OWNER/cli-avatars-3d.git', rama: 'tablero-notas', confirma: async () => { throw new Error('no debería llegar'); } });
  await otroNombre.haz();
  ok.match(otroNombre.estado().error, /cli-avatars/);
  const app = fs.mkdtempSync(path.join(D, 'app-'));
  git(app, 'init'); git(app, 'remote', 'add', 'origin', 'https://github.com/OWNER/REPO.git');
  const propio = copiaGit({ TASKS: T, guardado: g, repo: 'https://github.com/OWNER/REPO.git', rama: 'tablero-notas', appDir: app, confirma: async () => { throw new Error('no debería llegar'); } });
  await propio.haz();
  ok.match(propio.estado().error, /mismo repositorio/);
});

test('no sube a la rama por defecto aunque no se llame main', async () => {
  const remoto = bare();
  git(remoto, 'branch', '-m', 'main', 'trunk');
  git(remoto, 'symbolic-ref', 'HEAD', 'refs/heads/trunk');
  const T = tareas('tareas-f');
  const c = copiaGit({ TASKS: T, guardado: guardado({ tasksDir: T, configPath: path.join(D, 'f.json') }), repo: remoto, rama: 'trunk', remoto, permiteLocal: true, confirma: async () => {} });
  await c.haz();
  ok.match(c.estado().error, /rama principal|no vale/);
  ok.throws(() => git(remoto, 'rev-parse', 'tablero-notas'));
});

test('si no puede leer la rama principal, no sube', async () => {
  const T = tareas('tareas-g');
  const c = monta(T, path.join(D, 'no-esta.git'));
  await c.haz();
  ok.match(c.estado().error, /rama principal|traer|mirar|preparar/);
});

test('no sube una copia vacía ni si desaparecen de golpe la mayoría de las notas', async () => {
  const remoto = bare(), T = tareas('tareas-h');
  for (const n of ['Dos', 'Tres', 'Cuatro']) fs.writeFileSync(path.join(T, n + '.md'), '# ' + n + '\n');
  let cuando = new Date('2026-04-01T10:00:00');
  const c = monta(T, remoto, { ahora: () => cuando });
  await c.haz();
  ok.equal(c.estado().error, '');
  const antes = git(remoto, 'rev-parse', 'tablero-notas').trim();
  for (const n of ['Dos', 'Tres', 'Cuatro']) fs.rmSync(path.join(T, n + '.md'));
  cuando = new Date('2026-04-02T10:00:00');
  await c.haz();
  ok.match(c.estado().error, /mayoría/);
  ok.equal(git(remoto, 'rev-parse', 'tablero-notas').trim(), antes);
  fs.rmSync(path.join(T, 'Una.md'));
  cuando = new Date('2026-04-03T10:00:00');
  await c.haz();
  ok.match(c.estado().error, /No hay notas|mayoría/);
  ok.equal(git(remoto, 'rev-parse', 'tablero-notas').trim(), antes);
});

test('si la primera subida o una posterior falla, el siguiente intento termina', async () => {
  const remoto = bare(), T = tareas('tareas-i');
  const hook = path.join(remoto, 'hooks', 'pre-receive');
  fs.writeFileSync(hook, '#!/bin/sh\nexit 1\n'); fs.chmodSync(hook, 0o755);
  let cuando = new Date('2026-05-01T10:00:00');
  const c = monta(T, remoto, { ahora: () => cuando });
  await c.haz();
  ok.match(c.estado().error, /subir/);
  ok.throws(() => git(remoto, 'rev-parse', 'tablero-notas'));
  fs.rmSync(hook);
  await c.haz();
  ok.equal(c.estado().error, '');
  const uno = git(remoto, 'rev-parse', 'tablero-notas').trim();
  fs.writeFileSync(hook, '#!/bin/sh\nexit 1\n'); fs.chmodSync(hook, 0o755);
  fs.writeFileSync(path.join(T, 'Una.md'), '---\ntype: task\nstatus: done\n---\n# Una\n');
  cuando = new Date('2026-05-02T10:00:00');
  await c.haz();
  ok.match(c.estado().error, /subir/);
  ok.equal(git(remoto, 'rev-parse', 'tablero-notas').trim(), uno);
  fs.rmSync(hook);
  await c.haz();
  ok.equal(c.estado().error, '');
  ok.notEqual(git(remoto, 'rev-parse', 'tablero-notas').trim(), uno);
  ok.equal(git(remoto, 'merge-base', '--is-ancestor', uno, 'tablero-notas').trim(), '');
});

test('mira todas las direcciones de subida y guarda la última hora', async () => {
  const remoto = bare(), T = tareas('tareas-j');
  let cuando = new Date('2026-06-01T10:00:00');
  const c = monta(T, remoto, { ahora: () => cuando });
  await c.haz();
  ok.equal(c.estado().error, '');
  const cuandoSubio = c.estado().ultima;
  ok.ok(cuandoSubio);
  const otra = monta(T, remoto, { ahora: () => cuando });
  ok.equal(otra.estado().ultima, cuandoSubio);
  const ajeno = path.join(D, 'otro-destino.git'); git(D, 'init', '--bare', ajeno);
  git(c.dir(), 'remote', 'set-url', '--add', '--push', 'origin', remoto);
  git(c.dir(), 'remote', 'set-url', '--add', '--push', 'origin', ajeno);
  fs.writeFileSync(path.join(T, 'Una.md'), '---\ntype: task\nstatus: done\n---\n# Una\n');
  cuando = new Date('2026-06-02T10:00:00');
  await c.haz();
  ok.match(c.estado().error, /dirección de subida/);
  ok.throws(() => git(ajeno, 'rev-parse', 'tablero-notas'));
});

test('el clon no entra en otro repositorio, ignora ganchos y no va en las otras copias', async () => {
  const remoto = bare(), T = tareas('tareas-k');
  fs.writeFileSync(path.join(remoto, 'hooks', 'pre-receive'), '#!/bin/sh\nexit 0\n');
  const vault = fs.mkdtempSync(path.join(D, 'vault-')); git(vault, 'init');
  const g = guardado({ tasksDir: T, configPath: path.join(D, 'k.json'), respaldoDir: vault });
  const c = copiaGit({ TASKS: T, guardado: g, repo: remoto, rama: 'tablero-notas', remoto, permiteLocal: true, confirma: async () => {} });
  await c.haz();
  ok.equal(c.estado().error, '');
  ok.equal(path.relative(vault, c.dir()).startsWith('..') || path.isAbsolute(path.relative(vault, c.dir())), true);
  ok.equal(git(c.dir(), 'config', '--get', 'commit.gpgsign').trim(), 'false');
  ok.equal(git(c.dir(), 'config', '--get', 'core.autocrlf').trim(), 'false');
  fs.writeFileSync(path.join(c.dir(), '.git', 'hooks', 'pre-commit'), '#!/bin/sh\necho gancho\nexit 1\n');
  fs.chmodSync(path.join(c.dir(), '.git', 'hooks', 'pre-commit'), 0o755);
  fs.writeFileSync(path.join(T, 'Una.md'), '---\ntype: task\nstatus: done\n---\n# Una\n');
  const otra = copiaGit({ TASKS: T, guardado: g, repo: remoto, rama: 'tablero-notas', remoto, permiteLocal: true, confirma: async () => {}, ahora: () => new Date('2026-07-02T10:00:00') });
  await otra.haz();
  ok.equal(otra.estado().error, '');
  const copias = require('./copias.js')({ TASKS: T, guardado: g });
  copias.haz();
  const zip = fs.readdirSync(path.join(g.dir, 'copias')).find(f => f.endsWith('.zip'));
  ok.ok(zip);
  ok.doesNotMatch(fs.readFileSync(path.join(g.dir, 'copias', zip)).toString('latin1'), /TABLERO-COPIA/);
  fs.rmSync(c.dir(), { recursive: true, force: true });
});

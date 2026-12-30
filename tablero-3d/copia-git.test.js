// node --test : la copia a un repositorio privado. Repos locales y visibilidad simulada. Sin red.
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const copiaGit = require('./copia-git.js'), guardado = require('./guardado.js');
const D = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'tablero-git-')));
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

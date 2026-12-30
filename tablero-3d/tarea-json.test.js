// node --test : lo que dice «tarea.js». Sin --json, letra por letra lo de siempre (SALIDA se sacó de la versión de antes de --json); con él, un objeto y nada más.
const test = require('node:test'), ok = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');
const D = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'tablero-'))); test.after(() => fs.rmSync(D, { recursive: true, force: true }));
// [orden, código, salida, errores], una detrás de otra sobre las mismas notas
const SALIDA = [
  [["lista"],0,"Contestada | active | toca: Me | medium | sin IA | Algo\nEn equipo | active | toca: Me | medium | IA: Claude desde <HORA> | equipo: Cursor | Algo\nEspera | active | toca: Me | medium | sin IA | espera a: «Vieja» | Algo\nNombre de ahora | active | toca: Me | medium | sin IA | Algo\nRepetida dos | active | toca: Me | medium | sin IA | Algo\nRepetida uno | active | toca: Me | medium | sin IA | Algo\nSin poner | active | toca: Me | medium | IA: Grok desde undefined | Algo\nVieja | active | toca: Me | medium | sin IA | Algo\n",""],
  [["lista","Claude"],0,"Contestada | active | toca: Me | medium | sin IA | Algo\nEn equipo | active | toca: Me | medium | IA: Claude desde <HORA> | equipo: Cursor | Algo\nEspera | active | toca: Me | medium | sin IA | espera a: «Vieja» | Algo\nNombre de ahora | active | toca: Me | medium | sin IA | Algo\nRepetida dos | active | toca: Me | medium | sin IA | Algo\nRepetida uno | active | toca: Me | medium | sin IA | Algo\nSin poner | active | toca: Me | medium | IA: Grok desde undefined | Algo\nVieja | active | toca: Me | medium | sin IA | Algo\n",""],
  [["lista","Pepe"],0,"Contestada | active | toca: Me | medium | sin IA | Algo\nEn equipo | active | toca: Me | medium | IA: Claude desde <HORA> | equipo: Cursor | Algo\nEspera | active | toca: Me | medium | sin IA | espera a: «Vieja» | Algo\nNombre de ahora | active | toca: Me | medium | sin IA | Algo\nRepetida dos | active | toca: Me | medium | sin IA | Algo\nRepetida uno | active | toca: Me | medium | sin IA | Algo\nSin poner | active | toca: Me | medium | IA: Grok desde undefined | Algo\nVieja | active | toca: Me | medium | sin IA | Algo\n","No conozco a «Pepe»: tu lectura no queda apuntada. Usa Claude, Cursor, Grok.\n"],
  [["nueva","Claude","Añadir «ñ» y \"comillas\"","--next","Primer paso","--criterio","Que se lea","--priority","high"],0,"creada: Añadir «ñ» y comillas.md\n",""],
  [["nueva","Claude","Añadir «ñ» y  comillas"],1,"","ERROR: Ya hay una tarea con ese nombre\n"],
  [["nueva","Cursor","Correr","--permanente","--repite","times_per_week","--times-per-week","3"],0,"creada: Correr.md\n",""],
  [["nueva","Grok","Dirigida","--bot","Nombre inventado","--puente","Claude"],0,"creada: Dirigida.md\n",""],
  [["lista"],0,"Añadir «ñ» y comillas | active | toca: Claude | high | IA: Claude desde <HORA> | Primer paso\nContestada | active | toca: Me | medium | sin IA | Algo\nCorrer | active | toca: Cursor | medium | IA: Cursor desde <HORA> | permanente: 3×/sem · 0/3 esta semana · racha 0 · 0 veces\nDirigida | active | toca: Grok | medium | IA: Grok · Nombre inventado desde <HORA>, dirige a Claude\nEn equipo | active | toca: Me | medium | IA: Claude desde <HORA> | equipo: Cursor | Algo\nEspera | active | toca: Me | medium | sin IA | espera a: «Vieja» | Algo\nNombre de ahora | active | toca: Me | medium | sin IA | Algo\nRepetida dos | active | toca: Me | medium | sin IA | Algo\nRepetida uno | active | toca: Me | medium | sin IA | Algo\nSin poner | active | toca: Me | medium | IA: Grok desde undefined | Algo\nVieja | active | toca: Me | medium | sin IA | Algo\n",""],
  [["lista","Cursor"],0,"Añadir «ñ» y comillas | active | toca: Claude | high | IA: Claude desde <HORA> | Primer paso\nContestada | active | toca: Me | medium | sin IA | Algo\nCorrer | active | toca: Cursor | medium | IA: Cursor desde <HORA> | permanente: 3×/sem · 0/3 esta semana · racha 0 · 0 veces\nDirigida | active | toca: Grok | medium | IA: Grok · Nombre inventado desde <HORA>, dirige a Claude\nEn equipo | active | toca: Me | medium | IA: Claude desde <HORA> | equipo: Cursor | Algo\nEspera | active | toca: Me | medium | sin IA | espera a: «Vieja» | Algo\nNombre de ahora | active | toca: Me | medium | sin IA | Algo\nRepetida dos | active | toca: Me | medium | sin IA | Algo\nRepetida uno | active | toca: Me | medium | sin IA | Algo\nSin poner | active | toca: Me | medium | IA: Grok desde undefined | Algo\nVieja | active | toca: Me | medium | sin IA | Algo\nTE ESPERA UNA RESPUESTA en «Contestada»: node tarea.js respuestas Cursor \"Contestada\"\n",""],
  [["empezar","Claude","Vieja"],0,"firmada: Vieja\n",""],
  [["empezar","Claude","Nombre de antes"],0,"«Nombre de antes» se llama ahora «Nombre de ahora»: <D>/tareas/Nombre de ahora.md\nfirmada: Nombre de ahora\n",""],
  [["empezar","Claude","nombre"],0,"firmada: Nombre de ahora\n",""],
  [["empezar","Claude","Rep"],1,"","ERROR: hay varias: Repetida dos | Repetida uno\n"],
  [["empezar","Claude","No existe"],1,"","ERROR: no existe «No existe». Mira la lista o usa \"nueva\".\n"],
  [["empezar","Claude","Borrada"],1,"","ERROR: «Borrada» está en la papelera del tablero: la eliminó Me. No la crees otra vez; si hace falta, pregúntale.\n"],
  [["empezar","Claude","Rota"],1,"","ERROR: «Rota»: La cabecera de la nota no se lee bien (línea 3). La cabecera no se cierra: falta «---» debajo, en su propia línea\n"],
  [["empezar","Claude","Espera"],0,"OJO: «Espera» espera a «Vieja» (la lleva Claude), sin terminar. Firmas igual, pero haz solo lo que no dependa de eso, o pregunta a Me.\nfirmada: Espera\n",""],
  [["empezar","Cursor","Vieja"],1,"","ERROR: la tiene Claude desde <HORA>. Pregunta a Me: puede añadirte al equipo desde el tablero.\n"],
  [["empezar","Pepe","Vieja"],1,"","ERROR: la IA debe ser Claude, Cursor, Grok\n"],
  [["empezar","Claude"],1,"","ERROR: falta el título\n"],
  [["empezar","Claude","Vieja","--puente","Claude"],1,"","ERROR: --puente es para un Grok que dirige a Claude: --puente Claude\n"],
  [["soltar","Claude","Vieja","--status","waiting","--toca","Me","--next","Mirar esto"],0,"soltada: Vieja\n",""],
  [["soltar","Claude","Vieja","--status","raro"],1,"","ERROR: Valor no válido para status\n"],
  [["soltar","Claude","Vieja","--prueba","--toca","Me"],0,"soltada: Vieja\n",""],
  [["empezar","Cursor","En equipo","--next","A medias"],0,"firmada en equipo: En equipo\n",""],
  [["soltar","Cursor","En equipo","--nota","Lo mío está"],0,"soltada: En equipo\n",""],
  [["soltar","Claude","Correr","--status","done"],1,"","ERROR: una tarea permanente no pasa a «Hecho»: usa node tarea.js hecha Claude \"Correr\"\n"],
  [["preguntar","Claude","Vieja","¿Qué color?","--recomendada","Azul","--otras","Rojo | Verde"],0,"pregunta en: Vieja\nSi te contesta desde el móvil, la respuesta te espera aquí: node tarea.js respuestas Claude \"Vieja\"\n",""],
  [["preguntar","Cursor","Vieja","¿Otra?"],1,"","ERROR: ya hay una pregunta sin contestar de Claude: «¿Qué color?»\n"],
  [["preguntar","Claude","Vieja"],1,"","ERROR: escribe la pregunta detrás del título, en 600 caracteres como mucho\n"],
  [["respuestas","Cursor"],0,"«Contestada» · <D>/tareas/Contestada.md\nPregunta de Cursor: «¿Una?»\nRespuesta de Me, 2023-11-14 22:13, para Cursor: Sí, ésa\nMensaje de Me, 2023-11-14 22:13, para Cursor: Otra cosa\nVan en orden: si dos se contradicen, vale la última.\nRecogido: el tablero ya lo dice y no volverá a salir.\n",""],
  [["respuestas","Claude","Vieja"],0,"No hay respuestas esperando a Claude.\n",""],
  [["respuestas","Cursor","Contestada"],0,"No hay respuestas esperando a Cursor.\n",""],
  [["respuestas","Cursor"],0,"No hay respuestas esperando a Cursor.\n",""],
  [["respuestas","Grok","Contestada"],0,"TE ESPERA UNA RESPUESTA en «Contestada» (para «Bot Uno»): node tarea.js respuestas Grok \"Contestada\" --bot \"Bot Uno\"\n",""],
  [["respuestas","Grok","--bot","Bot Uno"],0,"«Contestada» · <D>/tareas/Contestada.md\nPregunta de Bot Uno: «¿Dos?»\nRespuesta de Me, 2023-11-14 22:13, para Bot Uno: No\nRecogido: el tablero ya lo dice y no volverá a salir.\n",""],
  [["permanente","Claude","Correr","--repite","weekdays","--weekdays","1,2,3,4,5,6,7"],0,"permanente: Correr\npermanente: L · M · X · J · V · S · D · Hoy · racha 0 · 0 veces\n",""],
  [["permanente","Claude","Correr"],1,"","ERROR: indica --repite weekdays, times_per_week o every_n_days\n"],
  [["hecha","Claude","Correr","--nota","5 km"],0,"hecha esta vez: Correr\npróxima: <DIA> · racha 1 · 1 veces\n",""],
  [["hecha","Claude","Vieja"],1,"","ERROR: Esta tarea no es permanente\n"],
  [["permanente","Claude","Correr","--quita"],0,"ya no es permanente: Correr\n",""],
  [["soltar","Claude","Vieja","--status","done","--nota","Probado en el móvil"],0,"soltada: Vieja\n",""],
  [["lista","Claude"],0,"Añadir «ñ» y comillas | active | toca: Claude | high | IA: Claude desde <HORA> | Primer paso\nContestada | active | toca: Me | medium | sin IA | Algo\nCorrer | active | toca: Cursor | medium | IA: Cursor desde <HORA>\nDirigida | active | toca: Grok | medium | IA: Grok · Nombre inventado desde <HORA>, dirige a Claude\nEn equipo | active | toca: Me | medium | IA: Claude desde <HORA> | equipo: Cursor | A medias\nEspera | active | toca: Claude | medium | IA: Claude desde <HORA> | Algo\nNombre de ahora | active | toca: Claude | medium | IA: Claude desde <HORA> | Algo\nRepetida dos | active | toca: Me | medium | sin IA | Algo\nRepetida uno | active | toca: Me | medium | sin IA | Algo\nSin poner | active | toca: Me | medium | IA: Grok desde undefined | Algo\n",""],
];
const hoy = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
function monta(n) {
  const C = path.join(D, n), T = path.join(C, 'tareas'), arg = ['--tasks', T, '--config', path.join(C, 'config.json')]; fs.mkdirSync(T, { recursive: true }); fs.writeFileSync(arg[3], '{}');
  const env = { ...process.env, TZ: 'UTC', HOME: C, USERPROFILE: C, APPDATA: C, LOCALAPPDATA: C, CLI_AVATARS_DATA_DIR: C }, js = (...a) => spawnSync(process.execPath, a, { env, encoding: 'utf8' });
  const nota = (t, mas = '') => fs.writeFileSync(path.join(T, t + '.md'), `---\ntype: task\nstatus: active\ntoca: Me\npriority: medium\nnext: Algo\n${mas}---\n# ${t}\n`), e = (id, ia, bot, q, s, t) => ({ id: id.repeat(8), ia, para: ia, l: bot || ia, bot, q, ...(q && { de: bot || ia }), s, t });
  nota('Vieja'); nota('Nombre de ahora', 'antes: Nombre de antes\n'); nota('Repetida uno'); nota('Repetida dos'); nota('Espera', 'espera: ["[[Vieja]]"]\n'); nota('En equipo', `ia: Claude\nia_desde: ${hoy()}\nequipo: Cursor\n`); nota('Sin poner', 'ia: Grok\n');
  nota('Contestada', 'entregas: ' + JSON.stringify(JSON.stringify([e('a', 'Cursor', '', '¿Una?', 'Sí, ésa', 17e11), e('b', 'Cursor', '', '', 'Otra cosa', 17e11 + 1), e('c', 'Grok', 'Bot Uno', '¿Dos?', 'No', 17e11)])) + '\n');
  fs.writeFileSync(path.join(T, 'Rota.md'), '---\ntype: task\nstatus: active\n# x\n');
  const r = js('-e', `process.argv.push(...${JSON.stringify(arg)}); const s = require(${JSON.stringify(path.join(__dirname, 'server.js'))}); s.create({ title: 'Borrada' }); s.papelera.elimina({ file: 'Borrada.md' })`); ok.equal(r.status, 0, r.stderr);
  const limpia = s => s.replaceAll(C, '<D>').replace(/\\(?=tareas|[^\\]+\.md)/g, '/').replace(/\d{4}-\d\d-\d\dT\d\d:\d\d/g, '<HORA>').replace(/\d{4}-\d\d-\d\d(?! \d\d:)/g, '<DIA>');
  return { T, corre: (...a) => { const r = js(path.join(__dirname, 'tarea.js'), ...a, ...arg); return [r.status, limpia(r.stdout), limpia(r.stderr)]; } };
}
test('sin --json, letra por letra como siempre', () => { const { corre } = monta('texto'); for (const [a, ...sale] of SALIDA) ok.deepEqual(corre(...a), sale, a.join(' ')); });
test('con --json, lo mismo hecho y un solo objeto, también si hay un error', () => {
  const { corre } = monta('json');
  for (const [a, codigo, , mal] of SALIDA) {
    const [c, o, e] = corre('--json', ...a), j = JSON.parse(o); ok.equal(o.trim().split('\n').length, 1); ok.equal(e, ''); ok.equal(c, codigo, a.join(' ')); ok.equal(j.ok, !codigo); ok.equal(j.orden, a[0]);
    if (codigo) ok.equal(`ERROR: ${j.error}\n`, mal); else if (!['lista', 'respuestas'].includes(a[0])) { ok.match(j.tarea.id, /^\w{8}$/); ok.equal(j.tarea.file, j.tarea.title + '.md'); }
  }
});
test('qué lleva cada una', () => {
  const { T, corre } = monta('campos'), j = (...a) => JSON.parse(corre(...a, '--json')[1]), una = (r, t) => r.tareas.find(x => x.title === t);
  let r = j('lista', 'Cursor'); ok.deepEqual(una(r, 'Espera'), { id: '', title: 'Espera', file: 'Espera.md', status: 'active', toca: 'Me', priority: 'medium', next: 'Algo', ia: '', ia_bot: '', ia_desde: '', puente: '', equipo: [], espera: ['Vieja'], en_circulo: false, permanente: null });
  ok.deepEqual(una(r, 'En equipo').equipo, [{ ia: 'Cursor', puente: '' }]); ok.deepEqual(r.te_esperan, [{ id: '', title: 'Contestada', file: 'Contestada.md', bot: '' }]);
  ok.match(j('lista', 'Pepe').avisos[0], /No conozco a «Pepe»/); ok.match(j('empezar', 'Claude', 'Nombre de antes').avisos[0], /se llama ahora «Nombre de ahora»/); ok.match(j('empezar', 'Claude', 'Espera').avisos[0], /^OJO/);
  r = j('nueva', 'Cursor', 'Correr', '--permanente', '--weekdays', '1,2,3,4,5,6,7'); ok.equal(r.tarea.permanente.veces, 0); ok.equal(j('hecha', 'Cursor', 'id:' + r.tarea.id).tarea.permanente.veces, 1);
  r = j('respuestas', 'Cursor'); ok.deepEqual(r.respuestas.map(x => [x.title, x.pregunta, x.para, x.respuesta, x.hora]), [['Contestada', '¿Una?', 'Cursor', 'Sí, ésa', '<HORA>'], ['Contestada', '', 'Cursor', 'Otra cosa', '<HORA>']]); ok.deepEqual(j('respuestas', 'Cursor').respuestas, []);
  fs.rmSync(T, { recursive: true }); ok.deepEqual(j('lista').tareas, []); ok.equal(j().ok, false);
});
test('la nota privada no sale nunca', () => {
  const { T, corre } = monta('privada'), s = 'secreto-inventado', d = path.join(path.dirname(T), '.respaldo'), casa = path.join(d, fs.readdirSync(d)[0], 'privadas'); fs.mkdirSync(casa); fs.writeFileSync(path.join(casa, 'Vieja.txt'), s);
  for (const a of [['lista'], ['empezar', 'Claude', 'Vieja'], ['soltar', 'Claude', 'Vieja']]) ok.ok(!corre(...a, '--json')[1].includes(s));
});

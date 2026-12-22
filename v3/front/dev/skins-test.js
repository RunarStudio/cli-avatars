/** Casos buenos y rotos contra el skins.js real. La red es de mentira, salvo los tres paquetes de v3/skins. */
import { checkContrast, createSkins, pickSkin, pose, readPrefs, resolveParams, validateSkin, validateTokens } from '../skins.js';

const PACKS = ['clean', 'signal_deck', 'paper_town'];
const realFetch = window.fetch.bind(window);
const pack = (id, file) => realFetch(`../../skins/${id}/${file}`).then((r) => r.json());
const [clean, deck, paper] = await Promise.all(PACKS.map(async (id) => ({ skin: await pack(id, 'skin.json'), tokens: await pack(id, 'tokens.json') })));
const copy = (value, edit) => { const next = structuredClone(value); edit(next); return next; };

const root = document.documentElement;
const color = (name) => getComputedStyle(root).getPropertyValue(name).trim();
const pause = (ms) => new Promise((done) => { setTimeout(done, ms); });
/** Espera a que las figuras tengan su PNG; si no llega en 3 s, la prueba lo dirá. */
const dressed = async (...all) => { for (let left = 60; left && !all.every((m) => m.sprite()); left -= 1) await pause(50); };
const errors = [];
window.addEventListener('error', (event) => errors.push(event.message));
window.addEventListener('unhandledrejection', (event) => errors.push(String(event.reason)));

const files = new Map(); // respuestas por ruta: función o contenido
window.fetch = async (url, { signal } = {}) => {
  const found = files.get(url);
  return typeof found === 'function' ? found(signal) : new Response(found ?? 'no existe', { status: found === undefined ? 404 : 200 });
};
const sheet = (width = 128, height = 160) => new Promise((done) => { Object.assign(document.createElement('canvas'), { width, height }).toBlob(done, 'image/png'); });
const png = await sheet();
const later = (body, ms) => async () => { await pause(ms); return new Response(body); };
const hung = (signal) => new Promise((_, no) => { signal.addEventListener('abort', () => no(signal.reason)); });

let count = 0;
/** Un motor con sus paquetes `[skin, tokens, png]`, sus preferencias y un bot. */
function mount(packs, saved = {}, { list, blocked } = {}) {
  const base = `prueba${count += 1}/`;
  packs.forEach(([skin, tokens, image = png]) => {
    if (tokens) files.set(`${base}${skin.id}/tokens.json`, typeof tokens === 'string' ? tokens : JSON.stringify(tokens));
    if (image) files.set(`${base}${skin.id}/${skin.sheet.file}`, image);
  });
  const kept = { ...saved };
  const storage = { get: (key) => (blocked ? null : kept[key] ?? null), set: (key, value) => { if (!blocked) kept[key] = value; } };
  const bot = { bot_key: 'motor:uno', session_id: 'uno', engine: 'motor', label: 'Uno', presence: 'live', status: 'busy' };
  const store = { engines: () => [{ id: 'motor', label: 'Motor' }], bots: () => [bot], isExternal: () => false };
  const client = {
    listSkins: list ?? (async () => ({ skins: packs.map(([manifest, tokens]) => ({ manifest, has_tokens: Boolean(tokens) })) })),
    skinAssetUrl: (id, file) => `${base}${id}/${file}`,
  };
  const skins = createSkins({ client, store, storage });
  const box = document.body.lastElementChild;
  const seat = document.createElement('div');
  const figure = document.createElement('span');
  seat.append(figure);
  skins.dress(figure, bot);
  return {
    kept, skins, figure, put: (path, body) => files.set(base + path, body),
    sprite: () => figure.classList.contains('has-sprite'),
    status: () => box.querySelector('.skins-status').textContent,
    listed: () => { if (!box.open) skins.button.click(); return [...box.querySelectorAll('input[name=skin]')].map((input) => input.value); },
    choose(id) { this.listed(); box.querySelector(`input[value=${id}]`).click(); },
  };
}
const named = (base, id, edit = () => {}) => copy(base, (skin) => { skin.id = id; edit(skin); });
const pref = (skinId, params = {}) => ({ skinId, params });
const prefs = (map) => ({ 'skins.v1': JSON.stringify(map) });

const cases = [];
/** `run` devuelve [comprobación, si se cumple]…; la prueba está bien si se cumplen todas. */
const test = (name, expect, run) => cases.push({ name, expect, run });

[clean, deck, paper].forEach(({ skin, tokens }) => test(`Correcta: ${skin.label}`, 'skin.json y tokens.json valen y todos los pares llegan a su contraste', () => [
  ['skin', !validateSkin(skin).length], ['tokens', !validateTokens(tokens).problems.length], ['contraste', !checkContrast(tokens.color).length],
]));

test('Campo de más en skin.json', 'no aparece en el selector y el resto sigue', async () => {
  const bad = named(deck.skin, 'mala', (skin) => { skin.css = 'x'; });
  const m = mount([[clean.skin, clean.tokens], [bad, deck.tokens]]);
  await m.skins.start();
  return [['la señala', validateSkin(bad).includes('css')], ['no se lista', !m.listed().includes('mala')], ['Clean sí', m.listed().includes('clean')]];
});
test('El id no es el de su carpeta', 'no vale', () => [['id', validateSkin(deck.skin, 'otra').join() === 'id']]);
test('Falta el PNG', 'silueta', async () => {
  const m = mount([[named(clean.skin, 'mala'), null, null]], prefs({ 'motor:uno': pref('mala') }));
  await m.skins.start(); await pause(250);
  return [['silueta', !m.sprite()]];
});
test('Un estado se sale del PNG', 'ese estado usa idle', () => {
  const skin = copy(clean.skin, (s) => { s.states.busy.row = 9; });
  return [['idle', pose(skin, { width: 128, height: 160 }, 'busy') === skin.states.idle], ['los demás no', pose(skin, { width: 128, height: 160 }, 'blocked') === skin.states.blocked]];
});
test('También idle se sale del PNG', 'silueta', async () => {
  const m = mount([[named(clean.skin, 'mala', (skin) => { skin.states = { idle: { row: 0, frames: 9, fps: 2 } }; })]], prefs({ 'motor:uno': pref('mala') }));
  await m.skins.start(); await pause(250);
  return [['silueta', !m.sprite()]];
});
test('PNG de más de 1 MB, de más de 2048 px o que no es un PNG', 'silueta', async () => {
  const images = [new Blob([png, new Uint8Array(2 ** 20)]), await sheet(2049, 160), 'esto no es un PNG, solo texto'];
  const all = images.map((image) => mount([[named(clean.skin, 'mala'), null, image]], prefs({ 'motor:uno': pref('mala') })));
  await Promise.all(all.map((m) => m.skins.start())); await pause(400);
  return all.map((m, index) => [`caso ${index + 1}`, !m.sprite()]);
});
test('`default` de un range fuera de min y max, o min ≥ max', 'se ignora ese parámetro y quedan los demás', () => {
  const values = resolveParams(copy(clean.skin, ({ params }) => { params.hue.default = 900; Object.assign(params.scale, { min: 3, max: 1 }); }));
  return [['hue', !('hue' in values)], ['scale', !('scale' in values)], ['shadow', values.shadow === true]];
});
test('`default` de un select que no está en options', 'la primera opción', () => [
  ['fly', resolveParams(copy(deck.skin, ({ params }) => { params.mode.options = ['fly']; })).mode === 'fly'],
]);
test('Preferencia fuera de rango', 'el `default` del parámetro', () => [['hue', resolveParams(clean.skin, { hue: 999, scale: 3 }).hue === 0], ['la que vale se queda', resolveParams(clean.skin, { hue: 999, scale: 3 }).scale === 3]]);
test('Contraste bajo', 'la paleta entera de Clean, sin mezclar; el resto del tema se aplica', async () => {
  const m = mount([[named(deck.skin, 'mala'), copy(deck.tokens, (tokens) => { tokens.color.text_muted = '#33414a'; })]], { 'ui.v1': '{"themeId":"mala"}' });
  await m.skins.start();
  return [['fondo', color('--bg') === clean.tokens.color.bg], ['texto', color('--text') === clean.tokens.color.text], ['claro', getComputedStyle(root).colorScheme === 'light'], ['alto de escena', color('--scene-h') === '160px']];
});
test('Falta un color', 'la paleta entera de Clean', () => {
  const { style, problems } = validateTokens(copy(deck.tokens, (tokens) => { delete tokens.color.focus; }));
  return [['ningún color', !('--bg' in style) && !('scheme' in style)], ['lo dice', problems.includes('color.focus')]];
});
test('Otro token que no vale', 'solo ese queda como en Clean', () => {
  const { style, problems } = validateTokens(copy(deck.tokens, (tokens) => { tokens.shape.radius_card = 99; tokens.type.extra = 1; }));
  return [['radio fuera', !('--r-2' in style)], ['el otro radio sí', style['--r-1'] === '2px'], ['colores sí', style['--bg'] === deck.tokens.color.bg], ['los dos señalados', problems.join() === 'type.extra,shape.radius_card']];
});
test('Falta el fondo de escena', 'color plano, con el resto del tema', async () => {
  const m = mount([[named(paper.skin, 'mala'), paper.tokens]], { 'ui.v1': '{"themeId":"mala"}' });
  await m.skins.start();
  return [['tema', color('--bg') === paper.tokens.color.bg], ['sin fondo', !color('--scene-bg')]];
});
test('El tema guardado está roto o ya no existe', 'Clean, y la preferencia se conserva', async () => {
  const saved = { 'ui.v1': '{"themeId":"mala"}' };
  const broken = mount([[named(deck.skin, 'mala'), '{roto']], saved);
  await broken.skins.start();
  const first = color('--bg');
  const gone = mount([[clean.skin, clean.tokens]], saved);
  await gone.skins.start();
  return [['roto', first === clean.tokens.color.bg], ['no existe', color('--bg') === clean.tokens.color.bg], ['preferencia', [broken, gone].every((m) => m.kept['ui.v1'] === saved['ui.v1'])]];
});
test('Se elige un tema roto', 'sigue el anterior, con aviso y sin guardar', async () => {
  const m = mount([[paper.skin, copy(paper.tokens, (t) => { delete t.assets; })], [named(deck.skin, 'mala'), '{roto']], { 'ui.v1': '{"themeId":"paper_town"}' });
  await m.skins.start(); m.choose('mala'); await pause(50);
  return [['anterior', color('--bg') === paper.tokens.color.bg], ['aviso', m.status().includes('Sigue la anterior')], ['sin guardar', m.kept['ui.v1'].includes('paper_town')]];
});
test('Dos temas seguidos, el primero lento', 'queda y se guarda el último', async () => {
  const m = mount([[named(deck.skin, 'lenta'), deck.tokens], [named(paper.skin, 'rapida'), copy(paper.tokens, (t) => { delete t.assets; })]]);
  await m.skins.start(); m.listed(); await pause(20);
  m.put('lenta/tokens.json', later(JSON.stringify(deck.tokens), 200));
  m.choose('lenta'); m.choose('rapida'); await pause(300);
  return [['pantalla', color('--bg') === paper.tokens.color.bg], ['guardado', m.kept['ui.v1'].includes('rapida')]];
});
test('Dos skins de bot seguidas, la primera lenta', 'queda y se guarda la última', async () => {
  const m = mount([[named(clean.skin, 'lenta'), null, later(png, 200)], [named(clean.skin, 'rapida')]]);
  await m.skins.start();
  await Promise.all([m.skins.wear('motor:uno', 'lenta'), m.skins.wear('motor:uno', 'rapida')]);
  return [['guardada', JSON.parse(m.kept['skins.v1'])['motor:uno'].skinId === 'rapida'], ['sprite', m.sprite()]];
});
test('PNG que no responde', 'se abandona a los 5 s y sigue la anterior', async () => {
  const m = mount([[named(clean.skin, 'buena')], [named(clean.skin, 'colgada'), null, hung]], prefs({ 'motor:uno': pref('buena') }));
  await m.skins.start(); await dressed(m);
  const start = performance.now(); await m.skins.wear('motor:uno', 'colgada'); const spent = performance.now() - start;
  return [['5 s', spent > 4900 && spent < 6000], ['sprite', m.sprite()], ['sin guardar', m.kept['skins.v1'].includes('buena')], ['aviso', m.status().includes('tarda demasiado')]];
});
test('Preferencias rotas, llenas de basura o bloqueadas', 'la skin por defecto', async () => {
  const all = ['{roto', '[1,2]', '{"motor:uno":{"skinId":7}}', 'null'].map((text) => mount([[clean.skin]], { 'skins.v1': text, 'ui.v1': text }));
  all.push(mount([[clean.skin]], {}, { blocked: true }));
  await Promise.all(all.map((m) => m.skins.start())); await dressed(...all);
  return all.map((m, index) => [`caso ${index + 1}`, m.sprite()]);
});
test('Orden de preferencia de un bot', 'sesión, motor, por defecto y silueta', () => {
  const [one, two] = [named(clean.skin, 'una'), named(clean.skin, 'dos')];
  const bot = { bot_key: 'motor:uno', engine: 'motor' };
  const pick = (map, ...skins) => pickSkin(bot, readPrefs(JSON.stringify(map)), skins)?.skin.id;
  const both = { 'motor:uno': pref('una'), 'motor:*': pref('dos') };
  return [['sesión', pick(both, clean.skin, one, two) === 'una'], ['motor', pick(both, clean.skin, two) === 'dos'], ['por defecto', pick(both, clean.skin) === 'clean'], ['silueta', pick(both) === undefined]];
});
test('Más de 200 sesiones guardadas', 'se olvidan las más antiguas, nunca las de motor', async () => {
  const m = mount([[clean.skin]], prefs({ 'motor:*': pref('clean'), ...Object.fromEntries([...Array(200).keys()].map((n) => [`motor:s${n}`, pref('clean')])) }));
  await m.skins.start(); await m.skins.wear('motor:uno', 'clean');
  const saved = Object.keys(JSON.parse(m.kept['skins.v1']));
  return [['200 y la del motor', saved.length === 201 && saved.includes('motor:*')], ['fuera la primera', !saved.includes('motor:s0') && saved.includes('motor:uno')]];
});
test('Falla la lista de skins', 'lo pintado se queda y quedan los dos temas de la página', async () => {
  const before = color('--bg');
  const m = mount([], {}, { list: async () => { throw new Error('sin red'); } });
  await m.skins.start();
  return [['igual', color('--bg') === before], ['temas', m.listed().join() === 'signal_deck,clean'], ['silueta', !m.sprite()]];
});

const rows = document.querySelector('#cases');
let bad = 0;
for (const { name, expect, run } of cases) {
  errors.length = 0;
  let missed;
  try { missed = (await run()).filter(([, holds]) => !holds).map(([part]) => part); } catch (error) { missed = [`excepción: ${error.message}`]; }
  missed.push(...errors);
  if (missed.length) bad += 1;
  const row = document.createElement('li');
  row.className = missed.length ? 'is-bad' : '';
  [['b', missed.length ? 'FALLA' : 'BIEN'], ['strong', name], ['small', missed.length ? `Se esperaba: ${expect}. Falla: ${missed.join(', ')}` : expect]].forEach(([tag, text]) => row.append(Object.assign(document.createElement(tag), { textContent: text })));
  rows.append(row);
}
window.cav3Theme.paint(window.cav3Theme.DECK);
document.querySelector('#total').textContent = `${cases.length - bad} de ${cases.length} bien`;
root.dataset.done = String(bad);

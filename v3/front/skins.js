/**
 * Motor de skins. Un paquete son datos y PNG: skin.json viste a un bot, tokens.json a la pantalla.
 * Si un parámetro no cuadra: range se ignora, select usa su primera opción y una preferencia vuelve al `default`.
 */
import { HUMAN, botName, desktop, drag, el, icon } from './bots.js';
import { appear, crossfade } from './gestures.js';

const COLORS = ['bg', 'surface', 'surface_raised', 'border', 'text', 'text_muted', 'focus', 'accent', 'on_accent', 'danger',
  'human', 'on_human', 'human_surface', 'ai', 'ai_surface', 'unassigned', 'state_working', 'state_thinking', 'state_waiting',
  'state_idle', 'state_stale', 'state_ended', 'scene_sky', 'scene_ground'];
const PANELS = ['bg', 'surface', 'surface_raised'];
const PAPERS = [...PANELS, 'human_surface', 'ai_surface'];
const FONTS = {
  system: 'system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", sans-serif',
  rounded: 'ui-rounded, "Arial Rounded MT Bold", Nunito, system-ui, sans-serif',
  serif: 'ui-serif, Georgia, "Noto Serif", serif',
  mono: 'ui-monospace, "Cascadia Code", Menlo, Consolas, "Noto Sans Mono", monospace',
};
const FALLBACK = 'clean';
const FIRST = 'signal_deck';
const WAIT = 5000;
const MAX_BYTES = 2 ** 20;
const MAX_SIDE = 2048;
const MAX_FIGURE = 96;
const MAX_SESSIONS = 200;
const RANK = ['blocked', 'busy', 'thinking', 'ended'];

// Reglas de los dos contratos

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const isBool = (value) => typeof value === 'boolean';
const isText = (value) => typeof value === 'string';
const match = (pattern) => (value) => isText(value) && pattern.test(value);
const oneOf = (...list) => (value) => list.includes(value);
const whole = (min, max = Infinity) => (value) => Number.isInteger(value) && value >= min && value <= max;
/** Campos que fallan: los que sobran, los que no cumplen y los obligatorios que faltan. */
const faults = (value, rules, need = Object.keys(rules)) => (isObject(value)
  ? [...new Set([...need, ...Object.keys(value)])].filter((key) => !(Object.hasOwn(rules, key) && Object.hasOwn(value, key) && rules[key](value[key])))
  : ['contract']);
const shape = (rules, need) => (value) => !faults(value, rules, need).length;

const isHex = match(/^#[0-9a-f]{6}$/);
const isPng = match(/^[A-Za-z0-9_-]+\.png$/);
const isMode = oneOf('ground', 'fly');
const anim = shape({ row: whole(0), frames: whole(1, 64), fps: (v) => v > 0 && v <= 30 && Number.isFinite(v), loop: isBool }, ['row', 'frames', 'fps']);
const param = (targets, rules) => shape({ type: isText, label: isText, target: oneOf(...targets), ...rules });
const PARAMS = {
  range: param(['hue', 'scale', 'speed'], { min: Number.isFinite, max: Number.isFinite, step: (v) => Number.isFinite(v) && v > 0, default: Number.isFinite }),
  color: param(['glow', 'nameplate'], { default: isHex }),
  boolean: param(['shadow', 'flip'], { default: isBool }),
  select: param(['mode'], { options: (v) => Array.isArray(v) && v.length > 0 && v.every(isMode), default: isMode }),
};
const SKIN = {
  contract: oneOf(1),
  id: match(/^[a-z0-9_]{1,64}$/),
  label: (v) => isText(v) && v !== '' && [...v].length <= 80,
  version: match(/^\d+\.\d+\.\d+$/),
  kind: oneOf('spritesheet'),
  sheet: shape({ file: isPng, frame_w: whole(8, 512), frame_h: whole(8, 512) }),
  states: shape({ idle: anim, thinking: anim, busy: anim, blocked: anim, ended: anim }, ['idle']),
  params: (v) => isObject(v) && Object.keys(v).length <= 16 && Object.entries(v).every(([key, p]) => /^[a-z][a-z0-9_]{0,31}$/.test(key)
    && isObject(p) && Object.hasOwn(PARAMS, p.type) && PARAMS[p.type](p)),
};

/** Campos de skin.json que no cumplen; vacío si vale. */
export const validateSkin = (skin, folder = skin?.id) => faults(skin, { ...SKIN, id: (id) => SKIN.id(id) && id === folder, mode: isMode, placeholder: isBool }, Object.keys(SKIN));

const px = (value) => `${value}px`;
/** Tokens que no son color: regla, propiedad que cambian y cómo se escribe. */
const TOKENS = {
  type: {
    body: [oneOf(...Object.keys(FONTS)), '--font-body', (v) => FONTS[v]],
    display: [oneOf(...Object.keys(FONTS)), '--font-display', (v) => FONTS[v]],
    base_px: [whole(14, 18), '--base', px],
    strong: [oneOf(600, 700, 800), '--strong', String],
  },
  shape: {
    radius_card: [whole(0, 24), '--r-2', px],
    radius_control: [whole(0, 24), '--r-1', px],
    border_w: [whole(1, 3), '--line', px],
    shadow: [oneOf('none', 'soft', 'hard'), 'shadow', String],
  },
  density: { '': [oneOf('compact', 'cozy', 'comfortable'), 'density', String] },
  layout: { mode: [oneOf('board_first', 'scene_first'), 'layout', String], scene_h: [whole(72, 200), '--scene-h', px] },
  motion: { level: [oneOf('none', 'subtle', 'full'), 'motion', String], ms: [whole(0, 240), '--ms', (v) => `${v}ms`] },
  assets: { scene_bg: [isPng, '--scene-bg'], surface_texture: [isPng, '--texture'], human_avatar: [isPng, '--avatar'] },
};

const rgb = (hex) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
const mix = (a, b, part) => `#${rgb(a).map((v, i) => Math.round(v * part + rgb(b)[i] * (1 - part)).toString(16).padStart(2, '0')).join('')}`;
function light(hex) {
  const [r, g, b] = rgb(hex).map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contrast = (a, b) => {
  const [low, high] = [light(a), light(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
};
const PAIRS = [
  ...['text', 'text_muted'].flatMap((ink) => PAPERS.map((on) => [ink, on, 4.5])),
  ['text', 'scene_sky', 4.5], ['text', 'scene_ground', 4.5], ['on_human', 'human', 4.5], ['on_accent', 'accent', 4.5], ['danger', 'surface', 4.5],
  ...COLORS.filter((name) => /^(state_|human$|ai$|unassigned|focus)/.test(name)).flatMap((ink) => PANELS.map((on) => [ink, on, 3])),
];

/** Pares de colores que no llegan a su contraste. */
export const checkContrast = (color) => PAIRS.map(([ink, on, min]) => ({ ink, on, min, ratio: contrast(color[ink], color[on]) })).filter(({ ratio, min }) => ratio < min);

/** Colores como variables; donde un tono no se lee como texto, se usa el del texto. */
function palette(scheme, color) {
  const style = { scheme };
  COLORS.forEach((name) => { style[`--${name.replaceAll('_', '-')}`] = color[name]; });
  const reads = (ink, ...papers) => papers.every((paper) => contrast(ink, paper) >= 4.5);
  const dark = scheme === 'dark';
  const tint = (tone) => mix(color[tone], dark ? '#000000' : color.surface, dark ? 0.2 : 0.1);
  const papers = PAPERS.map((name) => color[name]);
  if (!reads(color.text_muted, tint('state_waiting')) || !reads(color.text, tint('state_waiting'))) style['--waiting-surface'] = color.surface;
  if (!reads(color.text, tint('danger'))) style['--danger-surface'] = color.surface;
  ['human', 'accent', 'ai', 'state_working', 'state_thinking', 'state_waiting'].forEach((name) => {
    if (!reads(color[name], ...papers, ...(name === 'state_waiting' ? [tint(name)] : []))) style[`--${name.replace('state_', '')}-text`] = color.text;
  });
  if (!reads(dark ? '#000000' : '#ffffff', color.state_waiting)) style['--on-waiting'] = dark ? '#ffffff' : '#000000';
  if (contrast(mix(color.text_muted, color.surface, dark ? 0.6 : 0.85), color.surface_raised) < 3) style['--border-strong'] = color.text_muted;
  return style;
}

/** Tema listo para pintar: solo lo que vale. Un fallo en los colores descarta los 24 y queda clean. */
export function validateTokens(tokens) {
  const result = { style: {}, assets: {}, problems: [] };
  if (!isObject(tokens) || tokens.contract !== 1) return { ...result, problems: ['contract'] };
  const { contract, scheme, color, ...groups } = tokens;
  const wrong = oneOf('light', 'dark')(scheme) ? faults(color, Object.fromEntries(COLORS.map((name) => [name, isHex]))) : ['scheme'];
  if (!wrong.length) wrong.push(...checkContrast(color).map(({ ink, on }) => `${ink}/${on}`));
  if (wrong.length) result.problems.push(...wrong.map((name) => `color.${name}`));
  else result.style = palette(scheme, color);
  Object.entries(groups).forEach(([group, values]) => {
    const rules = Object.hasOwn(TOKENS, group) ? TOKENS[group] : {};
    const entries = group === 'density' ? { '': values } : values;
    if (!isObject(entries)) result.problems.push(group);
    else Object.entries(entries).forEach(([key, value]) => {
      const [rule, name, write] = Object.hasOwn(rules, key) ? rules[key] : [];
      if (!rule?.(value)) result.problems.push(`${group}.${key}`);
      else if (write) result.style[name] = write(value);
      else result.assets[name] = value;
    });
  });
  return result;
}

/** Valor de cada parámetro: la preferencia si vale; si no, el del paquete. */
export function resolveParams(skin, saved = {}) {
  const values = {};
  Object.entries(skin.params).forEach(([key, p]) => {
    const fits = { range: (v) => Number.isFinite(v) && v >= p.min && v <= p.max, color: isHex, boolean: isBool, select: (v) => p.options.includes(v) }[p.type];
    if (p.type === 'range' && !(p.min < p.max && fits(p.default))) return;
    const base = fits(p.default) ? p.default : p.options[0];
    values[key] = Object.hasOwn(saved, key) && fits(saved[key]) ? saved[key] : base;
  });
  return values;
}

/** Animación de un estado: si falta o se sale del PNG, idle; null si tampoco cabe. */
export function pose(skin, png, state) {
  const { frame_w: w, frame_h: h } = skin.sheet;
  const { idle, [state]: own = idle } = skin.states;
  return [own, idle].find((a) => a.frames * w <= png.width && (a.row + 1) * h <= png.height) ?? null;
}

/** Preferencias guardadas, sin lo que esté roto. */
export function readPrefs(text) {
  try {
    return new Map(Object.entries(JSON.parse(text)).filter(([, pref]) => isText(pref?.skinId) && isObject(pref.params)));
  } catch { return new Map(); }
}

/** Skin de un bot: la suya, la de su motor o la de reserva. */
export function pickSkin(bot, prefs, skins) {
  for (const pref of [prefs.get(bot.bot_key), prefs.get(`${bot.engine}:*`), { skinId: FALLBACK, params: {} }]) {
    const skin = pref && skins.find(({ id }) => id === pref.skinId);
    if (skin) return { skin, params: resolveParams(skin, pref.params) };
  }
  return null;
}

// Carga

/** Corta un trabajo a los 5 s, también su descarga. */
function inTime(run) {
  const stop = new AbortController();
  let timer;
  const late = new Promise((_, no) => { timer = setTimeout(() => { stop.abort(); no(new Error('tarda demasiado')); }, WAIT); });
  return Promise.race([run(stop.signal), late]).finally(() => clearTimeout(timer));
}

/** PNG como data:, con el peso y las medidas mirados antes de abrirlo. */
async function readPng(url, signal) {
  const response = await fetch(url, { signal });
  if (!response.ok || response.headers.get('Content-Length') > MAX_BYTES) throw new Error('no se pudo leer su PNG');
  const data = await response.arrayBuffer();
  const head = new DataView(data);
  if (data.byteLength < 24 || head.getUint32(0) !== 0x89504e47) throw new Error('su PNG está roto');
  const [width, height] = [head.getUint32(16), head.getUint32(20)];
  if (data.byteLength > MAX_BYTES || Math.max(width, height) > MAX_SIDE) throw new Error('su PNG pasa de 1 MB o de 2048 px');
  const src = await new Promise((done, no) => {
    const reader = Object.assign(new FileReader(), { onload: () => done(reader.result), onerror: no });
    reader.readAsDataURL(new Blob([data], { type: 'image/png' }));
  });
  await Object.assign(new Image(), { src }).decode().catch(() => { throw new Error('su PNG está roto'); });
  return { src, width, height };
}

// Motor

export function createSkins({ client, store, storage }) {
  const { DECK, paint } = window.cav3Theme;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const prefs = readPrefs(storage.get('skins.v1'));
  const sheets = new Map(); // PNG por skin; null si no vale
  const jobs = new Map();
  const picks = new Map(); // última elección de cada bot o motor
  const worn = new Map(); // figura en pantalla por bot_key
  let skins = [];
  let themed = []; // paquetes con tema; sin ellos quedan los dos de la página
  const saved = parse(storage.get('ui.v1'))?.themeId;
  let themeId = isText(saved) ? saved : FIRST;
  let turn = 0;
  let moving = [];
  let clock = 0;
  let picker = null;

  // Pantalla

  const isPacked = (id) => themed.some((skin) => skin.id === id);
  const themes = () => [...[{ id: FIRST, label: 'Signal Deck' }, { id: FALLBACK, label: 'Clean' }].filter(({ id }) => !isPacked(id)), ...themed];

  /** Tokens de un paquete; con `broken` si se llegó a él y no vale. */
  async function readTheme(id) {
    if (!isPacked(id)) return { style: id === FIRST ? DECK : {}, assets: {}, problems: [] };
    const response = await inTime((signal) => fetch(client.skinAssetUrl(id, 'tokens.json'), { signal })
      .then(async (r) => ({ ok: r.ok, text: await r.text() }))).catch(() => { throw new Error('no se pudo leer su tema'); });
    const theme = validateTokens(response.ok ? parse(response.text) : null);
    if (theme.problems[0] === 'contract') throw Object.assign(new Error('su tema está roto'), { broken: true });
    return theme;
  }

  /** Prepara el tema entero y lo pinta de una vez; si mientras se eligió otro, no hace nada. `restored`: preferencia que se recupera al abrir. */
  async function chooseTheme(id, restored) {
    const mine = turn += 1;
    const isLast = () => mine === turn;
    let theme;
    try { theme = await readTheme(id); } catch (error) {
      if (!isLast()) return null;
      if (!restored || !error.broken) throw error;
      theme = { style: {}, assets: {} };
    }
    const images = await Promise.all(Object.entries(theme.assets).map(([name, file]) => inTime((signal) => readPng(client.skinAssetUrl(id, file), signal))
      .then(({ src }) => [name, `url("${src}")`], () => null)));
    if (!isLast()) return null;
    const slots = Object.fromEntries(images.filter(Boolean));
    const wear = () => paint({ ...theme.style, ...slots, ...(slots['--avatar'] && { '--has-avatar': '""' }) });
    if (restored) wear(); else await crossfade(wear);
    themeId = id;
    storage.set('paint.v1', JSON.stringify({ id: restored ?? id, style: theme.style }));
    if (!restored) storage.set('ui.v1', JSON.stringify({ themeId }));
    elect();
    return theme;
  }

  // Bots

  function sheet(skin) {
    if (!jobs.has(skin.id)) {
      jobs.set(skin.id, inTime((signal) => readPng(client.skinAssetUrl(skin.id, skin.sheet.file), signal)).then((png) => {
        if (!pose(skin, png, 'idle')) throw new Error('sus fotogramas no caben en el PNG');
        sheets.set(skin.id, png);
      }).catch((error) => {
        jobs.delete(skin.id);
        sheets.set(skin.id, null);
        throw error;
      }));
    }
    return jobs.get(skin.id);
  }

  /** Construye la figura; sin PNG queda la silueta de app.css. */
  function build(node, skin, png, values) {
    const look = { hue: 0, scale: 1, mode: skin?.mode };
    Object.entries(values).forEach(([key, value]) => { look[skin.params[key].target] = value; });
    node.className = ['figure', png && 'has-sprite', look.shadow && 'has-shadow', look.flip && 'is-flipped', look.mode === 'fly' && 'is-flying'].filter(Boolean).join(' ');
    if (!png) { node.replaceChildren(); return look; }
    const { frame_w: w, frame_h: h } = skin.sheet;
    const size = Math.min(Math.max(look.scale, 0.25), MAX_FIGURE / Math.max(w, h));
    const img = el('img', { src: png.src, alt: '' });
    img.style.width = px(png.width * size);
    const sprite = el('span', { class: 'sprite' }, img);
    if (look.hue) sprite.style.filter = `hue-rotate(${look.hue}deg)`;
    node.style.setProperty('--w', px(w * size));
    node.style.setProperty('--h', px(h * size));
    node.style.setProperty('--glow', look.glow ?? 'transparent');
    node.replaceChildren(sprite);
    return { ...look, img, w: w * size, h: h * size };
  }

  function show(figure, frame) {
    const { look, pose: at } = figure;
    if (!look?.img || !at) return;
    const place = `translate(${-frame * look.w}px, ${-at.row * look.h}px)`;
    if (figure.place !== place) { Object.assign(figure, { place, frame }); look.img.style.transform = place; }
  }

  /** Pone al día una figura; si el estado y la skin no cambian, su animación sigue donde estaba. */
  function draw(figure) {
    const { node, bot } = figure;
    const state = bot.presence === 'live' ? bot.status : bot.presence;
    const chosen = pickSkin(bot, prefs, skins);
    const png = chosen && sheets.get(chosen.skin.id);
    if (chosen && png === undefined) { sheet(chosen.skin).catch(() => {}).then(redress); return; }
    const key = JSON.stringify([png && chosen.skin.id, chosen?.params]);
    if (figure.key !== key) {
      const look = build(node, chosen?.skin, png, png ? chosen.params : {});
      if (figure.skin && figure.skin !== chosen?.skin.id) appear('skin', node);
      Object.assign(figure, { key, look, skin: chosen?.skin.id, place: '' }); // la hoja es nueva: se coloca abajo
    }
    if (figure.state !== state) Object.assign(figure, { state, start: performance.now(), over: false, frame: 0, place: '' });
    figure.pose = png && pose(chosen.skin, png, state);
    figure.moves = Boolean(png) && RANK.includes(state) && figure.pose !== chosen.skin.states.idle && figure.pose.frames > 1;
    if (!figure.place && figure.pose) show(figure, Math.min(figure.frame, figure.pose.frames - 1));
    const plate = figure.look.nameplate;
    const seat = node.parentElement.style;
    if (seat.getPropertyValue('--plate') !== (plate ?? '')) {
      seat.setProperty('--plate', plate ?? '');
      seat.setProperty('--plate-ink', plate ? (contrast(plate, '#000000') > contrast(plate, '#ffffff') ? '#000000' : '#ffffff') : '');
    }
  }

  /** Viste el puesto de un bot. */
  function dress(node, bot) {
    const figure = worn.get(bot.bot_key) ?? {};
    if (figure.node !== node) figure.key = null;
    worn.set(bot.bot_key, Object.assign(figure, { node, bot }));
    draw(figure);
  }

  function redress() {
    worn.forEach(draw);
    elect();
  }

  /** Olvida a los bots que ya no están. */
  function settle(keys) {
    worn.forEach((_, key) => { if (!keys.has(key)) worn.delete(key); });
    elect();
    picker?.refresh();
  }

  const isStill = () => reduced.matches || document.documentElement.dataset.motion === 'none';

  /** Decide quién se mueve: 6 en escritorio, 3 en móvil. Sin nadie, no hay reloj. */
  function elect() {
    const seen = !document.hidden && !isStill() && (desktop.matches || document.body.dataset.tab === 'bots');
    moving = [...worn.values()].filter((figure) => seen && figure.moves && !figure.over)
      .sort((a, b) => RANK.indexOf(a.state) - RANK.indexOf(b.state)).slice(0, desktop.matches ? 6 : 3);
    if (moving.length) clock ||= setInterval(tick, 84); // menos de 12 por segundo
    else { clearInterval(clock); clock = 0; }
    if (document.hidden) return;
    worn.forEach((figure) => {
      if (!moving.includes(figure)) show(figure, figure.state === 'ended' && figure.moves && !isStill() ? figure.pose.frames - 1 : 0);
    });
  }

  function tick() {
    moving.forEach((figure) => {
      const { pose: { frames, fps, loop }, look, state, start } = figure;
      const step = Math.floor(((performance.now() - start) * fps * Math.max(look.speed ?? 1, 0)) / 1000);
      figure.over = (loop === false || state === 'ended') && step >= frames - 1;
      show(figure, figure.over ? frames - 1 : step % frames);
    });
    if (moving.some((figure) => figure.over)) elect();
  }

  function savePref(key, pref) {
    prefs.delete(key);
    if (pref) prefs.set(key, pref);
    const sessions = [...prefs.keys()].filter((name) => !name.endsWith(':*'));
    sessions.slice(0, Math.max(0, sessions.length - MAX_SESSIONS)).forEach((name) => prefs.delete(name));
    storage.set('skins.v1', JSON.stringify(Object.fromEntries(prefs)));
    redress();
  }

  /** Cambia la skin de un bot o de un motor cuando su PNG está listo; sin id, vuelve a la de reserva. */
  async function chooseSkin(key, id) {
    const mine = {};
    picks.set(key, mine);
    try { if (id) await sheet(skins.find((skin) => skin.id === id)); } catch (error) { if (picks.get(key) === mine) throw error; }
    if (picks.get(key) === mine) savePref(key, id && { skinId: id, params: {} });
  }

  const setParam = (key, name, value) => { const pref = prefs.get(key); savePref(key, { ...pref, params: { ...pref.params, [name]: value } }); };

  async function start() {
    let found;
    try { ({ skins: found } = await inTime(() => client.listSkins())); } catch { return false; }
    const valid = (Array.isArray(found) ? found : []).filter((pack) => !validateSkin(pack?.manifest).length);
    skins = valid.map(({ manifest }) => manifest).filter((skin, index, all) => all.findIndex(({ id }) => id === skin.id) === index);
    themed = skins.filter((skin) => valid.some((pack) => pack.has_tokens === true && pack.manifest === skin));
    redress();
    // una elección hecha mientras cargaba la lista manda
    if (!turn) await chooseTheme(themes().some(({ id }) => id === themeId) ? themeId : FALLBACK, themeId).catch(() => {});
    return true;
  }
  document.addEventListener('visibilitychange', elect);
  reduced.addEventListener('change', elect);

  const api = {
    start, dress, settle, build, readTheme, chooseTheme, chooseSkin, setParam, sheet,
    themes, skins: () => skins, themeId: () => themeId, pref: (key) => prefs.get(key), png: (id) => sheets.get(id),
  };
  picker = createPicker(api, store);
  return { start, dress, settle, button: picker.button, wear: picker.wear };
}

function parse(text) { try { return JSON.parse(text); } catch { return null; } }

// Selector

const MODES = { ground: 'En el suelo', fly: 'Volando' };
const INPUTS = { range: 'range', color: 'color', boolean: 'checkbox' };

function createPicker(api, store) {
  let tab = 'screen';
  let target = '';
  let shown = '';
  const status = el('p', { class: 'skins-status', role: 'status' });
  const who = el('select', { onchange: () => { target = who.value; render(); } });
  const list = el('ul', { class: 'skins-list' });
  const controls = el('div', { class: 'skins-controls' });
  const tabs = [['screen', 'Pantalla'], ['bots', 'Bots']].map(([id, label]) => el('button', { type: 'button', 'data-tab': id, onclick: () => { tab = id; status.textContent = ''; render(); } }, label));
  const whoField = el('label', { class: 'field' }, el('span', {}, 'Para'), who);
  const box = el('dialog', {
    id: 'skins', 'aria-labelledby': 'skins-title',
    onclick: (event) => { if (event.target === box) box.close(); },
    onkeydown: (event) => { if (event.key === 'Escape') { event.preventDefault(); box.close(); } },
  }, el('div', { class: 'panel-head' }, el('h2', { id: 'skins-title' }, 'Skins'),
    el('button', { class: 'quiet square', type: 'button', 'aria-label': 'Cerrar', onclick: () => box.close() }, icon('close'))),
  el('div', { class: 'panel-body' }, el('div', { class: 'skins-tabs', role: 'group', 'aria-label': 'Qué cambiar' }, tabs), whoField, list, status, controls));
  document.body.append(box);
  desktop.addEventListener('change', () => box.close());

  /** Una opción; mientras carga sigue activa la anterior y, si falla, vuelve a ella. */
  function option(id, label, current, picture, pick) {
    const note = el('small');
    const input = el('input', {
      type: 'radio', name: 'skin', value: id, checked: id === current,
      onchange: async () => {
        const [at, from] = [tab, target];
        note.textContent = 'Cargando…';
        status.textContent = '';
        try { await pick(); } catch (error) { status.textContent = `«${label}» no se aplicó: ${error.message}. Sigue la anterior.`; }
        note.textContent = '';
        if (at === tab && from === target) mark();
      },
    });
    const node = el('li', {}, el('label', { class: 'skin' }, input, picture, el('span', {}, label, note)));
    return { node, note };
  }

  const active = () => (tab === 'screen' ? api.themeId() : api.pref(target)?.skinId ?? '');
  function mark() {
    list.querySelectorAll('input').forEach((input) => { input.checked = input.value === active(); });
    renderControls();
  }

  function renderScreen() {
    list.replaceChildren(...api.themes().map(({ id, label }) => {
      const peek = el('span', { class: 'peek', 'aria-hidden': 'true' }, el('i'), el('i'), el('i'));
      const { node, note } = option(id, label, api.themeId(), peek, () => api.chooseTheme(id));
      api.readTheme(id).then(({ style, problems }) => {
        COLORS.forEach((name) => { const key = `--${name.replaceAll('_', '-')}`; if (style[key]) peek.style.setProperty(key, style[key]); });
        if (problems.some((name) => name.startsWith('color'))) { peek.classList.add('is-clean'); note.textContent = 'Sus colores no valen: usa los de Clean'; }
      }, (error) => { note.textContent = `No se puede usar: ${error.message}`; });
      return node;
    }));
  }

  function renderBots() {
    const picture = (skin) => {
      const node = el('span', { class: 'figure', 'aria-hidden': 'true' });
      if (skin) api.sheet(skin).then(() => { const look = api.build(node, skin, api.png(skin.id), {}); look.img.style.transform = `translate(0, ${-skin.states.idle.row * look.h}px)`; }, () => {});
      return node;
    };
    list.replaceChildren(...[{ id: '', label: 'Por defecto' }, ...api.skins()].map((skin) => {
      const { node } = option(skin.id, skin.label, active(), picture(skin.id ? skin : api.skins().find(({ id }) => id === FALLBACK)), () => api.chooseSkin(target, skin.id));
      if (skin.id && desktop.matches) {
        node.draggable = true;
        node.addEventListener('dragstart', (event) => { drag.skin = skin.id; event.dataTransfer.setData('text/plain', skin.label); event.dataTransfer.effectAllowed = 'copy'; });
        node.addEventListener('dragend', () => { drag.skin = null; });
      }
      return node;
    }));
  }

  /** Un control por parámetro de la skin elegida. */
  function renderControls() {
    const pref = tab === 'bots' && api.pref(target);
    const skin = pref && api.skins().find(({ id }) => id === pref.skinId);
    controls.replaceChildren(...(skin ? Object.entries(resolveParams(skin, pref.params)) : []).map(([name, value]) => {
      const p = skin.params[name];
      const input = p.type === 'select' ? el('select', {}, [...new Set(p.options)].map((mode) => el('option', { value: mode }, MODES[mode])))
        : el('input', { type: INPUTS[p.type], ...(p.type === 'range' && { min: p.min, max: p.max, step: p.step }) });
      const slot = p.type === 'boolean' ? 'checked' : 'value';
      input[slot] = value;
      input.addEventListener('input', () => api.setParam(target, name, p.type === 'range' ? Number(input.value) : input[slot]));
      return el('label', { class: 'field' }, el('span', {}, p.label || name), input);
    }));
  }

  /** Destinos posibles: cada motor con bots propios y cada bot. Devuelve si el elegido ya no está. */
  function renderTargets() {
    const engines = store.engines().filter(({ id }) => id !== HUMAN && !store.isExternal(id));
    const options = [...engines.map(({ id, label }) => [`${id}:*`, `Todos los de ${label}`]), ...store.bots().map((bot) => [bot.bot_key, botName(store, bot)])];
    const signature = JSON.stringify(options);
    if (shown === signature) return false;
    shown = signature;
    who.replaceChildren(...options.map(([value, label]) => el('option', { value }, label)));
    const gone = !options.some(([value]) => value === target);
    if (gone) target = options[0]?.[0] ?? '';
    who.value = target;
    return gone;
  }

  function render() {
    tabs.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.tab === tab)));
    whoField.hidden = tab === 'screen';
    renderTargets();
    who.value = target;
    if (tab === 'screen') renderScreen(); else renderBots();
    renderControls();
  }

  const button = el('button', {
    id: 'open-skins', class: 'bar-button', type: 'button', 'aria-haspopup': 'dialog',
    onclick: async () => {
      if (box.open) { box.close(); return; }
      status.textContent = '';
      render();
      if (desktop.matches) box.show(); else box.showModal();
      if (api.skins().length) return;
      status.textContent = 'Cargando…';
      status.textContent = await api.start() ? '' : 'No se pudieron leer los paquetes: solo están los temas de la página.';
      render();
    },
  }, icon('skins'), el('span', {}, 'Skins'));
  return {
    button,
    refresh: () => { if (box.open && renderTargets() && tab === 'bots') render(); },
    /** Skin soltada encima de un bot. */
    async wear(key, id) {
      target = key;
      render();
      try { await api.chooseSkin(key, id); } catch (error) { status.textContent = `No se aplicó: ${error.message}. Sigue la anterior.`; }
      mark();
    },
  };
}

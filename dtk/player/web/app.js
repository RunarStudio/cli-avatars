/* DTK player page: song list, transport, mixer, speed, loop, count-in, modes, lyrics and the cursor loop. */
import { Engine } from './engine.js';
import { LANES, SECTION, css, drawGrid, drawNotation, fmt, introBars, readSong } from './score.js';

const $ = (id) => document.getElementById(id), body = document.body;
const STEM_UI = [['drums', 'Batería', '--snare'], ['bass', 'Bajo', '--kick'], ['vocals', 'Voz', '--hat'], ['other', 'Resto', '--tom']];
const engine = new Engine();
const st = { song: null, lyrics: [], tempo: null, boxes: [], mode: 'learn', bar: -1, last: 0, pendingA: null, loop: null, countIn: false, heat: LANES.map(() => 0), glows: [], peaks: null };
window.dtk = { engine, st };

/* ---------- library ---------- */
const STAGES = [['separate', 'Pistas', '--kick'], ['transcribe', 'Batería', '--snare'], ['beats', 'Pulso', '--hat'], ['score', 'Partitura', '--tom'], ['lyrics', 'Letra', '--cym']];
const LINK_STAGE = ['download', 'Descarga', '--cym'];
const ROW_C = ['--snare', '--kick', '--hat', '--tom'];
const lib = { songs: [], jobs: [], poll: null, flash: null };

async function showLibrary() {
  engine.pause(); $('app').hidden = true; $('library').hidden = false; document.title = 'Drum Tab Karaoke';
  await refresh(true);
}

/* reloads songs and jobs; the song rows are redrawn only when they changed or `all`, so an open form survives */
async function refresh(all = false) {
  const { songs, jobs = [] } = await (await fetch('/api/songs')).json();
  const changed = all || songs.map((s) => s.id + s.title).join() !== lib.songs.map((s) => s.id + s.title).join();
  Object.assign(lib, { songs, jobs });
  drawJobs();
  if (changed && !$('songs').querySelector('form')) drawSongs();
  const active = jobs.some((j) => j.state !== 'error');
  if (active && !lib.poll) lib.poll = setInterval(() => { if (!$('library').hidden) refresh(); }, 1000);
  if (!active && lib.poll) { clearInterval(lib.poll); lib.poll = null; }
}

function drawSongs() {
  const n = lib.songs.length;
  $('libcount').textContent = n ? `${n} ${n === 1 ? 'canción' : 'canciones'} en este ordenador` : 'Tu biblioteca está vacía';
  $('cols').hidden = !n;
  $('songs').innerHTML = n || lib.jobs.length ? '' : '<li class="empty">Añade un MP3 y DTK te prepara la batería, las pistas y la letra para practicarla.</li>';
  lib.songs.forEach((s, k) => {
    const li = document.createElement('li'), a = document.createElement('a');
    li.className = 'song'; li.dataset.id = s.id; li.style.setProperty('--c', `var(${ROW_C[k % ROW_C.length]})`);
    a.href = `?song=${s.id}`;
    a.innerHTML = `<i class="no">${String(k + 1).padStart(2, '0')}</i><b></b><span class="meta"></span><em class="bpm">${s.bpm || '–'}</em><em class="len">${s.seconds ? fmt(s.seconds) : '–'}</em><em class="state">Lista</em>`;
    a.querySelector('b').textContent = s.title;
    const from = s.link && (/spotify/.test(s.link.url) ? `audio de YouTube: «${s.link.video_title}»` : 'de YouTube');
    a.querySelector('.meta').textContent = [s.artist, `${s.bars} compases`, s.lyrics ? 'con letra' : 'sin letra', from].filter(Boolean).join(' · ');
    a.onclick = (e) => { e.preventDefault(); history.pushState(null, '', a.href); open(s.id); };
    const acts = document.createElement('div');
    acts.className = 'acts';
    acts.innerHTML = '<button class="ren">Renombrar</button><button class="del">Quitar</button>';
    acts.querySelector('.ren').setAttribute('aria-label', `Renombrar ${s.title}`);
    acts.querySelector('.del').setAttribute('aria-label', `Quitar ${s.title} de la biblioteca`);
    acts.querySelector('.ren').onclick = () => rename(li, s);
    acts.querySelector('.del').onclick = () => remove(li, s);
    li.append(a, acts); $('songs').append(li);
    if (lib.flash === s.id) { li.classList.add('flash'); li.scrollIntoView({ block: 'nearest' }); lib.flash = null; }
  });
}

/* songs being processed: one pad per stage, lit as the stage finishes */
function drawJobs() {
  $('jobs').replaceChildren(...lib.jobs.map((j) => {
    const li = document.createElement('li');
    li.className = 'job'; li.dataset.state = j.state; li.dataset.id = j.id || '';
    const head = document.createElement('div'); head.className = 'jhead';
    head.innerHTML = '<b></b><span></span>';
    head.querySelector('b').textContent = j.name.replace(/\.mp3$/i, '');
    const fetching = j.link && !(j.done || []).includes('download');
    head.querySelector('span').textContent = j.state === 'upload' ? 'Copiando a la biblioteca…' : j.state === 'queued' ? 'En cola: empieza cuando acabe la anterior'
      : j.state === 'error' ? (fetching ? 'No se pudo descargar' : 'No se pudo procesar')
      : fetching ? `Descargando el audio${j.progress != null ? ` · ${j.progress} %` : '…'}` : `Procesando en este ordenador · ${fmt(j.seconds || 0)}`;
    if (j.picked) {
      const pick = document.createElement('p'), a = document.createElement('a');
      pick.className = 'pick'; a.href = j.picked.url; a.target = '_blank'; a.rel = 'noopener'; a.textContent = `«${j.picked.title}»`;
      pick.append('Audio elegido en YouTube: ', a, ' · ¿No es esta? Pega el enlace de YouTube correcto.');
      head.append(pick);
    }
    const pads = document.createElement('ol'); pads.className = 'stages';
    for (const [key, name, c] of j.link ? [LINK_STAGE, ...STAGES] : STAGES) {
      const p = document.createElement('li'); p.style.setProperty('--c', `var(${c})`); p.textContent = name;
      p.className = (j.done || []).includes(key) ? 'done' : j.stage === key && j.state === 'running' ? 'now' : '';
      pads.append(p);
    }
    li.append(head, pads);
    if (j.state === 'error') {
      const err = document.createElement('p'); err.className = 'err'; err.textContent = j.error || '';
      const del = document.createElement('button'); del.className = 'del'; del.textContent = 'Quitar';
      del.onclick = async () => { await fetch(`/api/songs/${j.id}`, { method: 'DELETE' }); refresh(true); };
      li.append(err, del);
    }
    return li;
  }));
}

/* add: each chosen or dropped MP3 is sent to the server, which queues `dtk process` unless it is already there */
async function addFiles(files) {
  for (const f of [...files]) {
    if (!/\.mp3$/i.test(f.name)) { status(`${f.name}: solo MP3`); setTimeout(() => status(''), 4000); continue; }
    lib.jobs.push({ name: f.name, state: 'upload' }); drawJobs();
    const r = await fetch('/api/songs', { method: 'POST', headers: { 'Content-Type': 'audio/mpeg', 'X-File-Name': encodeURIComponent(f.name) }, body: f });
    const res = r.ok ? await r.json() : null;
    if (res && res.cached) { lib.flash = res.id; status(`«${f.name}» ya estaba en la biblioteca`); setTimeout(() => status(''), 4000); }
    if (!r.ok) status(`${f.name}: ${r.status} ${r.statusText}`);
    await refresh(!!(res && res.cached));
  }
}
$('file').onchange = (e) => { addFiles(e.target.files); e.target.value = ''; };
let drops = 0;
addEventListener('dragenter', (e) => { if ($('library').hidden || !e.dataTransfer.types.includes('Files')) return; drops++; body.dataset.drop = 'on'; });
addEventListener('dragleave', () => { if (--drops <= 0) { drops = 0; delete body.dataset.drop; } });
addEventListener('dragover', (e) => { if (!$('library').hidden) e.preventDefault(); });
addEventListener('drop', (e) => { e.preventDefault(); drops = 0; delete body.dataset.drop; if (!$('library').hidden) addFiles(e.dataTransfer.files); });

/* link: a YouTube video or Spotify track link; the server downloads its audio and queues `dtk process` */
const LINK_HINT = $('linkmsg').textContent;
function linkMsg(text = LINK_HINT, error = false) {
  $('linkmsg').textContent = text;
  if (error) $('linkmsg').dataset.state = 'error'; else delete $('linkmsg').dataset.state;
}
$('linkform').onsubmit = async (e) => {
  e.preventDefault();
  const url = $('link').value.trim();
  if (!url) return $('link').focus();
  linkMsg();
  const r = await fetch('/api/songs', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url }) });
  const res = await r.json().catch(() => null);
  if (!r.ok) return linkMsg((res && res.error) || `${r.status} ${r.statusText}`, true);
  $('link').value = '';
  if (res.cached) { lib.flash = res.id; status('Ese enlace ya estaba en la biblioteca'); setTimeout(() => status(''), 4000); }
  await refresh(!!res.cached);
};
$('link').oninput = () => linkMsg();

/* remove: the row asks first; yes deletes the song's folder on the server */
function remove(li, s) {
  const f = document.createElement('form');
  f.className = 'delform';
  f.innerHTML = '<p><b></b>Se borran sus pistas, su partitura y su letra de este ordenador. Tu MP3 no se toca.</p><button>Quitar</button><button type="button">Cancelar</button>';
  f.querySelector('b').textContent = `¿Quitar «${s.title}»? `;
  f.onsubmit = async (e) => { e.preventDefault(); await fetch(`/api/songs/${s.id}`, { method: 'DELETE' }); li.remove(); refresh(true); };
  f.querySelector('[type=button]').onclick = () => drawSongs();
  f.onkeydown = (e) => { if (e.key === 'Escape') drawSongs(); };
  li.replaceChildren(f); f.querySelector('button').focus();
}

/* rename: the title becomes a field; Enter or Guardar stores it in the song's meta.json, Esc leaves it */
function rename(li, s) {
  const f = document.createElement('form');
  f.className = 'renform';
  f.innerHTML = '<input maxlength="120" aria-label="Nombre de la canción"><button>Guardar</button><button type="button">Cancelar</button>';
  const input = f.querySelector('input');
  input.value = s.title;
  f.onsubmit = async (e) => {
    e.preventDefault();
    await fetch(`/api/songs/${s.id}/title`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: input.value }) });
    li.replaceChildren(); refresh(true);
  };
  f.querySelector('[type=button]').onclick = () => drawSongs();
  input.onkeydown = (e) => { if (e.key === 'Escape') drawSongs(); };
  li.replaceChildren(f); input.focus(); input.select();
}

/* ---------- open a song ---------- */
async function open(id) {
  const t0 = performance.now();
  $('library').hidden = true; $('app').hidden = false; $('play').disabled = true; status('Cargando…');
  if (!engine.node) await engine.init();
  const base = `/api/songs/${id}`, get = (f, kind) => fetch(`${base}/${f}`).then((r) => (r.ok ? r[kind]() : null));
  const [list, tex, tempo, lyrics, peaks] = await Promise.all([
    fetch('/api/songs').then((r) => r.json()), get('score.alphatex', 'text'), get('tempo.json', 'json'), get('lyrics.json', 'json'), engine.load(base)]);
  const info = list.songs.find((s) => s.id === id) || { title: id.slice(0, 12) };
  Object.assign(st, { song: readSong(tex, tempo), tempo, lyrics: lyrics || [], peaks, bar: -1, pendingA: null, loop: null });
  engine.setLoop(null);
  $('title').textContent = info.title; document.title = `${info.title} · Drum Tab Karaoke`;
  const bars = st.song.bars, first = st.song.notes[0];
  const meter = bars[Math.min(1, bars.length - 1)].beats;
  $('sub').textContent = (info.artist ? `${info.artist} · ` : '') + `${Math.round(tempo.bars[0] ? tempo.bars[0].bpm : 0)} BPM · ${meter}/4 · ${bars.length} compases` + (first ? ` · la batería entra en ${fmt(first.t)}` : '');
  $('bars').textContent = ` / ${bars.length}`;
  await layout();
  $('play').disabled = false; syncUi();
  st.loadMs = Math.round(performance.now() - t0); window.dtk.loadMs = st.loadMs;
  status(`Abierta en ${(st.loadMs / 1000).toFixed(2).replace('.', ',')} s` + (st.lyrics.length ? '' : ' · sin letra: ejecuta dtk process para generarla'));
  setTimeout(() => status(''), 4000);
}

async function layout() {
  if (st.mode === 'learn') st.boxes = drawGrid($('grid'), st.song, st.lyrics);
  else { status('Dibujando la partitura…'); st.boxes = await drawNotation($('notation'), st.song); status(''); }
  st.bar = -1;
  drawLoopBand();
}

function status(s) { $('status').textContent = s; }

/* ---------- controls ---------- */
for (const [i, [id, name, c]] of STEM_UI.entries()) {
  const d = document.createElement('div'); d.className = 'stem' + (i === 0 ? ' main' : ''); d.style.setProperty('--c', `var(${c})`);
  d.innerHTML = `<button data-mute="${i}" aria-pressed="false">${i === 0 ? 'Quitar la batería' : name}</button><input type="range" min="0" max="100" value="100" data-vol="${i}" aria-label="Volumen: ${name}">`;
  $('stems').append(d);
}
$('stems').addEventListener('click', (e) => { const b = e.target.closest('[data-mute]'); if (b) toggleMute(+b.dataset.mute); });
$('stems').addEventListener('input', (e) => { if (e.target.dataset.vol) engine.setVolume(+e.target.dataset.vol, e.target.value / 100); });
function toggleMute(i) { engine.setMute(i, !engine.muted[i]); syncUi(); }

function setSpeed(v) { engine.setSpeed(Math.max(0.5, Math.min(1, Math.round(v * 20) / 20))); syncUi(); }
$('slower').onclick = () => setSpeed(engine.speed - 0.05);
$('faster').onclick = () => setSpeed(engine.speed + 0.05);

async function togglePlay() {
  if (engine.playing) { engine.pause(); return syncUi(); }
  let from = engine.position(), countIn = null;
  if (st.loop && (from < st.loop.a || from >= st.loop.b)) from = st.loop.a;
  if (st.countIn) {
    const b = barAt(from), bar = st.song.bars[Math.max(0, b)];
    if (b >= 0) from = Math.max(0, bar.t0);
    countIn = { beats: bar.beats, every: (bar.t1 - bar.t0) / bar.beats / engine.speed };
  }
  await engine.play(countIn, from); syncUi();
}
$('play').onclick = togglePlay;
engine.onended = () => syncUi();

$('countin').onclick = () => { st.countIn = !st.countIn; syncUi(); };
$('loop-a').onclick = () => { st.pendingA = Math.max(0, st.bar); st.loop = null; engine.setLoop(null); syncUi(); };
$('loop-b').onclick = () => {
  const a = Math.min(st.pendingA ?? 0, Math.max(0, st.bar)), b = Math.max(st.pendingA ?? 0, Math.max(0, st.bar)), bars = st.song.bars;
  st.loop = { a: bars[a].t0, b: bars[b].t1, bars: [a, b] }; st.pendingA = null;
  engine.setLoop(st.loop.a, st.loop.b);
  const t = engine.position(); if (t < st.loop.a || t >= st.loop.b) engine.seek(st.loop.a);
  syncUi();
};
$('loop-clear').onclick = () => { st.loop = null; st.pendingA = null; engine.setLoop(null); syncUi(); };

async function setMode(m) { if (m === st.mode) return; st.mode = m; body.dataset.mode = m; syncUi(); await layout(); }
$('m-learn').onclick = () => setMode('learn');
$('m-music').onclick = () => setMode('music');
$('back').onclick = () => { history.pushState(null, '', location.pathname); showLibrary(); };
addEventListener('popstate', route);

function syncUi() {
  body.dataset.playing = engine.playing; body.dataset.drums = engine.muted[0] ? 'off' : 'on';
  body.dataset.loop = st.loop ? 'on' : st.pendingA != null ? 'a' : 'off';
  document.querySelectorAll('[data-mute]').forEach((b) => b.setAttribute('aria-pressed', engine.muted[+b.dataset.mute]));
  document.querySelector('[data-mute="0"]').textContent = engine.muted[0] ? 'Batería fuera' : 'Quitar la batería';
  document.querySelectorAll('[data-vol]').forEach((r) => { r.value = Math.round(engine.vol[+r.dataset.vol] * 100); });
  const bpm = st.tempo && st.tempo.bars[0] ? Math.round(st.tempo.bars[Math.max(0, st.bar)]?.bpm * engine.speed) : 0;
  $('speed').innerHTML = `${Math.round(engine.speed * 100)}%<small>${bpm} pulsos/min</small>`;
  $('slower').disabled = engine.speed <= 0.5; $('faster').disabled = engine.speed >= 1;
  $('countin').setAttribute('aria-pressed', st.countIn);
  $('m-learn').setAttribute('aria-pressed', st.mode === 'learn'); $('m-music').setAttribute('aria-pressed', st.mode === 'music');
  const lb = st.loop ? st.loop.bars : st.pendingA != null ? [st.pendingA, null] : null;
  $('looplab').textContent = lb ? (lb[1] == null ? `Bucle desde el compás ${lb[0] + 1}` : `Bucle: compases ${lb[0] + 1} a ${lb[1] + 1}`) : 'Bucle';
  drawLoopBand();
}

function drawLoopBand() {
  const lb = st.loop ? st.loop.bars : st.pendingA != null ? [st.pendingA, st.pendingA] : null, band = $('loopband');
  band.innerHTML = '';
  if (!lb || !st.boxes.length) return;
  for (let i = lb[0]; i <= lb[1]; i++) {
    const b = st.boxes[i]; if (!b) continue;
    const e = document.createElement('i'); Object.assign(e.style, { left: b.left + 'px', top: b.top + 'px', width: b.w + 'px', height: b.h + 'px' });
    band.append(e);
  }
}

/* score click = jump to that bar */
$('score').addEventListener('click', (e) => {
  const r = $('score').getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
  const i = st.boxes.findIndex((b) => b && x >= b.left && x <= b.left + b.w && y >= b.top && y <= b.top + b.h);
  if (i >= 0) seek(Math.max(0, st.song.bars[i].t0));
});
function seek(t) { engine.seek(t); st.last = t; st.bar = -1; }

/* waveform: click jumps, drag scrubs */
const ww = $('wavewrap'), wave = $('wave'), wctx = wave.getContext('2d');
let drag = null;
ww.addEventListener('pointerdown', (e) => { ww.setPointerCapture(e.pointerId); drag = { x: e.clientX, moved: false }; });
ww.addEventListener('pointermove', (e) => { if (drag && Math.abs(e.clientX - drag.x) > 3) drag.moved = true; if (drag && drag.moved) seekX(e); });
ww.addEventListener('pointerup', (e) => { if (drag) seekX(e); drag = null; });
function seekX(e) { const r = ww.getBoundingClientRect(); seek(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * engine.duration); }

function drawWave(t) {
  const d = devicePixelRatio || 1, w = wave.clientWidth, h = wave.clientHeight, p = st.peaks;
  if (wave.width !== Math.round(w * d)) { wave.width = Math.round(w * d); wave.height = Math.round(h * d); }
  wctx.setTransform(d, 0, 0, d, 0, 0); wctx.clearRect(0, 0, w, h);
  if (!p) return;
  const at = engine.duration ? t / engine.duration : 0, n = Math.floor(w / 3);
  if (st.loop) { wctx.fillStyle = 'rgba(255,176,32,.16)'; wctx.fillRect(st.loop.a / engine.duration * w, 0, (st.loop.b - st.loop.a) / engine.duration * w, h); }
  for (let i = 0; i < n; i++) {
    const v = p[Math.floor(i / n * p.length)], bh = Math.max(2, v * (h - 8));
    wctx.fillStyle = i / n < at ? css('--kick') : 'rgba(255,255,255,.22)';
    wctx.fillRect(i * 3, (h - bh) / 2, 2, bh);
  }
  wctx.fillStyle = '#fff'; wctx.shadowColor = '#fff'; wctx.shadowBlur = 12; wctx.fillRect(at * w - 1, 0, 2, h); wctx.shadowBlur = 0;
}

/* keyboard: space play, arrows ±2 s (Shift ±10 s), M drums, A/B/Esc loop, +/- speed, Home start */
addEventListener('keydown', (e) => {
  if (e.target.matches('input') || $('app').hidden) return;
  const k = e.key;
  if (k === ' ') togglePlay();
  else if (k === 'ArrowLeft' || k === 'ArrowRight') seek(engine.position() + (k === 'ArrowRight' ? 1 : -1) * (e.shiftKey ? 10 : 2));
  else if (k === 'm' || k === 'M') toggleMute(0);
  else if (k === 'a' || k === 'A') $('loop-a').click();
  else if (k === 'b' || k === 'B') $('loop-b').click();
  else if (k === 'Escape') $('loop-clear').click();
  else if (k === '+' || k === '=') setSpeed(engine.speed + 0.05);
  else if (k === '-') setSpeed(engine.speed - 0.05);
  else if (k === 'Home') seek(st.loop ? st.loop.a : 0);
  else return;
  e.preventDefault();
});

/* lyrics/score splitter */
const split = $('split');
split.addEventListener('pointerdown', (e) => {
  split.setPointerCapture(e.pointerId); split.classList.add('drag');
  const y0 = e.clientY, h0 = $('lyrpanel').offsetHeight;
  const mv = (ev) => { $('app').style.setProperty('--lyr-h', Math.max(70, Math.min(innerHeight * 0.5, h0 + ev.clientY - y0)) + 'px'); st.lyrLine = -2; };
  split.addEventListener('pointermove', mv);
  split.addEventListener('pointerup', () => { split.classList.remove('drag'); split.removeEventListener('pointermove', mv); layout(); }, { once: true });
});
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (st.song) layout(); sizeFx(); }, 200); });

/* ---------- per frame ---------- */
function barAt(t) {
  const bars = st.song.bars; if (t < bars[0].t0) return -1;
  let lo = 0, hi = bars.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (bars[m].t0 <= t) lo = m; else hi = m - 1; }
  return lo;
}

function moveCursor(t) {
  const i = Math.max(0, barAt(t)), b = st.boxes[i], bar = st.song.bars[i];
  if (!b) return;
  const tick = Math.max(0, Math.min(bar.ticks, st.song.map.tick(t) - bar.tick));
  const x = t < bar.t0 ? b.x0 : b.xAt(tick);
  Object.assign($('playhead').style, { display: 'block', left: x - 1 + 'px', top: b.top + 'px', height: b.h + 'px' });
  window.dtk.cursor = { t, bar: i, x, at: performance.now() };
  if (i === st.bar) return;
  st.bar = i;
  Object.assign($('cursor').style, { display: 'block', left: b.left - 4 + 'px', top: b.top - 4 + 'px', width: b.w + 8 + 'px', height: b.h + 8 + 'px' });
  $('barno').textContent = i + 1;
  $('section').textContent = b.name || (i < introBars(st.song) ? 'Intro' : `Sección ${Math.floor(i / SECTION) + 1}`);
  keepVisible(b);
  syncUi();
}

/* page turn: scroll only when the current row leaves the view */
function keepVisible(b) {
  const wrap = $('scorewrap'), top = b.top - 30, bottom = b.top + b.h + 10;
  if (top >= wrap.scrollTop && bottom <= wrap.scrollTop + wrap.clientHeight) return;
  wrap.scrollTo({ top: b.sec && b.sec.offsetHeight <= wrap.clientHeight ? b.sec.offsetTop : top, behavior: 'smooth' });
}

/* lyrics: previous line, the sung line filling word by word, the next two */
function lyrics(t) {
  const L = st.lyrics, box = $('lyrics');
  if (!L.length) { if (st.lyrLine !== 'none') { st.lyrLine = 'none'; box.innerHTML = '<p class="l none">Letra todavía no generada</p>'; fitLyrics(); } return; }
  let li = -1;
  for (let k = 0; k < L.length; k++) if (L[k].t - 0.6 <= t) li = k;
  const rest = li >= 0 && t > L[li].e + 3, key = rest ? li + 0.5 : li;  // 3 s after a line ends: a rest until the next
  if (key !== st.lyrLine) {
    st.lyrLine = key; box.innerHTML = '';
    const line = (cls, text) => { const p = document.createElement('p'); p.className = 'l ' + cls; if (text != null) p.textContent = text; box.append(p); return p; };
    const txt = (l) => l.words.map((w) => w.w).join(' ');
    if (rest) line('prev', txt(L[li]));
    else if (li > 0) line('prev', txt(L[li - 1]));
    const cur = line('cur');
    if (li >= 0 && !rest) L[li].words.forEach((w, i) => { if (i) cur.append(' '); const s = document.createElement('span'); s.textContent = w.w; cur.append(s); });
    else cur.textContent = '♪';
    for (let k = 1; k <= 2; k++) if (L[li + k]) line('next', txt(L[li + k]));
    fitLyrics();
  }
  if (li < 0 || rest) return;
  box.querySelectorAll('.cur span').forEach((s, k) => {
    const w = L[li].words[k], p = Math.max(0, Math.min(1, (t - w.t) / ((w.e - w.t) || 0.1)));
    s.className = t >= w.e ? 'sung' : t >= w.t ? 'now' : '';
    s.style.setProperty('--p', p.toFixed(3));
  });
}
function fitLyrics() {
  const box = $('lyrics'), ls = [...box.children]; if (!ls.length) return;
  const units = ls.reduce((u, l) => u + (l.classList.contains('cur') ? 1.7 : l.classList.contains('prev') ? 0.8 : 1), 0);
  let f = Math.max(12, Math.min(40, (box.clientHeight - 8) / (units * 1.2)));
  box.style.setProperty('--lf', f + 'px');
  while (f > 12 && ls.some((l) => l.scrollWidth > box.clientWidth)) { f -= 1; box.style.setProperty('--lf', f + 'px'); }
}

/* hits crossed since the last frame: lane pads, glows on the notes, light from above */
function hits(from, to) {
  if (to < from || to - from > 0.25) return;
  for (const n of st.song.notes) {
    if (n.t <= from) continue; if (n.t > to) break;
    st.heat[n.lane] = 1;
    const b = st.boxes[n.bar]; if (!b) continue;
    const g = document.createElement('i'); g.className = 'glow'; g.style.left = b.noteX(n.tick) + 'px'; g.style.top = b.yAt(n.lane) + 'px';
    g.style.setProperty('--c', css(LANES[n.lane].c)); $('score').append(g); st.glows.push({ g, t: performance.now(), c: css(LANES[n.lane].c) });
  }
}
function fade() {
  const now = performance.now();
  for (let i = st.glows.length - 1; i >= 0; i--) {
    const { g, t, c } = st.glows[i], age = (now - t) / 450;
    if (age >= 1) { g.remove(); st.glows.splice(i, 1); continue; }
    g.style.background = `radial-gradient(circle, rgba(255,255,255,${0.9 * (1 - age)}) 0, ${c}${Math.round(160 * (1 - age)).toString(16).padStart(2, '0')} 38%, transparent 70%)`;
    g.style.transform = `scale(${0.7 + age})`;
  }
  document.querySelectorAll('.legend span').forEach((s, i) => s.style.setProperty('--h', st.heat[i].toFixed(2)));
  st.heat = st.heat.map((h) => h * 0.86);
}

const fx = $('fx'), g = fx.getContext('2d');
function sizeFx() { const d = Math.min(2, devicePixelRatio || 1); fx.width = innerWidth * d; fx.height = innerHeight * d; g.setTransform(d, 0, 0, d, 0, 0); }
sizeFx();
function rgba(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; }
/* C Foco's rig: one fan of light per piece, from the top edge down onto its pad */
function drawFx() {
  const W = innerWidth, H = innerHeight, pads = document.querySelectorAll('.legend span'), off = engine.muted[0];
  g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H);
  g.globalCompositeOperation = 'lighter';
  pads.forEach((p, i) => {
    const r = p.getBoundingClientRect(), c = css(LANES[i].c), h = 0.035 + st.heat[i] * (off ? 0.1 : 0.32);
    const top = W * (0.12 + i * 0.19), x = r.left + r.width / 2, y = r.top + r.height / 2, rad = r.width * 0.9;
    const gr = g.createLinearGradient(top, 0, x, y); gr.addColorStop(0, rgba(c, h)); gr.addColorStop(0.8, rgba(c, h * 0.3)); gr.addColorStop(1, rgba(c, 0));
    g.fillStyle = gr; g.beginPath(); g.moveTo(top - 10, 0); g.lineTo(top + 10, 0); g.lineTo(x + rad, y); g.lineTo(x - rad, y); g.fill();
  });
}

/* the library's rig: a warm spot on the add button, one fan per stage being worked on */
function drawLibFx() {
  const W = innerWidth, H = innerHeight, pulse = 0.5 + 0.5 * Math.sin(performance.now() / 380);
  g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H);
  g.globalCompositeOperation = 'lighter';
  const spot = (el, c, h, top) => {
    const r = el.getBoundingClientRect(); if (r.bottom < 0 || r.top > H) return;
    const x = r.left + r.width / 2, y = r.top + r.height / 2, rad = r.width * 0.75;
    const gr = g.createLinearGradient(top, 0, x, y); gr.addColorStop(0, rgba(c, h)); gr.addColorStop(0.85, rgba(c, h * 0.35)); gr.addColorStop(1, rgba(c, 0));
    g.fillStyle = gr; g.beginPath(); g.moveTo(top - 12, 0); g.lineTo(top + 12, 0); g.lineTo(x + rad, y); g.lineTo(x - rad, y); g.fill();
  };
  const drop = body.dataset.drop === 'on';
  const add = $('add').getBoundingClientRect();
  spot($('add'), css('--snare'), drop ? 0.5 : 0.16, add.left + add.width * 0.75);
  document.querySelectorAll('.stages li.now').forEach((p) => { const r = p.getBoundingClientRect(); spot(p, css(p.style.getPropertyValue('--c').slice(4, -1)), 0.12 + 0.16 * pulse, r.left + r.width * 0.8); });
}

function frame() {
  if ($('app').hidden && !$('library').hidden) drawLibFx();
  if (st.song && !$('app').hidden) {
    const t = engine.position();
    $('time').textContent = `${fmt(t)} / ${fmt(engine.duration)}`;
    drawWave(t); moveCursor(t); lyrics(t);
    if (engine.playing) hits(st.last, t);
    st.last = t;
    fade(); drawFx();
    const lv = engine.takeLevels();
    document.querySelectorAll('.stem button').forEach((b, i) => b.style.setProperty('--lv', lv[i].toFixed(2)));
    $('count').textContent = engine.playing && engine.count ? engine.count : '';
    if (!engine.playing && body.dataset.playing === 'true') syncUi();
  }
  requestAnimationFrame(frame);
}

$('legend').innerHTML = LANES.map((l) => `<span style="--c:var(${l.c})"><i></i><b>${l.name}</b><em>${l.what}</em></span>`).join('');

function route() {
  const id = new URLSearchParams(location.search).get('song');
  if (id) open(id).catch((e) => status('No se pudo abrir la canción: ' + e.message)); else showLibrary();
}
route();
requestAnimationFrame(frame);

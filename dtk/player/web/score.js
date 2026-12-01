/* The drum score: score.alphatex read by alphaTab into bars of notes, timed by tempo.json; drawn as Daniel's
   16th lanes (Drum Learning) or as alphaTab notation (Music Mode), with the geometry the cursor needs. */
const T16 = 240;   // alphaTab ticks per 16th (960 per quarter)
export const SECTION = 8;

/** Lanes top to bottom, as on the staff; GM drum notes per lane. */
export const LANES = [
  { key: 'cym', name: 'Platos', what: 'choque y ride', c: '--cym', midi: [49, 51, 52, 53, 55, 57, 59] },
  { key: 'hat', name: 'Hi-hat', what: 'el «tic», mano derecha', c: '--hat', midi: [42, 44, 46] },
  { key: 'tom', name: 'Toms', what: 'redobles', c: '--tom', midi: [41, 43, 45, 47, 48, 50] },
  { key: 'snare', name: 'Caja', what: 'el «pa», tiempos 2 y 4', c: '--snare', midi: [37, 38, 40] },
  { key: 'kick', name: 'Bombo', what: 'el «pum», con el pie', c: '--kick', midi: [35, 36] },
];
const LANE_OF = new Map(LANES.flatMap((l, i) => l.midi.map((m) => [m, i])));
const COUNT = ['', 'e', 'y', 'a'];

/** Piecewise-linear map between song seconds and score ticks, from tempo.json's beats. */
export function timeMap(tempo) {
  const pts = tempo.beats.map((b) => [b.time_s, b.tick]);
  pts.push([tempo.end_s, tempo.end_tick]);
  const interp = (x, a, b) => {
    if (x <= pts[0][a]) return pts[0][b] + (pts.length > 1 ? (x - pts[0][a]) * (pts[1][b] - pts[0][b]) / (pts[1][a] - pts[0][a]) : 0);
    let lo = 0, hi = pts.length - 1;
    if (x >= pts[hi][a]) return pts[hi][b];
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (pts[m][a] <= x) lo = m; else hi = m; }
    const [p, q] = [pts[lo], pts[hi]];
    return p[b] + (x - p[a]) * (q[b] - p[b]) / ((q[a] - p[a]) || 1);
  };
  return { tick: (t) => interp(t, 0, 1), time: (k) => interp(k, 1, 0) };
}

/** alphaTab score + bars [{i, tick, ticks, beats, t0, t1, notes: [{tick, lane, open, t}]}] + all notes by time. */
export function readSong(tex, tempo) {
  const imp = new alphaTab.importer.AlphaTexImporter();
  imp.initFromString(tex, new alphaTab.Settings());
  const score = imp.readScore(), map = timeMap(tempo), track = score.tracks[0], arts = track.percussionArticulations;
  const bars = score.masterBars.map((mb, i) => ({ i, tick: mb.start, ticks: mb.calculateDuration(), beats: mb.timeSignatureNumerator,
    t0: map.time(mb.start), t1: map.time(mb.start + mb.calculateDuration()), notes: [] }));
  const notes = [];
  track.staves[0].bars.forEach((bar, i) => {
    for (const v of bar.voices) for (const beat of v.beats) for (const n of beat.notes) {
      const midi = arts[n.percussionArticulation] ? arts[n.percussionArticulation].outputMidiNumber : -1, lane = LANE_OF.get(midi);
      if (lane == null) continue;
      if (alphaTab.model.NoteStyle) {
        n.style = new alphaTab.model.NoteStyle();
        n.style.colors.set(alphaTab.model.NoteSubElement.StandardNotationNoteHead, alphaTab.model.Color.fromJson(css(LANES[lane].c)));
      }
      const note = { bar: i, tick: beat.playbackStart, lane, open: midi === 46, t: map.time(bars[i].tick + beat.playbackStart) };
      bars[i].notes.push(note); notes.push(note);
    }
  });
  notes.sort((a, b) => a.t - b.t);
  return { score, bars, notes, map };
}

export const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const fmt = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');

/** Words sung inside bar i. */
function wordsIn(song, lyrics, i) {
  const b = song.bars[i];
  return lyrics.flatMap((l) => l.words).filter((w) => w.t >= b.t0 && w.t < b.t1).map((w) => w.w).join(' ');
}

/** Index of the first bar with a note: the bars before it are the intro. */
export const introBars = (song) => Math.max(0, song.bars.findIndex((b) => b.notes.length));

/** `n` boxes side by side over one box (the bars of a multi-bar rest or of the intro row), time-linear inside each. */
function splitBox(b, n, bars) {
  const w = (b.x1 - b.x0) / n;
  return Array.from({ length: n }, (_, k) => {
    const x0 = b.x0 + k * w, ticks = bars[k].ticks;
    const xAt = (tick) => x0 + w * Math.max(0, Math.min(1, tick / ticks));
    return { ...b, left: k ? x0 : b.left, w: k ? w : x0 + w - b.left, x0, x1: x0 + w, xAt, noteX: xAt };
  });
}

/** Drum Learning: the intro as one row, then lanes of 16th cells (32nds in a bar that has them), sections of
    8 bars. Returns per-bar boxes in score coordinates. */
export function drawGrid(el, song, lyrics) {
  const GUT = 70, LH = 18, GAP = 5, TOP = 40, H = TOP + LANES.length * (LH + GAP) + 30;
  const avail = el.clientWidth - GUT;
  const perRow = Math.max(1, Math.min(4, Math.floor(avail / 380))), W = avail / perRow;
  const html = [], layout = [], intro = introBars(song);
  if (intro) {
    const IH = 58, x0 = GUT + 8, x1 = el.clientWidth - 8, last = song.bars[intro - 1], w = (x1 - x0) / intro, svg = [];
    svg.push(`<text class="intro" x="${x0}" y="16"><tspan>Intro</tspan> · ${intro} ${intro === 1 ? 'compás' : 'compases'} sin batería · ${fmt(Math.max(0, song.bars[0].t0))}–${fmt(last.t1)}</text>`);
    for (let k = 0; k < intro; k++) {
      svg.push(`<rect class="cell" x="${x0 + k * w + 1}" y="26" width="${w - 2}" height="14" rx="4"/>`);
      if (w > 22) svg.push(`<text class="num" x="${x0 + k * w + 5}" y="54">${k + 1}</text>`);
    }
    html.push(`<div class="sec introsec"><svg width="${el.clientWidth}" height="${IH}">${svg.join('')}</svg></div>`);
    layout.push({ sec: 0, intro: true, x: GUT, y: 22, w: x1 - GUT, h: 22, x0, x1, step: T16, cw: w, laneY: () => 33 });
  }
  for (let s0 = intro; s0 < song.bars.length; s0 += SECTION) {
    const part = song.bars.slice(s0, s0 + SECTION), rows = Math.ceil(part.length / perRow), svg = [], sec = html.length;
    part.forEach((bar, j) => {
      const col = j % perRow, row = Math.floor(j / perRow), x = GUT + col * W, y = row * H;
      const step = bar.notes.some((n) => n.tick % T16 && n.tick % (T16 / 2) === 0) ? T16 / 2 : T16, per = 960 / step;
      const cells = Math.max(1, Math.round(bar.ticks / step)), x0 = x + 8, cw = (W - 16) / cells;
      svg.push(`<text class="num" x="${x + 8}" y="${y + 11}">${bar.i + 1}</text>`);
      for (let c = 0; c < cells; c++) {
        const on = c % per === 0, sub = (c % per) * 4 / per;
        const label = on ? c / per + 1 : Number.isInteger(sub) ? COUNT[sub] : '';
        if (label !== '') svg.push(`<text class="cnt${on ? ' on' : ''}" x="${x0 + (c + 0.5) * cw}" y="${y + TOP - 6}">${label}</text>`);
      }
      LANES.forEach((ln, r) => {
        const yy = y + TOP + r * (LH + GAP);
        if (col === 0) svg.push(`<text class="lane" x="${GUT - 10}" y="${yy + 13}" style="fill:var(${ln.c})">${ln.name}</text>`);
        for (let c = 0; c < cells; c++) svg.push(`<rect class="cell${c % per === 0 ? ' beat' : ''}" x="${x0 + c * cw + 1}" y="${yy}" width="${cw - 2}" height="${LH}" rx="4"/>`);
      });
      for (const n of bar.notes) {
        const nx = x0 + (n.tick / step) * cw + 1, ny = y + TOP + n.lane * (LH + GAP), c = `var(${LANES[n.lane].c})`;
        svg.push(n.open ? `<rect class="hit open" x="${nx + 1.5}" y="${ny + 1.5}" width="${cw - 5}" height="${LH - 3}" rx="5" style="stroke:${c}"/>`
          : `<rect class="hit" x="${nx}" y="${ny}" width="${cw - 2}" height="${LH}" rx="5" style="fill:${c}"/>`);
      }
      svg.push(`<line class="sepl" x1="${x + W - 1}" x2="${x + W - 1}" y1="${y + TOP - 18}" y2="${y + TOP + LANES.length * (LH + GAP)}"/>`);
      const words = wordsIn(song, lyrics, bar.i);
      if (words) {
        const max = Math.floor((W - 20) / 7.5);
        svg.push(`<text class="words" x="${x0}" y="${y + H - 10}">${esc(words.length > max ? words.slice(0, max - 1) + '…' : words)}</text>`);
      }
      layout.push({ sec, name: `Sección ${sec + (intro ? 0 : 1)}`, x, y, w: W, h: H - 22, x0, x1: x0 + cells * cw, cw, step, laneY: (r) => y + TOP + r * (LH + GAP) + LH / 2 });
    });
    html.push(`<div class="sec"><div class="sechead"><b>Sección ${sec + (intro ? 0 : 1)}</b> compases ${s0 + 1}–${s0 + part.length} · ${fmt(Math.max(0, part[0].t0))}</div>` +
      `<svg width="${el.clientWidth}" height="${rows * H}">${svg.join('')}</svg></div>`);
  }
  el.innerHTML = html.join('');
  const secs = el.querySelectorAll('.sec svg'), origin = el.parentElement.getBoundingClientRect();
  return layout.flatMap((b) => {
    const svg = secs[b.sec], r = svg.getBoundingClientRect(), top = r.top - origin.top, left = r.left - origin.left;
    const box = { left: left + b.x, top: top + b.y, w: b.w, h: b.h, x0: left + b.x0, x1: left + b.x1, name: b.name || 'Intro',
      sec: svg.parentElement, xAt: (tick) => left + b.x0 + (tick / b.step) * b.cw, noteX: (tick) => left + b.x0 + (tick / b.step + 0.5) * b.cw, yAt: (lane) => top + b.laneY(lane) };
    return b.intro ? splitBox(box, intro, song.bars) : [box];
  });
}

/** Music Mode: alphaTab notation, white on the dark stage; resolves to per-bar boxes once rendered. */
export function drawNotation(el, song) {
  return new Promise((resolve) => {
    const c = (hex) => alphaTab.model.Color.fromJson(hex);
    if (!el.api) {
      el.api = new alphaTab.AlphaTabApi(el, {
        core: { engine: 'svg', useWorkers: false, enableLazyLoading: false, includeNoteBounds: true, fontDirectory: '/vendor/alphatab/font/' },
        player: { enablePlayer: false },
        display: { layoutMode: 'Page', scale: 1.1, staveProfile: 'Score', justifyLastSystem: false, padding: [10, 0, 30, 0],
          resources: { mainGlyphColor: c('#ffffff'), secondaryGlyphColor: c('#ffffffaa'), staffLineColor: c('#ffffff55'), barSeparatorColor: c('#ffffff66'), barNumberColor: c('#ffffff88'), scoreInfoColor: c('#ffffff') } },
        notation: { elements: { scoreTitle: false, scoreSubTitle: false, scoreArtist: false, scoreAlbum: false, scoreWords: false, scoreMusic: false, trackNames: false, effectTempo: false, effectDynamics: false } },
      });
    }
    const api = el.api;
    const done = () => {
      api.postRenderFinished.off(done);
      const lookup = api.renderer.boundsLookup, boxes = [], ox = el.offsetLeft, oy = el.offsetTop;
      for (const sys of lookup.staffSystems) for (const mb of sys.bars) {
        const r = mb.realBounds, v = mb.visualBounds, beats = [];
        for (const b of mb.bars) for (const bt of b.beats) beats.push([bt.beat.playbackStart, bt.onNotesX]);
        beats.sort((a, b) => a[0] - b[0]);
        const ticks = song.bars[mb.index] ? song.bars[mb.index].ticks : 3840;
        const xs = [[0, r.x], ...beats.filter((b) => b[0] > 0), [ticks, r.x + r.w]];
        if (beats.length && beats[0][0] === 0) xs[0] = [0, beats[0][1]];
        boxes[mb.index] = { left: ox + r.x, top: oy + v.y - 6, w: r.w, h: v.h + 12, x0: ox + xs[0][1], x1: ox + r.x + r.w, sec: null,
          xAt: (tick) => { let k = 0; while (k + 2 < xs.length && xs[k + 1][0] <= tick) k++; const [a, b] = [xs[k], xs[k + 1]]; return ox + a[1] + (b[1] - a[1]) * Math.max(0, Math.min(1, (tick - a[0]) / ((b[0] - a[0]) || 1))); },
          yAt: () => oy + v.y + v.h / 2 };
        boxes[mb.index].noteX = boxes[mb.index].xAt;
      }
      // a multi-bar rest draws one bar: its box is shared out over the bars it stands for
      for (let i = 0; i < song.bars.length; i++) {
        if (boxes[i] || !boxes[i - 1]) continue;
        let n = 1; while (i + n < song.bars.length && !boxes[i + n]) n++;
        boxes.splice(i - 1, n + 1, ...splitBox(boxes[i - 1], n + 1, song.bars.slice(i - 1, i + n)));
      }
      // alphaTab drops the beat text on a multi-bar rest: the intro gets its label here
      const intro = introBars(song), tag = el.parentElement.querySelector('.introtag') || el.parentElement.appendChild(document.createElement('div'));
      tag.className = 'introtag'; tag.hidden = !intro || !boxes[0];
      if (!tag.hidden) {
        tag.textContent = `Intro · ${intro} ${intro === 1 ? 'compás' : 'compases'}`;
        Object.assign(tag.style, { left: boxes[0].left + 'px', top: boxes[0].top + boxes[0].h - 18 + 'px' });
      }
      resolve(boxes);
    };
    api.postRenderFinished.on(done);
    api.renderScore(song.score, [0]);
  });
}

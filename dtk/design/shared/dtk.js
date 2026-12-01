/* DTK design demo engine: made-up song, alphaTex, Web Audio groove, transport, score cursor. */
(function () {
  const SPB = 16, BPM = 108, STEP = 60 / BPM / 4;
  const PIECES = ['kick', 'snare', 'hat', 'open', 'crash', 'ride', 'tom1', 'tom2', 'tom3'];
  const ART = { kick: 36, snare: 38, hat: 42, open: 46, crash: 49, ride: 51, tom1: 48, tom2: 47, tom3: 43 };

  const V0 = { crash: 'x...............', hat: '..x.x.x.x.x.x.x.', snare: '....x.......x...', kick: 'x.....x.x.......' };
  const V1 = { hat: 'x.x.x.x.x.x.x.x.', snare: '....x.......x...', kick: 'x.....x.x.......' };
  const V2 = { hat: 'x.x.x.x.x.x.x.x.', snare: '....x.......x...', kick: 'x.....x.x.x.....' };
  const V4 = { hat: 'x.x.x.x.x.x.x...', open: '..............x.', snare: '....x.......x...', kick: 'x.....x.x.x.....' };
  const F1 = { hat: 'x.x.x.x.........', snare: '....x...xx......', tom1: '..........xx....', tom2: '............xx..', tom3: '..............xx', kick: 'x.....x.x...x...' };
  const C1 = { crash: 'x...............', ride: '..x.x.x.x.x.x.x.', snare: '....x.......x...', kick: 'x..x..x...x.x...' };
  const C2 = { ride: 'x.x.x.x.x.x.x.x.', snare: '....x.......x...', kick: 'x..x..x...x.x...' };
  const F2 = { snare: 'xxxx..........x.', tom1: '....xxxx........', tom2: '........xxxx....', tom3: '............xx..', kick: 'x...x...x...x.x.' };
  const BARS = [V0, V2, V1, V4, V1, V2, V1, F1, C1, C2, C2, C2, C1, C2, C2, F2];
  const TOTAL = BARS.length * SPB;

  const CHORDS = [[45, [57, 60, 64]], [41, [57, 60, 65]], [48, [55, 60, 64]], [43, [55, 59, 62]]];
  // [text, [word, step, length, midi]...] per two-bar line
  const LINES = [
    ['Suena el lunes de cristal', [['Suena', 0, 3, 64], ['el', 4, 2, 64], ['lunes', 6, 4, 67], ['de', 10, 2, 64], ['cristal', 12, 9, 62]]],
    ['y la calle tiembla al compás', [['y', 2, 2, 60], ['la', 4, 2, 62], ['calle', 6, 4, 64], ['tiembla', 10, 4, 67], ['al', 14, 2, 64], ['compás', 16, 9, 62]]],
    ['cuento hasta cuatro, vuelvo a entrar', [['cuento', 0, 4, 64], ['hasta', 4, 4, 64], ['cuatro,', 8, 5, 67], ['vuelvo', 14, 4, 69], ['a', 18, 2, 67], ['entrar', 20, 8, 64]]],
    ['y nadie me puede frenar', [['y', 2, 2, 60], ['nadie', 4, 4, 62], ['me', 8, 2, 64], ['puede', 10, 5, 62], ['frenar', 16, 10, 57]]],
    ['Dale, dale al corazón', [['Dale,', 0, 4, 69], ['dale', 4, 4, 69], ['al', 8, 2, 67], ['corazón', 10, 12, 72]]],
    ['que retumbe el callejón', [['que', 2, 2, 67], ['retumbe', 4, 6, 69], ['el', 10, 2, 67], ['callejón', 12, 12, 64]]],
    ['si me pierdo en el redoble', [['si', 0, 2, 69], ['me', 2, 2, 69], ['pierdo', 4, 4, 72], ['en', 8, 2, 69], ['el', 10, 2, 67], ['redoble', 12, 10, 69]]],
    ['tráeme de vuelta al sol', [['tráeme', 0, 5, 67], ['de', 6, 2, 69], ['vuelta', 8, 5, 72], ['al', 14, 2, 69], ['sol', 16, 9, 69]]],
  ].map(([text, w], i) => ({ text, start: i * 32, words: w.map(([t, s, len, midi]) => ({ text: t, step: i * 32 + s, len, midi })) }));

  const song = {
    title: 'Lunes de cristal', artist: 'Vértigo Norte', bpm: BPM, key: 'La menor', bars: BARS.length, spb: SPB, total: TOTAL,
    lines: LINES, sections: [{ name: 'Estrofa', bar: 0 }, { name: 'Estribillo', bar: 8 }],
    stems: [['drums', 'Batería'], ['bass', 'Bajo'], ['vox', 'Voz'], ['rest', 'Resto']],
  };

  const EVENTS = [];
  for (let s = 0; s < TOTAL; s++) {
    const bar = Math.floor(s / SPB), i = s % SPB, ev = [], chorus = bar >= 8;
    for (const p of PIECES) if (BARS[bar][p] && BARS[bar][p][i] === 'x') ev.push({ stem: 'drums', piece: p });
    const [root, triad] = CHORDS[bar % 4];
    if (i % 2 === 0) ev.push({ stem: 'bass', midi: root + (chorus && i % 4 === 2 ? 12 : 0), len: 1.7 });
    if (i === 0) ev.push({ stem: 'rest', chord: triad, len: 15 });
    if (chorus && i % 2 === 0) ev.push({ stem: 'rest', pluck: triad[(i / 2) % 3] + 12 });
    EVENTS.push(ev);
  }
  for (const l of LINES) for (const w of l.words) EVENTS[w.step].push({ stem: 'vox', midi: w.midi, len: w.len });

  /** Builds the alphaTex of the drum part from the same pattern the synth plays. */
  function alphaTex() {
    const names = { kick: 'K', snare: 'S', hat: 'H', open: 'O', crash: 'C', ride: 'R', tom1: 'T1', tom2: 'T2', tom3: 'T3' };
    const at = (s) => { const n = EVENTS[s].filter((e) => e.piece).map((e) => names[e.piece]); return n.length ? (n.length > 1 ? `(${n.join(' ')})` : n[0]) : 'r'; };
    const bars = BARS.map((_, b) => {
      let out = '';
      for (let q = 0; q < 4; q++) {
        for (let h = 0; h < 2; h++) {
          const s = b * SPB + q * 4 + h * 2;
          out += at(s + 1) === 'r' ? `${at(s)}.8 ` : `${at(s)}.16 ${at(s + 1)}.16 `;
        }
      }
      return out;
    });
    const arts = PIECES.map((p) => `\\articulation ${names[p]} ${ART[p]}`).join(' ');
    return `\\tempo ${BPM}\n.\n\\track "Bateria" \\instrument percussion \\clef neutral ${arts}\n${bars.join('|\n')}`;
  }

  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

  /** Creates the synth and transport on an AudioContext (live or offline). */
  function createPlayer(ctx) {
    const master = ctx.createGain(); master.gain.value = 0.7;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    const post = ctx.createGain(); post.gain.value = 0.72;
    master.connect(comp).connect(post).connect(ctx.destination);
    const verb = ctx.createConvolver(), ir = ctx.createBuffer(2, ctx.sampleRate * 1.6, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3); }
    verb.buffer = ir; verb.connect(master);
    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    { const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const stems = {}, vol = {}, muted = {};
    for (const [name, send] of [['drums', 0.1], ['bass', 0], ['vox', 0.3], ['rest', 0.3]]) {
      const g = ctx.createGain(), s = ctx.createGain(); s.gain.value = send;
      g.connect(master); g.connect(s).connect(verb); stems[name] = g; vol[name] = 1; muted[name] = false;
    }
    let bus = null, playing = false, speed = 1, loop = null, nextStep = 0, nextTime = 0, pausedPos = 0, queue = [];

    const amp = (dest, t, peak, attack, decay) => {
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
      g.connect(dest); return g;
    };
    const osc = (type, f, t, dur, dest) => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.connect(dest); o.start(t); o.stop(t + dur); return o; };
    const hiss = (t, dur, type, f, q, dest) => {
      const n = ctx.createBufferSource(), fl = ctx.createBiquadFilter(); n.buffer = noise; fl.type = type; fl.frequency.value = f; fl.Q.value = q;
      n.connect(fl).connect(dest); n.start(t, Math.random()); n.stop(t + dur);
    };
    const drum = {
      kick(t, d) { osc('sine', 165, t, 0.4, amp(d, t, 1, 0.002, 0.33)).frequency.exponentialRampToValueAtTime(46, t + 0.1); hiss(t, 0.02, 'highpass', 2500, 0.5, amp(d, t, 0.25, 0.001, 0.015)); },
      snare(t, d) { hiss(t, 0.25, 'bandpass', 2100, 0.5, amp(d, t, 0.75, 0.001, 0.19)); osc('triangle', 200, t, 0.15, amp(d, t, 0.5, 0.001, 0.1)).frequency.exponentialRampToValueAtTime(150, t + 0.08); },
      hat(t, d) { hiss(t, 0.08, 'highpass', 8200, 0.7, amp(d, t, 0.26, 0.001, 0.045)); },
      open(t, d) { hiss(t, 0.45, 'highpass', 7600, 0.7, amp(d, t, 0.26, 0.001, 0.36)); },
      crash(t, d) { hiss(t, 1.9, 'highpass', 4800, 0.4, amp(d, t, 0.42, 0.002, 1.6)); hiss(t, 0.5, 'bandpass', 9500, 2, amp(d, t, 0.2, 0.001, 0.4)); },
      ride(t, d) { hiss(t, 0.5, 'bandpass', 7200, 3, amp(d, t, 0.3, 0.001, 0.4)); osc('square', 5370, t, 0.3, amp(d, t, 0.025, 0.001, 0.25)); },
      tom(t, d, f) { osc('sine', f * 1.6, t, 0.4, amp(d, t, 0.85, 0.002, 0.3)).frequency.exponentialRampToValueAtTime(f, t + 0.12); },
      tom1(t, d) { drum.tom(t, d, 185); }, tom2(t, d) { drum.tom(t, d, 135); }, tom3(t, d) { drum.tom(t, d, 92); },
    };
    function voice(e, t, dur) {
      const d = bus[e.stem];
      if (e.piece) return drum[e.piece](t, d);
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass';
      if (e.stem === 'bass') {
        const len = e.len * dur; lp.frequency.setValueAtTime(900, t); lp.frequency.exponentialRampToValueAtTime(260, t + len);
        lp.connect(amp(d, t, 0.5, 0.005, len)); osc('sawtooth', hz(e.midi), t, len + 0.05, lp); osc('sine', hz(e.midi), t, len + 0.05, lp);
      } else if (e.chord) {
        const len = e.len * dur, g = ctx.createGain(); lp.frequency.value = 1100;
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.05, t + 0.25); g.gain.setValueAtTime(0.05, t + len); g.gain.linearRampToValueAtTime(0.0001, t + len + 0.3);
        lp.connect(g).connect(d);
        for (const m of e.chord) for (const det of [-8, 8]) osc('sawtooth', hz(m), t, len + 0.35, lp).detune.value = det;
      } else if (e.pluck) {
        lp.frequency.setValueAtTime(3200, t); lp.frequency.exponentialRampToValueAtTime(600, t + 0.2);
        lp.connect(amp(d, t, 0.07, 0.003, 0.22)); osc('square', hz(e.pluck), t, 0.3, lp);
      } else {
        const len = e.len * dur, g = ctx.createGain(); lp.type = 'bandpass'; lp.frequency.value = 1300; lp.Q.value = 0.8;
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.5, t + 0.04); g.gain.setValueAtTime(0.5, t + len * 0.8); g.gain.linearRampToValueAtTime(0.0001, t + len);
        lp.connect(g).connect(d);
        const o = osc('sawtooth', hz(e.midi), t, len + 0.02, lp), o2 = osc('triangle', hz(e.midi), t, len + 0.02, lp);
        const lfo = ctx.createOscillator(), depth = ctx.createGain(); lfo.frequency.value = 5.5;
        depth.gain.setValueAtTime(0, t); depth.gain.linearRampToValueAtTime(14, t + 0.3);
        lfo.connect(depth); depth.connect(o.detune); depth.connect(o2.detune); lfo.start(t); lfo.stop(t + len + 0.02);
      }
    }
    function newBus() {
      killBus(); bus = {};
      for (const n in stems) { bus[n] = ctx.createGain(); bus[n].connect(stems[n]); }
    }
    function killBus() {
      if (!bus) return;
      for (const n in bus) { const g = bus[n]; g.gain.setTargetAtTime(0, ctx.currentTime, 0.01); setTimeout(() => g.disconnect(), 3000); }
      bus = null;
    }
    const p = {
      ctx, song,
      get playing() { return playing; }, get speed() { return speed; }, get loop() { return loop; },
      /** Schedules the steps that fall inside the look-ahead window. */
      tick() {
        if (!playing) return;
        const now = ctx.currentTime;
        while (nextTime < now + 0.15) {
          const dur = STEP / speed;
          for (const e of EVENTS[nextStep]) voice(e, nextTime, dur);
          queue.push({ step: nextStep, time: nextTime, dur, fired: false });
          nextTime += dur; nextStep++;
          if (loop && nextStep === loop.b) nextStep = loop.a;
          if (nextStep >= TOTAL) nextStep = 0;
        }
        while (queue.length > 2 && queue[1].time < now - 0.5) queue.shift();
      },
      /** Song position in steps (float) at the audio clock. */
      pos() {
        if (!playing) return pausedPos;
        const now = ctx.currentTime; let cur = null;
        for (const q of queue) if (q.time <= now) cur = q;
        return cur ? cur.step + Math.min(0.999, (now - cur.time) / cur.dur) : pausedPos;
      },
      play() {
        if (playing) return;
        if (ctx.resume && ctx.state === 'suspended' && !(window.OfflineAudioContext && ctx instanceof OfflineAudioContext)) ctx.resume();
        newBus(); playing = true; queue = []; nextStep = Math.floor(pausedPos) % TOTAL; nextTime = ctx.currentTime + 0.06; p.tick();
      },
      pause() { if (!playing) return; pausedPos = p.pos(); playing = false; killBus(); },
      toggle() { playing ? p.pause() : p.play(); },
      seek(step) { const was = playing; if (was) { playing = false; killBus(); } pausedPos = Math.max(0, Math.min(TOTAL - 1, Math.floor(step))); if (was) p.play(); },
      setSpeed(v) { speed = Math.max(0.5, Math.min(1.25, v)); },
      /** Loops bars a..b (0-based, inclusive); null clears. */
      setLoop(a, b) {
        loop = a == null ? null : { a: Math.min(a, b) * SPB, b: (Math.max(a, b) + 1) * SPB };
        if (loop && (p.pos() < loop.a || p.pos() >= loop.b)) p.seek(loop.a);
      },
      setVolume(name, v) { vol[name] = v; stems[name].gain.setTargetAtTime(muted[name] ? 0 : v, ctx.currentTime, 0.015); },
      setMute(name, m) { muted[name] = m; p.setVolume(name, vol[name]); },
      isMuted: (name) => muted[name], volume: (name) => vol[name],
      /** Steps whose time has come since the last call, for the visuals. */
      drain() {
        const now = ctx.currentTime, out = [];
        if (playing) for (const q of queue) if (!q.fired && q.time <= now) { q.fired = true; out.push(q); }
        return out;
      },
    };
    return p;
  }

  /** Lyric line and word under a position. */
  function lyricAt(pos) {
    const li = Math.min(LINES.length - 1, Math.floor(pos / 32)), line = LINES[li];
    let wi = -1;
    line.words.forEach((w, i) => { if (pos >= w.step) wi = i; });
    const w = line.words[wi];
    return { li, line, wi, progress: w ? Math.min(1, (pos - w.step) / w.len) : 0 };
  }

  /** One live player per page, with a frame loop feeding the visuals. */
  function boot(onFrame) {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const player = createPlayer(ctx), levels = { drums: 0, bass: 0, vox: 0, rest: 0 };
    setInterval(() => player.tick(), 25);
    let last = ctx.currentTime;
    requestAnimationFrame(function frame() {
      const now = ctx.currentTime, dt = Math.max(0, Math.min(0.1, now - last)); last = now;
      player.tick();
      const hits = [];
      for (const q of player.drain()) for (const e of EVENTS[q.step]) { hits.push(Object.assign({ step: q.step }, e)); levels[e.stem] = e.piece === 'hat' ? Math.max(levels[e.stem], 0.55) : 1; }
      for (const n in levels) levels[n] *= Math.exp(-dt / (n === 'drums' ? 0.12 : 0.3));
      const pos = player.pos();
      onFrame({ pos, bar: Math.floor(pos / SPB), beat: Math.floor((pos % SPB) / 4), now, dt, hits, levels, playing: player.playing });
      requestAnimationFrame(frame);
    });
    return player;
  }

  /** Renders the drum score with alphaTab and exposes beat geometry for a custom cursor. */
  function mountScore(el, opts) {
    const o = Object.assign({ scale: 1, layout: 'page', color: '#111', staff: '#111', barsPerRow: -1 }, opts);
    const c = (hex) => alphaTab.model.Color.fromJson(hex);
    const api = new alphaTab.AlphaTabApi(el, {
      core: { engine: 'svg', useWorkers: false, enableLazyLoading: false, includeNoteBounds: true, fontDirectory: new URL('../vendor/alphatab/font/', document.baseURI).href },
      player: { enablePlayer: false },
      display: { layoutMode: o.layout === 'horizontal' ? 'Horizontal' : 'Page', scale: o.scale, staveProfile: 'Score', barsPerRow: o.barsPerRow, justifyLastSystem: true, padding: o.padding || [0, 0, 0, 0],
        resources: { mainGlyphColor: c(o.color), secondaryGlyphColor: c(o.color), staffLineColor: c(o.staff), barSeparatorColor: c(o.staff), barNumberColor: c(o.staff), scoreInfoColor: c(o.color) } },
      notation: { elements: { scoreTitle: false, scoreSubTitle: false, scoreArtist: false, scoreAlbum: false, scoreWords: false, scoreMusic: false, trackNames: false, guitarTuning: false, effectTempo: false, effectDynamics: false } },
    });
    const score = { api, el, beats: [], bars: [], ready: false, onRender: null };
    api.postRenderFinished.on(() => {
      const lookup = api.renderer.boundsLookup; score.beats = []; score.bars = [];
      for (const sys of lookup.staffSystems) for (const mb of sys.bars) {
        const r = mb.realBounds, v = mb.visualBounds;
        score.bars[mb.index] = { x: r.x, y: v.y, w: r.w, h: v.h, sys: lookup.staffSystems.indexOf(sys) };
        for (const b of mb.bars) for (const bt of b.beats) {
          score.beats.push({ step: Math.round(bt.beat.absolutePlaybackStart / 240), x: bt.onNotesX, bar: mb.index,
            notes: (bt.notes || []).map((n) => ({ x: n.noteHeadBounds.x + n.noteHeadBounds.w / 2, y: n.noteHeadBounds.y + n.noteHeadBounds.h / 2 })) });
        }
      }
      score.beats.sort((a, b) => a.step - b.step); score.ready = true;
      if (score.onRender) score.onRender(score);
    });
    /** Cursor geometry for a float step position. */
    score.locate = (pos) => {
      if (!score.ready) return null;
      let i = 0; while (i + 1 < score.beats.length && score.beats[i + 1].step <= pos) i++;
      const a = score.beats[i], b = score.beats[i + 1], bar = score.bars[a.bar];
      const end = b && b.bar === a.bar ? b : { step: (a.bar + 1) * SPB, x: bar.x + bar.w };
      const x = a.x + (end.x - a.x) * Math.max(0, Math.min(1, (pos - a.step) / (end.step - a.step)));
      return { x, y: bar.y, h: bar.h, bar, beat: a };
    };
    score.beatAt = (step) => score.beats.find((b) => b.step === step);
    api.tex(alphaTex());
    return score;
  }

  /** Wires data-act / data-mute / data-vol / data-speed controls under root to the player. */
  function bind(player, root) {
    const ui = { pendingA: null, onChange: null }, q = (s) => root.querySelectorAll(s), bar = () => Math.floor(player.pos() / SPB);
    ui.loopBars = () => player.loop ? { a: player.loop.a / SPB, b: player.loop.b / SPB - 1 } : ui.pendingA != null ? { a: ui.pendingA, b: null } : null;
    const sync = () => {
      root.dataset.playing = player.playing; root.dataset.loop = player.loop ? 'on' : ui.pendingA != null ? 'a' : 'off';
      q('[data-mute]').forEach((b) => b.setAttribute('aria-pressed', player.isMuted(b.dataset.mute)));
      q('[data-speed]').forEach((i) => { i.value = Math.round(player.speed * 100); });
      q('[data-vol]').forEach((i) => { i.value = Math.round(player.volume(i.dataset.vol) * 100); });
      if (ui.onChange) ui.onChange();
    };
    const acts = {
      play: () => player.toggle(), restart: () => player.seek(player.loop ? player.loop.a : 0),
      'loop-a': () => { ui.pendingA = bar(); player.setLoop(null); },
      'loop-b': () => { player.setLoop(ui.pendingA != null ? ui.pendingA : 0, bar()); ui.pendingA = null; },
      'loop-clear': () => { ui.pendingA = null; player.setLoop(null); },
      slower: () => player.setSpeed(player.speed - 0.05), faster: () => player.setSpeed(player.speed + 0.05),
    };
    ui.act = (name) => { acts[name](); sync(); };
    root.addEventListener('click', (e) => {
      const t = e.target.closest('[data-act],[data-mute],[data-seek-bar]'); if (!t) return;
      if (t.dataset.act) acts[t.dataset.act]();
      else if (t.dataset.mute) player.setMute(t.dataset.mute, !player.isMuted(t.dataset.mute));
      else player.seek(t.dataset.seekBar * SPB);
      sync();
    });
    root.addEventListener('input', (e) => {
      const t = e.target;
      if (t.dataset.speed != null) player.setSpeed(t.value / 100); else if (t.dataset.vol) player.setVolume(t.dataset.vol, t.value / 100); else return;
      sync();
    });
    document.addEventListener('keydown', (e) => {
      if (e.target.matches('input')) return;
      const k = { ' ': 'play', a: 'loop-a', b: 'loop-b', Escape: 'loop-clear', '-': 'slower', '+': 'faster', Home: 'restart' }[e.key];
      if (k) { e.preventDefault(); ui.act(k); } else if (e.key === 'm') { player.setMute('drums', !player.isMuted('drums')); sync(); }
    });
    sync();
    return ui;
  }

  window.DTK = { song, EVENTS, PIECES, alphaTex, createPlayer, lyricAt, boot, bind, mountScore, SPB, STEP };
})();

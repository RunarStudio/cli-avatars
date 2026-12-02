/* DTK audio engine (AudioWorklet): mixes the 4 stems on one sample clock, slows them down without pitch change
   (WSOLA: 40 ms segments joined by a 10 ms crossfade at the best-matching offset), loops A-B, plays a count-in,
   and posts the song position of the sample it outputs so the page cursor follows the audio. */
const SEG = 0.04, OVL = 0.01, SEEK = 0.015, FIFO = 1 << 15, CLOCK_EVERY = 2;
const MASTER = 0.7, KNEE = 0.9;  // the stems sum past 0 dBFS on loud songs: -3 dB of headroom, then a soft ceiling

/** Master gain, and above the knee a tanh curve that never reaches 1. */
function limit(v) {
  v *= MASTER;
  const a = Math.abs(v);
  return a <= KNEE ? v : Math.sign(v) * (KNEE + (1 - KNEE) * Math.tanh((a - KNEE) / (1 - KNEE)));
}

class DtkEngine extends AudioWorkletProcessor {
  constructor() {
    super();
    this.stems = []; this.sr = sampleRate; this.frames = 0;
    this.gain = []; this.target = []; this.levels = [];
    this.playing = false; this.speed = 1; this.loop = null;
    this.ideal = 0;        // nominal input position (file frames) of the next segment
    this.tail = null;      // natural continuation of the last segment, for the crossfade and the search
    this.jumped = true;
    this.L = new Float32Array(FIFO); this.R = new Float32Array(FIFO); this.P = new Float64Array(FIFO);
    this.head = 0; this.size = 0; this.block = 0;
    this.count = null;     // {left, every, t, beat}: count-in clicks still to play
    this.port.onmessage = (e) => this.onMessage(e.data);
  }

  onMessage(m) {
    if (m.type === 'load') {
      this.stems = m.stems; this.sr = m.sampleRate; this.frames = m.frames;
      this.gain = m.stems.map(() => 1); this.target = m.stems.map(() => 1); this.levels = m.stems.map(() => 0);
      this.playing = false; this.loop = null; this.seek(0);
    } else if (m.type === 'play') {
      this.seek(m.pos * this.sr); this.playing = true; this.gen = m.gen;
      this.count = m.countIn ? { left: Math.round(m.countIn.beats * m.countIn.every * sampleRate), every: Math.round(m.countIn.every * sampleRate), t: 0, beat: 1 } : null;
    } else if (m.type === 'pause') {
      this.playing = false; this.count = null;
    } else if (m.type === 'seek') this.seek(m.pos * this.sr);
    else if (m.type === 'speed') this.speed = m.value;
    else if (m.type === 'gain') this.target[m.index] = m.value;
    else if (m.type === 'loop') this.loop = m.a == null ? null : { a: m.a * this.sr, b: m.b * this.sr };
  }

  seek(frame) {
    this.ideal = Math.max(0, Math.min(frame, this.frames - 1)); this.tail = null; this.jumped = true;
    this.size = 0;
  }

  /** Stereo mix of every stem at a fractional file frame, into out[0..1]. */
  mix(pos, out, meter) {
    const i = Math.floor(pos), f = pos - i;
    let l = 0, r = 0;
    if (i < 0 || i + 1 >= this.frames) { out[0] = 0; out[1] = 0; return; }
    for (let s = 0; s < this.stems.length; s++) {
      const st = this.stems[s], d = st.data, c = st.channels, g = this.gain[s];
      const a = i * c, b = a + c;
      const sl = (d[a] + (d[b] - d[a]) * f) / 32768, sr = c > 1 ? (d[a + 1] + (d[b + 1] - d[a + 1]) * f) / 32768 : sl;
      if (meter) { const v = Math.abs(sl) + Math.abs(sr); if (v > this.levels[s]) this.levels[s] = v; }
      l += sl * g; r += sr * g;
    }
    out[0] = l; out[1] = r;
  }

  /** Mono mix of n samples at the natural rate from file frame `pos`. */
  mono(pos, n, step) {
    const out = new Float32Array(n), t = [0, 0];
    for (let j = 0; j < n; j++) { this.mix(pos + j * step, t, false); out[j] = t[0] + t[1]; }
    return out;
  }

  /** Offset (file frames) near `ideal` whose start best continues the previous segment. */
  search(ideal, step) {
    const ovl = Math.round(OVL * sampleRate), reach = Math.round(SEEK * sampleRate), dec = 4;
    const ref = this.mono(this.tail.pos, ovl, step);
    const win = this.mono(ideal - reach * step, 2 * reach + ovl, step);
    const score = (k, by) => {
      let c = 0, e = 1e-9;
      for (let j = 0; j < ovl; j += by) { const v = win[k + j]; c += v * ref[j]; e += v * v; }
      return c / Math.sqrt(e);
    };
    let best = reach, top = -Infinity;
    for (let k = 0; k <= 2 * reach; k += 2) { const s = score(k, dec); if (s > top) { top = s; best = k; } }
    for (let k = Math.max(0, best - 2); k <= Math.min(2 * reach, best + 2); k++) { const s = score(k, 1); if (s > top) { top = s; best = k; } }
    return ideal + (best - reach) * step;
  }

  /** Appends one segment (SEG seconds of output) to the FIFO. */
  segment() {
    const step = this.sr / sampleRate, n = Math.round(SEG * sampleRate), ovl = Math.round(OVL * sampleRate);
    if (this.loop && this.ideal >= this.loop.b) { this.ideal = this.loop.a + (this.ideal - this.loop.b); this.jumped = true; }
    if (this.ideal >= this.frames - 1) return false;
    const start = this.tail && (this.jumped || this.speed !== 1) ? this.search(this.ideal, step) : this.ideal;
    const t = [0, 0], c = [0, 0];
    for (let j = 0; j < n; j++) {
      if ((j & 31) === 0) for (let s = 0; s < this.gain.length; s++) this.gain[s] += (this.target[s] - this.gain[s]) * 0.1;
      this.mix(start + j * step, t, (j & 7) === 0);
      if (j < ovl) {
        const w = 0.5 - 0.5 * Math.cos(Math.PI * (j + 0.5) / ovl);
        if (this.tail) { this.mix(this.tail.pos + j * step, c, false); t[0] = t[0] * w + c[0] * (1 - w); t[1] = t[1] * w + c[1] * (1 - w); }
        else { t[0] *= w; t[1] *= w; }
      }
      const k = (this.head + this.size) % FIFO;
      this.L[k] = limit(t[0]); this.R[k] = limit(t[1]); this.P[k] = this.ideal + j * step * this.speed; this.size++;
    }
    this.tail = { pos: start + n * step };
    this.ideal += n * step * this.speed; this.jumped = false;
    return true;
  }

  /** Tells the page which song second is output at context time t (rate 0 while paused or counting in). */
  post(t, pos, rate) {
    this.port.postMessage({ type: 'clock', gen: this.gen, t, pos: pos / this.sr, rate, count: this.count ? this.count.beat : 0, levels: this.levels });
    this.levels = this.levels.map(() => 0);
  }

  process(_, outputs) {
    const L = outputs[0][0], R = outputs[0][1] || L, n = L.length;
    if (!this.playing || !this.stems.length) return true;
    let first = -1, at = 0;
    for (let j = 0; j < n; j++) {
      const c = this.count;
      if (c) {
        const t = c.t % c.every, f = c.t < c.every ? 1760 : 1320;
        c.beat = Math.floor(c.t / c.every) + 1;
        L[j] = R[j] = t < 0.05 * sampleRate ? 0.5 * Math.sin(2 * Math.PI * f * t / sampleRate) * Math.exp(-t / (0.012 * sampleRate)) : 0;
        if (++c.t >= c.left) this.count = null;
        continue;
      }
      if (this.size === 0 && !this.segment()) {
        this.playing = false; L.fill(0, j); R.fill(0, j);
        this.port.postMessage({ type: 'ended' });
        return true;
      }
      if (first < 0) { first = this.P[this.head]; at = j; }
      L[j] = this.L[this.head]; R[j] = this.R[this.head];
      this.head = (this.head + 1) % FIFO; this.size--;
    }
    if (++this.block % CLOCK_EVERY === 0 || this.count) {
      if (first >= 0) this.post(currentTime + at / sampleRate, first, this.speed);
      else this.post(currentTime, this.ideal, 0);
    }
    return true;
  }
}

registerProcessor('dtk-engine', DtkEngine);

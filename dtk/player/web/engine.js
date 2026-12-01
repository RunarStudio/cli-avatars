/* Main-thread side of the audio engine: loads the 4 stem WAVs into the worklet and turns its clock into the song
   second that is audible right now. */
export const STEMS = ['drums', 'bass', 'vocals', 'other'];

/** PCM16 WAV -> {data: Int16Array (interleaved), channels, sampleRate, frames}; zero-copy when aligned. */
export function parseWav(buf) {
  const v = new DataView(buf);
  if (v.getUint32(0, false) !== 0x52494646 || v.getUint32(8, false) !== 0x57415645) throw new Error('not a WAV file');
  let fmt = null, off = 12;
  while (off + 8 <= v.byteLength) {
    const id = v.getUint32(off, false), size = v.getUint32(off + 4, true), body = off + 8;
    if (id === 0x666d7420) fmt = { format: v.getUint16(body, true), channels: v.getUint16(body + 2, true), sampleRate: v.getUint32(body + 4, true), bits: v.getUint16(body + 14, true) };
    if (id === 0x64617461) {
      if (!fmt || fmt.format !== 1 || fmt.bits !== 16) throw new Error('WAV must be PCM 16-bit');
      const len = Math.min(size, v.byteLength - body) >> 1;
      const data = body % 2 === 0 ? new Int16Array(buf, body, len) : new Int16Array(buf.slice(body, body + len * 2));
      return { data, channels: fmt.channels, sampleRate: fmt.sampleRate, frames: Math.floor(len / fmt.channels) };
    }
    off = body + size + (size & 1);
  }
  throw new Error('WAV without data');
}

/** Peak envelope of the summed stems, n bins in 0..1, for the waveform. */
function peaks(wavs, n) {
  const frames = wavs[0].frames, out = new Float32Array(n), stride = Math.max(1, Math.floor(frames / n / 64));
  for (let i = 0; i < n; i++) {
    let m = 0;
    for (let f = Math.floor(i * frames / n); f < Math.floor((i + 1) * frames / n); f += stride) {
      let s = 0; for (const w of wavs) s += w.data[f * w.channels];
      m = Math.max(m, Math.abs(s));
    }
    out[i] = m;
  }
  const max = Math.max(...out) || 1;
  return out.map((p) => p / max);
}

export class Engine {
  constructor() {
    this.ac = new AudioContext({ latencyHint: 'interactive' });
    this.node = null; this.duration = 0; this.playing = false; this.speed = 1;
    this.paused = 0; this.clocks = []; this.gen = 0; this.count = 0; this.levels = [0, 0, 0, 0];
    this.vol = STEMS.map(() => 1); this.muted = STEMS.map(() => false);
    this.onended = null;
  }

  async init() {
    await this.ac.audioWorklet.addModule(new URL('worklet.js', import.meta.url));
    this.node = new AudioWorkletNode(this.ac, 'dtk-engine', { numberOfInputs: 0, outputChannelCount: [2] });
    this.node.connect(this.ac.destination);
    this.node.port.onmessage = ({ data: m }) => {
      if (m.type === 'clock') {
        if (m.gen !== this.gen) return;  // sent before the last play or seek
        this.clocks.push(m); if (this.clocks.length > 96) this.clocks.shift();
        this.count = m.count;
        m.levels.forEach((l, i) => { this.levels[i] = Math.max(this.levels[i], l); });
      } else if (m.type === 'ended') { this.playing = false; this.paused = 0; this.clocks = []; if (this.onended) this.onended(); }
    };
  }

  /** Fetches the stems of a song and hands them to the worklet; returns the waveform peaks. */
  async load(base) {
    this.pause();
    const wavs = await Promise.all(STEMS.map(async (s) => {
      const r = await fetch(`${base}/stems/${s}.wav`);
      if (!r.ok) throw new Error(`${s}.wav: ${r.status}`);
      return parseWav(await r.arrayBuffer());
    }));
    const env = peaks(wavs, 1200);
    this.duration = Math.min(...wavs.map((w) => w.frames)) / wavs[0].sampleRate; this.paused = 0;
    this.node.port.postMessage({ type: 'load', sampleRate: wavs[0].sampleRate, frames: Math.min(...wavs.map((w) => w.frames)),
      stems: wavs.map((w) => ({ data: w.data, channels: w.channels })) }, wavs.map((w) => w.data.buffer));
    STEMS.forEach((_, i) => this.sendGain(i));
    this.node.port.postMessage({ type: 'speed', value: this.speed });
    return env;
  }

  /** Context time whose samples reach the speakers now. */
  audibleTime() {
    const ts = this.ac.getOutputTimestamp ? this.ac.getOutputTimestamp() : null;
    if (ts && ts.performanceTime) return ts.contextTime + (performance.now() - ts.performanceTime) / 1000;
    return this.ac.currentTime - (this.ac.outputLatency || 0) - this.ac.baseLatency;
  }

  /** Song second that is audible now. */
  position() {
    if (!this.playing) return this.paused;
    const now = this.audibleTime();
    let c = null;
    for (let i = this.clocks.length - 1; i >= 0; i--) if (this.clocks[i].t <= now) { c = this.clocks[i]; break; }
    if (!c) return this.paused;
    return Math.min(this.duration, c.pos + (now - c.t) * c.rate);
  }

  async play(countIn = null, from = this.paused) {
    await this.ac.resume();
    this.clocks = []; this.paused = from; this.playing = true;
    this.node.port.postMessage({ type: 'play', pos: from, countIn, gen: ++this.gen });
  }

  pause() {
    if (!this.playing) return;
    this.paused = this.position(); this.playing = false;
    this.node.port.postMessage({ type: 'pause' });
  }

  seek(t) {
    t = Math.max(0, Math.min(t, this.duration - 0.01));
    if (this.playing) { this.clocks = []; this.paused = t; this.node.port.postMessage({ type: 'play', pos: t, countIn: null, gen: ++this.gen }); }
    else this.paused = t;
  }

  setSpeed(v) { this.speed = v; this.node.port.postMessage({ type: 'speed', value: v }); }
  setLoop(a, b) { this.node.port.postMessage({ type: 'loop', a, b }); }
  setVolume(i, v) { this.vol[i] = v; this.sendGain(i); }
  setMute(i, m) { this.muted[i] = m; this.sendGain(i); }
  sendGain(i) { this.node.port.postMessage({ type: 'gain', index: i, value: this.muted[i] ? 0 : this.vol[i] }); }

  /** Per-stem peak since the last call, 0..1. */
  takeLevels() { const l = this.levels.map((v) => Math.min(1, v)); this.levels.fill(0); return l; }
}

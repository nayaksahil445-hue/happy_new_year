// Gentle synthesized romantic music-box + midnight bells + fireworks via Web Audio API

const MELODY_NOTES = [
  // Warm music-box arpeggio progression (Fmaj7 - C - Dm7 - Bbmaj7)
  349.23, 440.0, 523.25, 659.25, 523.25, 440.0,
  261.63, 392.0, 523.25, 659.25, 523.25, 392.0,
  293.66, 349.23, 440.0, 523.25, 440.0, 349.23,
  233.08, 349.23, 440.0, 587.33, 523.25, 440.0,
];

class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.musicTimer = null;
    this.noteIdx = 0;
    this.started = false;
    this.customAudio = null;
    this.customUrl = null;
    this.isPlayingMusic = false;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.45;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.45, this.ctx.currentTime, 0.08);
    }
    if (this.customAudio) {
      this.customAudio.muted = muted;
    }
  }

  loadCustomTrack(file) {
    if (this.customAudio) {
      this.customAudio.pause();
      this.customAudio = null;
    }
    if (this.customUrl && this.customUrl.startsWith('blob:')) {
      URL.revokeObjectURL(this.customUrl);
    }
    this.customUrl = URL.createObjectURL(file);
    this.customAudio = new Audio(this.customUrl);
    this.customAudio.loop = true;
    this.customAudio.volume = 0.55;
    this.customAudio.muted = this.muted;
    this.stopSynthLoop();
    if (this.isPlayingMusic) {
      this.customAudio.play().catch(() => {});
    }
  }

  loadCustomTrackUrl(url) {
    if (!url) return;
    if (this.customAudio && this.customUrl === url) return;
    if (this.customAudio) {
      this.customAudio.pause();
      this.customAudio = null;
    }
    if (this.customUrl && this.customUrl.startsWith('blob:')) {
      URL.revokeObjectURL(this.customUrl);
    }
    this.customUrl = url;
    this.customAudio = new Audio(url);
    this.customAudio.loop = true;
    this.customAudio.volume = 0.55;
    this.customAudio.muted = this.muted;
    this.stopSynthLoop();
    if (this.isPlayingMusic) {
      this.customAudio.play().catch(() => {});
    }
  }

  clearCustomTrack() {
    if (this.customAudio) {
      this.customAudio.pause();
      this.customAudio = null;
    }
    if (this.customUrl && this.customUrl.startsWith('blob:')) {
      URL.revokeObjectURL(this.customUrl);
    }
    this.customUrl = null;
    if (this.isPlayingMusic) {
      this.startSynthLoop();
    }
  }

  startMusic() {
    this.ensureContext();
    this.started = true;
    this.isPlayingMusic = true;
    if (this.customAudio) {
      this.customAudio.play().catch(() => {});
      return;
    }
    this.startSynthLoop();
  }

  startSynthLoop() {
    if (this.musicTimer) return;
    this.musicTimer = setInterval(() => {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
      const freq = MELODY_NOTES[this.noteIdx % MELODY_NOTES.length];
      this.noteIdx += 1;
      this.playMusicBoxNote(freq, 0.14, 1.8);
      if ((this.noteIdx - 1) % 6 === 0) {
        this.playMusicBoxNote(freq * 0.5, 0.1, 2.8);
      }
    }, 520);
  }

  stopSynthLoop() {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  playMusicBoxNote(freq, volume = 0.14, duration = 1.6) {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const harmonic = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    harmonic.type = 'triangle';
    harmonic.frequency.setValueAtTime(freq * 2, now);

    const hGain = ctx.createGain();
    hGain.gain.setValueAtTime(volume * 0.18, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    harmonic.connect(hGain);
    hGain.connect(gain);
    gain.connect(this.master);

    osc.start(now);
    harmonic.start(now);
    osc.stop(now + duration + 0.05);
    harmonic.stop(now + duration + 0.05);
  }

  playCountdownTick(num) {
    const ctx = this.ensureContext();
    if (!ctx || this.muted) return;
    const now = ctx.currentTime;
    const pitch = 520 + (5 - num) * 65;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.72, now + 0.28);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.28, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.5);
  }

  playMidnightBell() {
    const ctx = this.ensureContext();
    if (!ctx || this.muted) return;
    const freqs = [261.63, 392.0, 523.25, 659.25, 783.99, 1046.5];
    freqs.forEach((f, idx) => {
      setTimeout(() => {
        this.playMusicBoxNote(f, idx < 2 ? 0.28 : 0.16, 3.6);
      }, idx * 70);
    });
  }

  playFireworkBurst() {
    const ctx = this.ensureContext();
    if (!ctx || this.muted) return;
    const now = ctx.currentTime;
    const bufferSize = ctx.sampleRate * 0.35;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i += 1) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 2.2);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1100 + Math.random() * 900, now);
    filter.Q.value = 1.2;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    noise.start(now);
  }

  playSparkleChime() {
    const ctx = this.ensureContext();
    if (!ctx || this.muted) return;
    const notes = [783.99, 987.77, 1174.66, 1567.98];
    const f = notes[Math.floor(Math.random() * notes.length)];
    this.playMusicBoxNote(f, 0.06, 0.7);
  }

  dispose() {
    this.stopSynthLoop();
    if (this.customAudio) {
      this.customAudio.pause();
      this.customAudio = null;
    }
    if (this.customUrl) {
      URL.revokeObjectURL(this.customUrl);
      this.customUrl = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

export const audioEngine = new AudioEngine();

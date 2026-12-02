// SENJA RIDGE RALLY — synthesised WebAudio: engine, skid, beeps, music.
// Zero audio files. Everything is built from oscillators and filtered noise,
// and every call is guarded so a missing AudioContext never breaks the game.

export function createAudio() {
  const audio = {
    ctx: null,
    engineOsc: null,
    engineOsc2: null,
    engineGain: null,
    skidSrc: null,
    skidGain: null,
    musicTimer: null,
    muted: false,
    ready: false,
  };

  function ensure() {
    if (audio.ready) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      audio.ctx = new AC();
      audio.engineGain = audio.ctx.createGain();
      audio.engineGain.gain.value = 0;
      audio.engineGain.connect(audio.ctx.destination);
      audio.engineOsc = audio.ctx.createOscillator();
      audio.engineOsc.type = 'sawtooth';
      audio.engineOsc.frequency.value = 60;
      audio.engineOsc.connect(audio.engineGain);
      audio.engineOsc.start();
      audio.engineOsc2 = audio.ctx.createOscillator();
      audio.engineOsc2.type = 'square';
      audio.engineOsc2.frequency.value = 30;
      const g2 = audio.ctx.createGain();
      g2.gain.value = 0.4;
      audio.engineOsc2.connect(g2);
      g2.connect(audio.engineGain);
      audio.engineOsc2.start();
      audio.ready = true;
      return true;
    } catch (err) {
      return false;
    }
  }

  function beep(freq, seconds, type, volume, when) {
    if (!audio.ready || audio.muted) return;
    try {
      const t = audio.ctx.currentTime + (when || 0);
      const osc = audio.ctx.createOscillator();
      const g = audio.ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(volume || 0.2, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + seconds);
      osc.connect(g);
      g.connect(audio.ctx.destination);
      osc.start(t);
      osc.stop(t + seconds + 0.05);
    } catch (err) {
      // Sound is garnish; never let it break the race.
    }
  }

  function noiseBurst(seconds, filterFreq, volume) {
    if (!audio.ready || audio.muted) return;
    try {
      const len = Math.floor(audio.ctx.sampleRate * seconds);
      const buf = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = audio.ctx.createBufferSource();
      src.buffer = buf;
      const filter = audio.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = filterFreq;
      const g = audio.ctx.createGain();
      g.gain.value = volume;
      src.connect(filter);
      filter.connect(g);
      g.connect(audio.ctx.destination);
      src.start();
    } catch (err) {
      // Sound is garnish; never let it break the race.
    }
  }

  return {
    /** Call from the first user gesture; browsers block audio before it. */
    unlock() {
      if (ensure() && audio.ctx.state === 'suspended') audio.ctx.resume().catch(() => {});
    },
    setMuted(muted) {
      audio.muted = muted;
      if (audio.engineGain) audio.engineGain.gain.value = muted ? 0 : 0.05;
    },
    /** Engine hum follows speed: pitch and volume rise with rpm. */
    setEngineRpm(rpm, drifting) {
      if (!audio.ready || audio.muted) return;
      try {
        const f = 55 + rpm * 165;
        audio.engineOsc.frequency.setTargetAtTime(f, audio.ctx.currentTime, 0.06);
        audio.engineOsc2.frequency.setTargetAtTime(f * 0.5, audio.ctx.currentTime, 0.06);
        audio.engineGain.gain.setTargetAtTime(drifting ? 0.075 : 0.05, audio.ctx.currentTime, 0.1);
      } catch (err) {
        // Ignore.
      }
    },
    engineOff() {
      if (audio.engineGain) audio.engineGain.gain.value = 0;
    },
    playSkid() {
      noiseBurst(0.18, 900, 0.12);
    },
    playHit() {
      noiseBurst(0.16, 320, 0.35);
      beep(70, 0.14, 'sine', 0.3);
    },
    playNitro() {
      if (!audio.ready || audio.muted) return;
      try {
        const t = audio.ctx.currentTime;
        const osc = audio.ctx.createOscillator();
        const g = audio.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(220, t);
        osc.frequency.exponentialRampToValueAtTime(880, t + 0.5);
        g.gain.setValueAtTime(0.14, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
        osc.connect(g);
        g.connect(audio.ctx.destination);
        osc.start(t);
        osc.stop(t + 0.6);
      } catch (err) {
        // Ignore.
      }
    },
    playCountdown(final) {
      beep(final ? 880 : 440, final ? 0.4 : 0.18, 'sine', 0.25);
    },
    playFinish() {
      beep(523, 0.22, 'triangle', 0.25, 0);
      beep(659, 0.22, 'triangle', 0.25, 0.2);
      beep(784, 0.5, 'triangle', 0.28, 0.4);
    },
    playClick() {
      beep(700, 0.07, 'sine', 0.15);
    },
    /** Simple dusk bassline loop for the menu. Call once; stop on race start. */
    startMenuMusic() {
      if (!audio.ready || audio.musicTimer) return;
      const notes = [110, 0, 130.8, 0, 98, 0, 146.8, 0];
      let i = 0;
      audio.musicTimer = setInterval(() => {
        if (audio.muted || !audio.ready) return;
        const f = notes[i % notes.length];
        i += 1;
        if (f) beep(f, 0.42, 'triangle', 0.1);
      }, 300);
    },
    stopMenuMusic() {
      if (audio.musicTimer) {
        clearInterval(audio.musicTimer);
        audio.musicTimer = null;
      }
    },
  };
}

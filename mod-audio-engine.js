/* Zero-dependency Web Audio procedural DBZ SFX synthesizer + AudioContext.decodeAudioData error shield.
   Eliminates uncaught "Unable to decode audio data" rejections from legacy OGG clips while adding crisp
   per-fighter arcade audio feedback for movesets, Ultimates, Ki charge, UI selection, and combat hits. */
(() => {
  'use strict';
  const STORAGE_KEY = 'ZLegendsModAudioPrefs';
  const MAX_VOICES = 12;
  const DEFAULT_PREFS = {
    enabled: true,
    volume: 0.45,
    uiSounds: true,
    combatSounds: true,
    shieldEnabled: true
  };

  // Per-fighter timbre tuning (baseFreq Hz, harmonic bias, waveform hint, detune cents, resonance Q).
  const FIGHTER_TIMBRE = {
    gogito: { base: 310, sub: 110, wave: 'sawtooth', accentWave: 'triangle', detune: 14, brightness: 1.25 },
    lol: { base: 290, sub: 105, wave: 'triangle', accentWave: 'sine', detune: 10, brightness: 1.1 },
    ndx: { base: 300, sub: 108, wave: 'triangle', accentWave: 'square', detune: 12, brightness: 1.12 },
    'ue-vegito': { base: 245, sub: 88, wave: 'sawtooth', accentWave: 'square', detune: 18, brightness: 1.0 },
    'ue-gogeta': { base: 255, sub: 92, wave: 'sawtooth', accentWave: 'triangle', detune: 22, brightness: 1.08 },
    'black-frieza': { base: 195, sub: 72, wave: 'square', accentWave: 'sawtooth', detune: 24, brightness: 0.92 },
    'golden-cooler': { base: 215, sub: 80, wave: 'sawtooth', accentWave: 'square', detune: 16, brightness: 1.05 },
    'shadow-ui-goku': { base: 420, sub: 140, wave: 'sine', accentWave: 'triangle', detune: 6, brightness: 1.45 },
    'ssj5-goku': { base: 280, sub: 98, wave: 'triangle', accentWave: 'sawtooth', detune: 12, brightness: 1.2 },
    'broly-ssj4-berserk': { base: 155, sub: 56, wave: 'sawtooth', accentWave: 'square', detune: 32, brightness: 0.85 },
    'xeno-goku-black': { base: 235, sub: 84, wave: 'sawtooth', accentWave: 'sine', detune: 26, brightness: 1.15 },
    'gohan-beast-max': { base: 270, sub: 96, wave: 'sawtooth', accentWave: 'triangle', detune: 19, brightness: 1.3 },
    'kaioken-100': { base: 330, sub: 118, wave: 'sawtooth', accentWave: 'square', detune: 28, brightness: 1.35 },
    'void-jiren': { base: 148, sub: 52, wave: 'square', accentWave: 'sine', detune: 15, brightness: 0.82 },
    'shadow-trunks': { base: 365, sub: 128, wave: 'triangle', accentWave: 'sawtooth', detune: 9, brightness: 1.38 }
  };

  let prefs = loadPrefs();
  let ctx = null;
  let masterGain = null;
  let noiseBuffer = null;
  let activeVoices = 0;
  let shieldPatched = false;
  let shieldHits = 0;
  let shieldLastError = '';
  let unlocked = false;
  let playCount = 0;
  let lastPlayed = { name: '', at: 0, modId: '' };
  const sfxLog = [];

  function clamp(v, lo, hi, fb) {
    const n = Number(v);
    return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fb;
  }

  function loadPrefs() {
    try {
      const raw = window.localStorage?.getItem?.(STORAGE_KEY);
      if (!raw) return { ...DEFAULT_PREFS };
      const parsed = JSON.parse(raw);
      return {
        enabled: parsed.enabled !== false,
        volume: clamp(parsed.volume, 0, 1, DEFAULT_PREFS.volume),
        uiSounds: parsed.uiSounds !== false,
        combatSounds: parsed.combatSounds !== false,
        shieldEnabled: parsed.shieldEnabled !== false
      };
    } catch (_) {
      return { ...DEFAULT_PREFS };
    }
  }

  function savePrefs() {
    try { window.localStorage?.setItem?.(STORAGE_KEY, JSON.stringify(prefs)); } catch (_) {}
  }

  function activeModId() {
    return window.ZLFanSkins?.status?.()?.selected || 'original';
  }

  function getTimbre(modId) {
    const id = modId && modId !== 'original' ? modId : activeModId();
    return FIGHTER_TIMBRE[id] || { base: 260, sub: 96, wave: 'triangle', accentWave: 'sine', detune: 10, brightness: 1.0 };
  }

  // Create a minimal valid silent AudioBuffer fallback when a legacy OGG clip fails decoding.
  function makeSilentBuffer(audioCtx) {
    try {
      if (audioCtx && typeof audioCtx.createBuffer === 'function') {
        return audioCtx.createBuffer(1, 256, audioCtx.sampleRate || 44100);
      }
    } catch (_) {}
    return null;
  }

  // Intercept decodeAudioData rejections cleanly so corrupt/unsupported OGG clips never throw uncaught errors.
  function patchDecodeShield(Ctor) {
    if (!Ctor || !Ctor.prototype || typeof Ctor.prototype.decodeAudioData !== 'function') return false;
    if (Ctor.prototype.decodeAudioData.__zlShielded) return true;
    const origDecode = Ctor.prototype.decodeAudioData;
    const wrapped = function (audioData, successCb, errorCb) {
      if (!prefs.shieldEnabled) {
        return origDecode.call(this, audioData, successCb, errorCb);
      }
      const self = this;
      const onError = (err) => {
        shieldHits++;
        shieldLastError = String(err?.message || err || 'decode-failed').slice(0, 120);
        const silent = makeSilentBuffer(self);
        if (silent && typeof successCb === 'function') {
          try { successCb(silent); return silent; } catch (_) {}
        }
        return silent;
      };
      try {
        // Preserve exact Promise vs callback form so modern browsers never receive undefined instead of a Promise.
        if (typeof successCb === 'function' || typeof errorCb === 'function') {
          const ret = origDecode.call(self, audioData, successCb, onError);
          if (ret && typeof ret.catch === 'function') {
            return ret.catch((err) => {
              shieldHits++;
              shieldLastError = String(err?.message || err || 'decode-failed').slice(0, 120);
              return makeSilentBuffer(self);
            });
          }
          return ret;
        }
        const prom = origDecode.call(self, audioData);
        if (prom && typeof prom.catch === 'function') {
          return prom.catch((err) => {
            shieldHits++;
            shieldLastError = String(err?.message || err || 'decode-failed').slice(0, 120);
            return makeSilentBuffer(self);
          });
        }
        return prom;
      } catch (err) {
        return onError(err);
      }
    };
    wrapped.__zlShielded = true;
    Ctor.prototype.decodeAudioData = wrapped;
    return true;
  }

  function installDecodeShield() {
    if (shieldPatched) return true;
    const okA = patchDecodeShield(window.AudioContext);
    const okB = patchDecodeShield(window.webkitAudioContext);
    const okC = patchDecodeShield(window.OfflineAudioContext);
    shieldPatched = okA || okB || okC;
    return shieldPatched;
  }

  function ensureContext() {
    if (!prefs.enabled) return null;
    if (ctx) {
      if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
        try { ctx.resume().catch(() => {}); } catch (_) {}
      }
      return ctx;
    }
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (typeof Ctor !== 'function') return null;
    try {
      ctx = new Ctor();
      masterGain = ctx.createGain();
      masterGain.gain.value = prefs.volume;
      masterGain.connect(ctx.destination);
      buildNoiseBuffer(ctx);
      unlocked = ctx.state === 'running';
      return ctx;
    } catch (_) {
      ctx = null;
      return null;
    }
  }

  function buildNoiseBuffer(audioCtx) {
    try {
      const len = Math.floor((audioCtx.sampleRate || 44100) * 0.65);
      const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate || 44100);
      const data = buf.getChannelData(0);
      // Deterministic PRNG white noise (repeatable & zero Math.random jitter on tests).
      let seed = 0x51a7beef;
      for (let i = 0; i < len; i++) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        data[i] = ((seed / 0xffffffff) * 2 - 1);
      }
      noiseBuffer = buf;
    } catch (_) {
      noiseBuffer = null;
    }
  }

  function trackVoice(durationSec) {
    activeVoices++;
    const ms = Math.max(20, Math.ceil(durationSec * 1000) + 40);
    if (typeof setTimeout === 'function') {
      setTimeout(() => { activeVoices = Math.max(0, activeVoices - 1); }, ms);
    } else {
      activeVoices = Math.max(0, activeVoices - 1);
    }
  }

  function playTone(audioCtx, opts) {
    const t0 = audioCtx.currentTime + (opts.delay || 0);
    const dur = Math.max(0.02, opts.dur || 0.12);
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = opts.wave || 'triangle';
    if (osc.detune && opts.detune) osc.detune.setValueAtTime(opts.detune, t0);
    osc.frequency.setValueAtTime(Math.max(30, opts.f0 || 220), t0);
    if (opts.f1 !== undefined) {
      if (opts.exp !== false && typeof osc.frequency.exponentialRampToValueAtTime === 'function') {
        osc.frequency.exponentialRampToValueAtTime(Math.max(28, opts.f1), t0 + dur);
      } else {
        osc.frequency.linearRampToValueAtTime(Math.max(28, opts.f1), t0 + dur);
      }
    }
    const peak = Math.max(0.001, Math.min(1, opts.gain || 0.25));
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(peak, t0 + Math.min(0.018, dur * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
    trackVoice(dur + (opts.delay || 0));
  }

  function playNoise(audioCtx, opts) {
    if (!noiseBuffer || typeof audioCtx.createBufferSource !== 'function') return;
    const t0 = audioCtx.currentTime + (opts.delay || 0);
    const dur = Math.max(0.02, Math.min(0.6, opts.dur || 0.14));
    const src = audioCtx.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = audioCtx.createBiquadFilter();
    filter.type = opts.filterType || 'bandpass';
    filter.frequency.setValueAtTime(Math.max(80, opts.freq0 || 900), t0);
    if (opts.freq1 !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(60, opts.freq1), t0 + dur);
    }
    if (filter.Q) filter.Q.setValueAtTime(opts.q || 1.2, t0);
    const gain = audioCtx.createGain();
    const peak = Math.max(0.001, Math.min(1, opts.gain || 0.22));
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(peak, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
    trackVoice(dur + (opts.delay || 0));
  }

  // Library of 16 crisp DBZ arcade synthesized sound recipes.
  const SFX_RECIPES = {
    selectMove(audioCtx, tm) {
      playTone(audioCtx, { f0: tm.base * 1.9, f1: tm.base * 2.15, dur: 0.055, wave: 'square', gain: 0.09 });
    },
    selectConfirm(audioCtx, tm) {
      playTone(audioCtx, { f0: tm.base * 1.4, f1: tm.base * 2.1, dur: 0.09, wave: 'triangle', gain: 0.16 });
      playTone(audioCtx, { f0: tm.base * 2.1, f1: tm.base * 2.8, dur: 0.13, delay: 0.05, wave: tm.accentWave, gain: 0.14 });
    },
    vanish(audioCtx, tm) {
      playNoise(audioCtx, { dur: 0.11, freq0: 2800 * tm.brightness, freq1: 240, filterType: 'bandpass', q: 2.2, gain: 0.26 });
      playTone(audioCtx, { f0: tm.base * 3.1, f1: tm.sub * 0.9, dur: 0.10, wave: 'sine', gain: 0.14 });
    },
    overdrive(audioCtx, tm) {
      playTone(audioCtx, { f0: tm.sub, f1: tm.base * 1.85, dur: 0.34, wave: tm.wave, detune: tm.detune, gain: 0.22 });
      playTone(audioCtx, { f0: tm.base * 0.98, f1: tm.base * 2.6, dur: 0.28, delay: 0.04, wave: tm.accentWave, detune: -tm.detune, gain: 0.14 });
      playNoise(audioCtx, { dur: 0.26, freq0: 320, freq1: 1850 * tm.brightness, filterType: 'bandpass', q: 1.1, gain: 0.18 });
    },
    fusionSwap(audioCtx, tm) {
      // Harmonic Potara chime + Metamoru shimmer
      playTone(audioCtx, { f0: 523.25, f1: 783.99, dur: 0.18, wave: 'sine', gain: 0.16 });
      playTone(audioCtx, { f0: 659.25, f1: 1046.5, dur: 0.22, delay: 0.05, wave: 'triangle', detune: tm.detune, gain: 0.14 });
      playTone(audioCtx, { f0: 392.0, f1: 523.25, dur: 0.20, delay: 0.09, wave: 'sine', gain: 0.10 });
    },
    burstWave(audioCtx, tm) {
      playNoise(audioCtx, { dur: 0.24, freq0: 1400, freq1: 180, filterType: 'lowpass', q: 0.9, gain: 0.24 });
      playTone(audioCtx, { f0: tm.sub * 1.6, f1: 48, dur: 0.22, wave: 'sawtooth', gain: 0.18 });
    },
    kiTick(audioCtx, tm) {
      playNoise(audioCtx, { dur: 0.08, freq0: 520 * tm.brightness, freq1: 980 * tm.brightness, filterType: 'bandpass', q: 2.0, gain: 0.09 });
      playTone(audioCtx, { f0: tm.sub * 1.2, f1: tm.sub * 1.4, dur: 0.075, wave: 'triangle', gain: 0.07 });
    },
    hitLight(audioCtx, tm) {
      playNoise(audioCtx, { dur: 0.06, freq0: 1600, freq1: 420, filterType: 'highpass', q: 1.0, gain: 0.16 });
      playTone(audioCtx, { f0: tm.base * 1.1, f1: 70, dur: 0.07, wave: 'triangle', gain: 0.16 });
    },
    hitHeavy(audioCtx, tm) {
      playNoise(audioCtx, { dur: 0.15, freq0: 1200, freq1: 180, filterType: 'lowpass', q: 1.2, gain: 0.28 });
      playTone(audioCtx, { f0: tm.sub * 2.1, f1: 42, dur: 0.17, wave: 'sawtooth', detune: tm.detune, gain: 0.24 });
      playTone(audioCtx, { f0: tm.base * 0.9, f1: 58, dur: 0.13, delay: 0.02, wave: 'square', gain: 0.12 });
    },
    guardPing(audioCtx) {
      playTone(audioCtx, { f0: 1320, f1: 880, dur: 0.09, wave: 'triangle', gain: 0.16 });
      playTone(audioCtx, { f0: 1980, f1: 1520, dur: 0.07, wave: 'sine', gain: 0.10 });
    },
    ultCutin(audioCtx, tm) {
      // Dramatic DBFZ bass drop + high tension riser
      playTone(audioCtx, { f0: tm.sub * 1.8, f1: 38, dur: 0.42, wave: 'sawtooth', detune: tm.detune, gain: 0.26 });
      playTone(audioCtx, { f0: tm.base, f1: tm.base * 2.8, dur: 0.32, delay: 0.06, wave: 'triangle', gain: 0.16 });
      playNoise(audioCtx, { dur: 0.22, freq0: 240, freq1: 2400 * tm.brightness, filterType: 'bandpass', q: 1.4, gain: 0.16 });
    },
    ultBeam(audioCtx, tm) {
      playNoise(audioCtx, { dur: 0.45, freq0: 780 * tm.brightness, freq1: 1600 * tm.brightness, filterType: 'bandpass', q: 0.9, gain: 0.22 });
      playTone(audioCtx, { f0: tm.sub * 1.4, f1: tm.base * 1.25, dur: 0.42, wave: 'sawtooth', detune: -tm.detune, gain: 0.18 });
      playTone(audioCtx, { f0: tm.base * 1.6, f1: tm.base * 0.95, dur: 0.38, delay: 0.08, wave: 'square', gain: 0.11 });
    },
    ultSlash(audioCtx, tm) {
      playNoise(audioCtx, { dur: 0.14, freq0: 3600, freq1: 420, filterType: 'bandpass', q: 2.8, gain: 0.28 });
      playTone(audioCtx, { f0: tm.base * 3.2, f1: tm.sub, dur: 0.13, wave: 'sawtooth', gain: 0.18 });
      playNoise(audioCtx, { dur: 0.16, delay: 0.09, freq0: 4200, freq1: 310, filterType: 'bandpass', q: 2.5, gain: 0.24 });
    },
    ultSphere(audioCtx, tm) {
      playTone(audioCtx, { f0: tm.sub * 1.2, f1: 36, dur: 0.52, wave: 'sawtooth', gain: 0.28 });
      playNoise(audioCtx, { dur: 0.48, freq0: 480, freq1: 140, filterType: 'lowpass', q: 1.0, gain: 0.26 });
    },
    koStamp(audioCtx, tm) {
      playTone(audioCtx, { f0: tm.sub * 1.5, f1: 34, dur: 0.50, wave: 'sawtooth', gain: 0.30 });
      playTone(audioCtx, { f0: tm.base * 2.0, f1: tm.base * 1.0, dur: 0.36, delay: 0.05, wave: 'square', gain: 0.12 });
      playNoise(audioCtx, { dur: 0.42, freq0: 950, freq1: 120, filterType: 'lowpass', q: 0.8, gain: 0.28 });
    },
    victoryFanfare(audioCtx, tm) {
      const notes = [tm.base * 1.0, tm.base * 1.25, tm.base * 1.5, tm.base * 2.0];
      notes.forEach((hz, i) => {
        playTone(audioCtx, { f0: hz, f1: hz * 1.01, dur: i === 3 ? 0.38 : 0.14, delay: i * 0.095, wave: 'triangle', gain: 0.15 });
      });
    }
  };

  function isUiSfx(name) {
    return name === 'selectMove' || name === 'selectConfirm';
  }

  function play(name, opts = {}) {
    const recipe = SFX_RECIPES[name];
    if (!recipe || !prefs.enabled) return false;
    if (isUiSfx(name) && !prefs.uiSounds) return false;
    if (!isUiSfx(name) && !prefs.combatSounds) return false;
    if (activeVoices >= MAX_VOICES) return false;
    const modId = opts.modId || activeModId();
    const audioCtx = ensureContext();
    if (!audioCtx) return false;
    try {
      const tm = getTimbre(modId);
      recipe(audioCtx, tm);
      playCount++;
      lastPlayed = { name, at: Date.now(), modId };
      sfxLog.push({ name, modId, at: lastPlayed.at });
      if (sfxLog.length > 32) sfxLog.shift();
      return true;
    } catch (_) {
      return false;
    }
  }

  function setPrefs(patch = {}) {
    if (typeof patch.enabled === 'boolean') prefs.enabled = patch.enabled;
    if (patch.volume !== undefined) prefs.volume = clamp(patch.volume, 0, 1, prefs.volume);
    if (typeof patch.uiSounds === 'boolean') prefs.uiSounds = patch.uiSounds;
    if (typeof patch.combatSounds === 'boolean') prefs.combatSounds = patch.combatSounds;
    if (typeof patch.shieldEnabled === 'boolean') prefs.shieldEnabled = patch.shieldEnabled;
    if (masterGain && masterGain.gain) masterGain.gain.value = prefs.enabled ? prefs.volume : 0;
    savePrefs();
    return { ...prefs };
  }

  function unlock() {
    const audioCtx = ensureContext();
    if (audioCtx && audioCtx.state === 'suspended' && typeof audioCtx.resume === 'function') {
      try { audioCtx.resume().then(() => { unlocked = true; }).catch(() => {}); } catch (_) {}
    } else if (audioCtx) {
      unlocked = true;
    }
    return unlocked;
  }

  function getStats() {
    return {
      prefs: { ...prefs },
      unlocked,
      activeVoices,
      playCount,
      lastPlayed: { ...lastPlayed },
      recentCount: sfxLog.length,
      shieldPatched,
      shieldHits,
      shieldLastError,
      sfxNames: Object.keys(SFX_RECIPES),
      fighterCount: Object.keys(FIGHTER_TIMBRE).length
    };
  }

  function listSfx() {
    return Object.keys(SFX_RECIPES);
  }

  function getTimbreInfo(modId) {
    return { ...getTimbre(modId) };
  }

  // Auto-install audio decode shield immediately on load & unlock on first interaction.
  installDecodeShield();
  if (typeof window.addEventListener === 'function') {
    const onGesture = () => { unlock(); };
    window.addEventListener('pointerdown', onGesture, { once: true, capture: true });
    window.addEventListener('keydown', onGesture, { once: true, capture: true });
  }

  window.ZLModAudio = {
    FIGHTER_TIMBRE,
    SFX_NAMES: Object.keys(SFX_RECIPES),
    play,
    unlock,
    setPrefs,
    getPrefs: () => ({ ...prefs }),
    getStats,
    getTimbreInfo,
    listSfx,
    installDecodeShield,
    getRecentLog: () => sfxLog.slice()
  };
})();

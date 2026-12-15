'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function makeMockAudioContext() {
  const created = { oscillators: 0, gains: 0, buffers: 0, decoded: 0, resumed: 0, decodeErrors: 0 };
  class FakeParam {
    constructor(v = 0) { this.value = v; this.ops = []; }
    setValueAtTime(v, t) { this.value = v; this.ops.push(['set', v, t]); }
    exponentialRampToValueAtTime(v, t) { this.value = v; this.ops.push(['exp', v, t]); }
    linearRampToValueAtTime(v, t) { this.value = v; this.ops.push(['lin', v, t]); }
  }
  class FakeNode {
    constructor() { this.connected = []; }
    connect(dest) { this.connected.push(dest); return dest; }
    disconnect() {}
  }
  class FakeGain extends FakeNode {
    constructor() { super(); this.gain = new FakeParam(1); created.gains++; }
  }
  class FakeOsc extends FakeNode {
    constructor() { super(); this.type = 'sine'; this.frequency = new FakeParam(440); created.oscillators++; }
    start() {}
    stop() { if (this.onended) this.onended(); }
  }
  class FakeFilter extends FakeNode {
    constructor() { super(); this.type = 'lowpass'; this.frequency = new FakeParam(1000); this.Q = new FakeParam(1); }
  }
  class FakeBufSrc extends FakeNode {
    constructor() { super(); this.buffer = null; }
    start() {}
    stop() { if (this.onended) this.onended(); }
  }
  class FakeAudioContext {
    constructor() {
      this.state = 'suspended';
      this.currentTime = 1.0;
      this.sampleRate = 22050;
      this.destination = new FakeNode();
    }
    resume() { this.state = 'running'; created.resumed++; return Promise.resolve(); }
    createGain() { return new FakeGain(); }
    createOscillator() { return new FakeOsc(); }
    createBiquadFilter() { return new FakeFilter(); }
    createBufferSource() { return new FakeBufSrc(); }
    createBuffer(ch, len, sr) {
      created.buffers++;
      const data = new Float32Array(len);
      return { numberOfChannels: ch, length: len, sampleRate: sr, duration: len / (sr || 44100), getChannelData: () => data };
    }
    decodeAudioData(buf, ok, err) {
      created.decoded++;
      if (buf && buf.corrupt) {
        created.decodeErrors++;
        const e = new Error('Unable to decode audio data');
        if (typeof err === 'function') { err(e); return undefined; }
        return Promise.reject(e);
      }
      const dummy = { duration: 0.25, length: 5512, sampleRate: 22050, numberOfChannels: 1, getChannelData: () => new Float32Array(5512) };
      if (typeof ok === 'function') { ok(dummy); return undefined; }
      return Promise.resolve(dummy);
    }
  }
  return { FakeAudioContext, created };
}

async function run() {
  const { FakeAudioContext, created } = makeMockAudioContext();
  const store = new Map();
  const windowObj = {
    AudioContext: FakeAudioContext,
    localStorage: {
      getItem: k => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v))
    },
    addEventListener() {},
    ZLFanSkins: { status: () => ({ selected: 'gogito' }) }
  };
  const timers = [];
  const ctx = vm.createContext({
    window: windowObj, globalThis: windowObj, console, Float32Array, Math, Date, Promise, Error,
    setTimeout: fn => { timers.push(fn); return timers.length; },
    clearTimeout
  });
  vm.runInContext(fs.readFileSync('mod-audio-engine.js', 'utf8'), ctx);

  const audio = windowObj.ZLModAudio;
  assert.ok(audio, 'ZLModAudio global must be exposed');

  // 1. All 15 modded fighters have distinct timbre specs & 16 SFX recipes exist.
  const sfxNames = audio.listSfx();
  assert.equal(sfxNames.length, 16);
  assert.equal(Object.keys(audio.FIGHTER_TIMBRE).length, 15);
  for (const id of ['gogito', 'lol', 'ndx', 'ue-vegito', 'ue-gogeta', 'black-frieza', 'golden-cooler', 'shadow-ui-goku', 'ssj5-goku', 'broly-ssj4-berserk', 'xeno-goku-black', 'gohan-beast-max', 'kaioken-100', 'void-jiren', 'shadow-trunks']) {
    assert.ok(audio.FIGHTER_TIMBRE[id], `missing timbre for ${id}`);
  }

  // 2. Decode error shield intercepts "Unable to decode audio data" cleanly in BOTH callback and Promise modes.
  const ac = new FakeAudioContext();
  const cbSilent = await new Promise(resolve => {
    ac.decodeAudioData({ corrupt: true }, buf => resolve(buf), () => resolve('ERROR_LEAKED'));
  });
  assert.equal(typeof cbSilent, 'object');
  assert.ok(cbSilent.duration > 0, 'shield must supply silent fallback buffer in callback mode');

  const prSilent = await ac.decodeAudioData({ corrupt: true });
  assert.equal(typeof prSilent, 'object');
  assert.ok(prSilent.duration > 0, 'shield must supply silent fallback buffer in Promise mode');
  assert.equal(audio.getStats().shieldHits, 2);

  // Valid audio still passes straight through untouched.
  const valid = await ac.decodeAudioData({ corrupt: false });
  assert.equal(valid.duration, 0.25);
  assert.equal(audio.getStats().shieldHits, 2);

  // 3. Gesture unlock + playing every SFX recipe + fighter pitch shifting.
  audio.unlock();
  assert.equal(created.resumed, 1);
  for (const name of sfxNames) {
    // Release prior clip voices so every single one of the 16 recipes executes cleanly.
    while (timers.length) timers.shift()();
    assert.equal(audio.play(name, { modId: 'gogito' }), true, `failed to play ${name}`);
  }
  // Confirm MAX_VOICES cap prevents runaway clipping during simultaneous hits.
  let accepted = 0;
  for (let i = 0; i < 20; i++) {
    if (audio.play('hitLight', { modId: 'gogito' })) accepted++;
  }
  assert.ok(accepted <= 12 && accepted >= 1, `expected MAX_VOICES cap, got ${accepted}`);
  while (timers.length) timers.shift()();
  assert.equal(audio.play('nonexistent'), false);
  assert.ok(created.oscillators >= 16);
  assert.ok(audio.getStats().playCount >= 16);

  // 4. Prefs persistence & volume clamp + mute gate.
  audio.setPrefs({ volume: 2.5, enabled: false });
  assert.equal(audio.getPrefs().volume, 1);
  assert.equal(audio.getPrefs().enabled, false);
  assert.equal(audio.play('hitHeavy'), false);
  assert.ok(store.has('ZLegendsModAudioPrefs'));

  console.log('MOD_AUDIO_ENGINE_UNIT_OK', audio.getStats());
}

run().catch(err => { console.error(err); process.exit(1); });

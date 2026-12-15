'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function makeNode(tag) {
  const listeners = {};
  return {
    tagName: tag.toUpperCase(),
    id: '',
    className: '',
    hidden: false,
    textContent: '',
    attrs: {},
    style: { cssText: '' },
    children: [],
    get firstChild() { return this.children[0] || null; },
    setAttribute(k, v) { this.attrs[k] = String(v); },
    appendChild(ch) { this.children.push(ch); return ch; },
    removeChild(ch) { const i = this.children.indexOf(ch); if (i >= 0) this.children.splice(i, 1); },
    addEventListener(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); },
    click() { (listeners.click || []).forEach(fn => fn({ target: this })); }
  };
}

const store = new Map();
const head = makeNode('head');
const body = makeNode('body');
let equipped = 'original';
let audioPlayed = [];
let unlocked = 0;

const windowObj = {
  localStorage: {
    getItem: k => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: k => store.delete(k)
  },
  addEventListener() {},
  ZLFanSkins: {
    status: () => ({ selected: equipped }),
    set: id => { equipped = id; return true; }
  },
  ZLModAudio: {
    listSfx: () => ['selectMove', 'selectConfirm', 'vanish', 'koStamp'],
    getPrefs: () => ({ enabled: true, volume: 0.5, shieldEnabled: true }),
    setPrefs: () => {},
    play: k => audioPlayed.push(k),
    getStats: () => ({ shieldHits: 1 })
  },
  ZLModVFX: {
    getStats: () => ({ particles: 4, rings: 1, popups: 0 }),
    clearAll: () => {}
  },
  ZLModCinematics: {
    clearCutsceneCache: () => {}
  },
  ZLModAI: {
    STANCE_OPTIONS: ['normal', 'stand', 'aggressive'],
    getMatchReport: () => ({ trainingEnabled: false, showHitboxes: false, infiniteKi: false, autoHealPlayer: false, autoHealEnemy: false, cpuStance: 'normal', recoveryEvents: 0, lastRecoveryReason: '', session: {} }),
    getHistory: () => [],
    toggleTraining: () => {},
    toggleHitboxes: () => {},
    setInfiniteKi: () => {},
    setAutoHealPlayer: () => {},
    setAutoHealEnemy: () => {},
    setCpuStance: () => {},
    resetSession: () => {},
    clearHistory: () => {},
    forceUnlockControls: () => { unlocked++; }
  },
  cr_getC2Runtime: () => ({ running_layout: { name: 'Cena De Luta' }, timescale: 1, all_global_vars: [], types_by_index: [] })
};
const documentObj = { head, body, createElement: makeNode };

const ctx = vm.createContext({ window: windowObj, document: documentObj, console, Object, Array, String, Number, Math, JSON });
vm.runInContext(fs.readFileSync('mod-hud.js', 'utf8'), ctx);

const hud = windowObj.ZLModHUD;
assert.ok(hud, 'ZLModHUD must be exposed');

// 1. Starts closed / hidden by default.
assert.equal(hud.isOpen(), false);
assert.equal(hud.FIGHTER_CARDS.length, 15);
for (const fc of hud.FIGHTER_CARDS) {
  assert.ok(fc.id && fc.name && fc.badge && fc.ult && fc.stats.spd > 0);
}

// 2. Opens via [M], switches all 4 tabs cleanly, closes via Escape.
assert.equal(hud.handleKeyDown('KeyM'), true);
assert.equal(hud.isOpen(), true);
const modal = body.children.find(n => n.id === 'zl-mod-hub');
assert.ok(modal && modal.hidden === false);
for (const tab of ['fighters', 'controls', 'training', 'diag']) {
  hud.setTab(tab);
  assert.equal(hud.getTab(), tab);
  assert.ok(modal.children.length >= 2, `tab ${tab} must render header + body`);
}
assert.equal(hud.handleKeyDown('Escape'), true);
assert.equal(hud.isOpen(), false);
assert.equal(modal.hidden, true);

// 3. Equipping fighter updates ZLFanSkins & localStorage & plays confirm sound.
hud.equipFighter('black-frieza');
assert.equal(equipped, 'black-frieza');
assert.equal(store.get('ZLegendsFanSkin'), 'black-frieza');
assert.ok(audioPlayed.includes('selectConfirm'));

// 4. Keybind remapping swaps conflicts cleanly and resets.
hud.setKeybind('overdrive', 'KeyR');
assert.equal(hud.getKeybinds().overdrive, 'KeyR');
assert.equal(hud.getKeybinds().vanishDash, 'KeyF', 'conflicting keybind must swap automatically');
assert.ok(store.has('ZLegendsKeybinds'));
hud.resetKeybinds();
assert.equal(hud.getKeybinds().overdrive, 'KeyF');
assert.equal(hud.getKeybinds().vanishDash, 'KeyR');

console.log('MOD_HUD_UNIT_OK', hud.FIGHTER_CARDS.length, 'fighter cards & 4 tabs verified');

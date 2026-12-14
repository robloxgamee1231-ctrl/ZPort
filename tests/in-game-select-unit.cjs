const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');

const runtime = {
  running_layout: { name: 'Menu Inicial' },
  all_global_vars: [{ name: 'Jogador', data: 1 }]
};
const store = new Map([['ZLegendsCustomFighters', JSON.stringify([
  { id: 'custom-hero', name: 'Arc Hero', type: 't89', badge: '#00ffd0', hue: 120, sat: 140, bright: 100, speed: 1.2, jump: 1.1 }
])]]);
let selected = 'original';
const applied = [];
const window = {
  cr_getC2Runtime: () => runtime,
  localStorage: { getItem: k => store.get(k) || null, setItem: (k, v) => store.set(k, v) },
  ZLFanSkins: {
    BASE_FIGHTERS: [
      { type: 't56', fighterId: 2, label: 'Gogeta Blue' },
      { type: 't57', fighterId: 3, label: 'Vegito Blue' },
      { type: 't89', fighterId: 35, label: 'Frieza' }
    ],
    PRESETS: {
      gogito: { id: 'gogito', name: 'GOGITO', fighterId: 2 },
      lol: { id: 'lol', name: 'Lol', fighterId: 3 },
      'black-frieza': { id: 'black-frieza', name: 'Black Frieza', fighterId: 35 }
    },
    set(id) { selected = id; applied.push(['set', id]); },
    setProfile(p) { selected = p.id; applied.push(['profile', p.id]); },
    status: () => ({ selected })
  }
};

function makeEl(tag) {
  const kids = [];
  return {
    tag,
    style: {},
    dataset: {},
    hidden: false,
    textContent: '',
    children: kids,
    get firstChild() { return kids[0] || null; },
    appendChild(c) { kids.push(c); return c; },
    removeChild(c) { const i = kids.indexOf(c); if (i >= 0) kids.splice(i, 1); },
    addEventListener() {},
    setAttribute() {}
  };
}
const body = makeEl('body');
vm.runInNewContext(fs.readFileSync('in-game-select.js', 'utf8'), {
  window,
  document: { body, createElement: makeEl },
  Map,
  Object,
  Array,
  JSON,
  console
});

// Hidden outside Character Select
window.ZLInGameSelect.refresh();
assert.equal(body.children.length, 0);

// Appears inside Nova Selecao De Personagens with real pixel portraits + custom fighter
runtime.running_layout.name = 'Nova Selecao De Personagens';
window.ZLInGameSelect.refresh();
const bar = body.children[0];
assert.equal(bar.hidden, false);
const entries = window.ZLInGameSelect.entries();
assert.equal(entries.length, 5); // original + gogito + lol + black-frieza + custom-hero
assert.equal(entries.find(e => e.id === 'gogito').portrait, 'mod-portraits/gogito.png');

// Selecting Gogito equips it and sets Jogador to 2 (Gogeta Blue); clicking again toggles to 3 (Vegito Blue)
assert.equal(window.ZLInGameSelect.select('gogito'), true);
assert.equal(selected, 'gogito');
assert.equal(runtime.all_global_vars[0].data, 2);
assert.equal(window.ZLInGameSelect.select('gogito'), true);
assert.equal(runtime.all_global_vars[0].data, 3);

// Selecting Black Frieza sets Jogador to 35
assert.equal(window.ZLInGameSelect.select('black-frieza'), true);
assert.equal(runtime.all_global_vars[0].data, 35);

// Selecting user custom fighter applies setProfile and sets base fighterId (Frieza 35)
assert.equal(window.ZLInGameSelect.select('custom-hero'), true);
assert.equal(selected, 'custom-hero');
assert.equal(runtime.all_global_vars[0].data, 35);

// Hidden again when leaving Character Select
runtime.running_layout.name = 'Cena De Luta';
window.ZLInGameSelect.refresh();
assert.equal(bar.hidden, true);

console.log('In-game character select bar, real pixel portraits, Gogito A/B swap, Jogador ID sync, and custom fighter checks passed');

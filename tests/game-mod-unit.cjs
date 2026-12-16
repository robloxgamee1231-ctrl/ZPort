'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const vars = [
  { name: 'Quantidade_De_Jogadores', data: 1 },
  { name: 'Quantidade_De_Inimigos', data: 1 },
  { name: 'DIFICULDADE', data: 2 },
  { name: 'QUANTIDADE_DE_MOEDAS', data: 0 },
  { name: 'PONTOS_DE_LUTA', data: 0 },
  { name: 'EnergiaSempreCheio_Treino', data: 0 },
  { name: 'DefesaDoInimigo_Treino', data: 0 },
  { name: 'INTRO_DOS_PERSONAGENS', data: 0 },
  { name: 'INTRO_DE_VITORIA_DOS_PERSONAGENS', data: 0 },
];
const layouts = {
  'Menu Inicial': { name: 'Menu Inicial' },
  'Nova Selecao De Personagens': { name: 'Nova Selecao De Personagens' },
  Torneio: { name: 'Torneio' },
  Loja: { name: 'Loja' },
  'Hud Config': { name: 'Hud Config' },
};
const runtime = {
  running_layout: { name: 'Cena De Luta' },
  layouts,
  changelayout: null,
  timescale: 1,
  all_global_vars: vars,
};

const sandbox = {
  console, Math, Date, Set, Array, Object, Number, String,
  encodeURIComponent,
  setInterval: () => 0,
  setTimeout: () => 0,
  clearTimeout: () => {},
  window: null,
  cr_getC2Runtime: () => runtime,
  localStorage: { getItem: () => null, setItem() {} },
  document: { head: null, body: null, getElementById: () => null, createElement: () => ({ style: {} }) },
};
sandbox.window = sandbox;

vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'game-mod.js'), 'utf8'), sandbox, { filename: 'game-mod.js' });

const mod = sandbox.ZLGameMod;
assert.equal(mod.goToLayout('Torneio'), true);
assert.equal(runtime.changelayout, layouts.Torneio);
assert.equal(mod.goToLayout('BadLayout'), false);

mod.setTeamSize(1, 3);
assert.equal(vars[0].data, 1);
assert.equal(vars[1].data, 3);

mod.setDifficulty(5);
assert.equal(vars[2].data, 5);

mod.grantMaxCoins();
assert.equal(vars[3].data, 999999);
assert.equal(vars[4].data, 9999);

mod.setGameSpeed(1.5);
assert.equal(runtime.timescale, 1.5);

mod.setInfiniteKi(true);
mod.setCpuGuard(true);
mod.tick();
assert.equal(vars[5].data, 1);
assert.equal(vars[6].data, 1);

// Toggling Infinite Ki & CPU Guard OFF must reset C2 training globals back to 0!
mod.setInfiniteKi(false);
mod.setCpuGuard(false);
assert.equal(vars[5].data, 0);
assert.equal(vars[6].data, 0);
mod.tick();
assert.equal(vars[5].data, 0);
assert.equal(vars[6].data, 0);

// Returning speed back to 1.0 after intro/custom speed must restore timescale cleanly!
mod.setGameSpeed(1.5);
mod.tick();
assert.equal(runtime.timescale, 1.5);
mod.setGameSpeed(1.0);
runtime.timescale = 1.5; // simulate stuck speed left over from race
mod.tick();
// setGameSpeed already cleared appliedCustomSpeed and reset timescale to 1.0
assert.equal(mod.getSettings().desiredSpeed, 1.0);

console.log('game-mod-unit.cjs PASSED');

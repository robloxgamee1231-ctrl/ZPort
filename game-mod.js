/* Zero-overlay native Construct 2 game-modes & Overdrive engine for Z Legends 3: NDX Overdrive Edition.
   Wires directly into Construct 2's real layouts, globals, and native Text objects — ZERO HTML overlays!
     - Mode jumps: Menu Inicial, Nova Selecao De Personagens, Torneio, Loja, Hud Config
     - Team Battles: Quantidade_De_Jogadores x Quantidade_De_Inimigos (1v1, 2v2, 3v3, 1v3, 3v1)
     - CPU Difficulty (DIFICULDADE 1..5), Game Speed (runtime.timescale), Stage Atmosphere lighting
     - Training/Overdrive flags: Infinite Ki (EnergiaSempreCheio_Treino), CPU Guard (DefesaDoInimigo_Treino)
     - Shop Coins (999,999 QUANTIDADE_DE_MOEDAS) & Battle Points (9,999 PONTOS_DE_LUTA)
     - Native C2 in-canvas credit ("Made and ported by ndx") patched directly onto existing Menu Text objects. */
(() => {
  'use strict';

  const MENU_LAYOUT = 'Menu Inicial';
  const BATTLE_LAYOUT = 'Cena De Luta';
  const SELECT_LAYOUT = 'Nova Selecao De Personagens';
  const VALID_LAYOUTS = new Set([MENU_LAYOUT, SELECT_LAYOUT, 'Torneio', 'Loja', 'Hud Config']);
  const STAGE_FILTERS = {
    normal: '',
    hyper: 'contrast(1.12) saturate(1.22) brightness(1.04)',
    tournament: 'contrast(1.10) sepia(0.18) saturate(1.28) brightness(1.03)',
    void: 'contrast(1.22) brightness(0.84) saturate(1.30)',
  };

  let stageMode = 'normal';
  let desiredSpeed = 1.0;
  let infiniteKi = false;
  let cpuGuard = false;
  const origMenuTexts = new WeakMap();

  function getGlobalObj(runtime, name) {
    const vars = runtime?.all_global_vars;
    if (!Array.isArray(vars)) return null;
    return vars.find(v => v && v.name === name) || null;
  }

  function setGlobal(runtime, name, val) {
    const hit = getGlobalObj(runtime, name);
    if (!hit) return false;
    hit.data = val;
    return true;
  }

  function getGlobal(runtime, name) {
    const hit = getGlobalObj(runtime, name);
    return hit ? Number(hit.data || 0) : 0;
  }

  function goToLayout(name) {
    if (!VALID_LAYOUTS.has(name)) return false;
    const runtime = window.cr_getC2Runtime?.();
    if (!runtime || !runtime.layouts) return false;
    const target = runtime.layouts[name];
    if (!target) return false;
    runtime.changelayout = target;
    return true;
  }

  function setTeamSize(players, enemies) {
    const p = Math.max(1, Math.min(3, Math.round(Number(players) || 1)));
    const e = Math.max(1, Math.min(3, Math.round(Number(enemies) || 1)));
    const runtime = window.cr_getC2Runtime?.();
    if (runtime) {
      setGlobal(runtime, 'Quantidade_De_Jogadores', p);
      setGlobal(runtime, 'Quantidade_De_Inimigos', e);
    }
    try { localStorage.setItem('ZLegendsTeam', `${p}v${e}`); } catch (_) {}
    return { players: p, enemies: e };
  }

  function setDifficulty(level) {
    const d = Math.max(1, Math.min(5, Math.round(Number(level) || 2)));
    const runtime = window.cr_getC2Runtime?.();
    if (runtime) setGlobal(runtime, 'DIFICULDADE', d);
    try { localStorage.setItem('ZLegendsDiff', String(d)); } catch (_) {}
    return d;
  }

  function setGameSpeed(mult) {
    const s = Math.max(0.5, Math.min(1.75, Number(mult) || 1.0));
    desiredSpeed = s;
    const runtime = window.cr_getC2Runtime?.();
    if (runtime && runtime.running_layout?.name === BATTLE_LAYOUT) runtime.timescale = s;
    try { localStorage.setItem('ZLegendsSpeed', String(s)); } catch (_) {}
    return s;
  }

  function setInfiniteKi(on) {
    infiniteKi = !!on;
    try { localStorage.setItem('ZLegendsInfKi', infiniteKi ? '1' : '0'); } catch (_) {}
    return infiniteKi;
  }

  function setCpuGuard(on) {
    cpuGuard = !!on;
    try { localStorage.setItem('ZLegendsCpuGuard', cpuGuard ? '1' : '0'); } catch (_) {}
    return cpuGuard;
  }

  function grantMaxCoins() {
    const runtime = window.cr_getC2Runtime?.();
    if (!runtime) return false;
    const c = getGlobalObj(runtime, 'QUANTIDADE_DE_MOEDAS');
    const p = getGlobalObj(runtime, 'PONTOS_DE_LUTA');
    if (c && Number(c.data || 0) < 999999) c.data = 999999;
    if (p && Number(p.data || 0) < 9999) p.data = 9999;
    return true;
  }

  function applyStageMode(mode) {
    stageMode = Object.prototype.hasOwnProperty.call(STAGE_FILTERS, mode) ? mode : 'normal';
    try { localStorage.setItem('ZLegendsStageMode', stageMode); } catch (_) {}
    if (typeof document === 'undefined') return stageMode;
    const wrap = document.getElementById('c2canvasdiv');
    if (wrap) wrap.style.filter = STAGE_FILTERS[stageMode] || '';
    return stageMode;
  }

  // Patch existing native Construct 2 Text instances (rendered directly by C2 WebGL, zero HTML overlays!).
  function patchNativeMenuCredit(runtime) {
    const textPlugin = window.cr?.plugins_?.Text;
    if (!textPlugin || !Array.isArray(runtime?.types_by_index)) return;
    for (const type of runtime.types_by_index) {
      if (!type || type.plugin !== textPlugin || !Array.isArray(type.instances)) continue;
      for (const inst of type.instances) {
        if (!inst || typeof inst.text !== 'string') continue;
        if (!origMenuTexts.has(inst)) origMenuTexts.set(inst, inst.text);
        const orig = origMenuTexts.get(inst);
        if (/^(v?\d+\.\d+|beta|z\s*legends|credit|geneildo)/i.test(orig.trim()) && !/ndx/i.test(inst.text)) {
          inst.text = `${orig.trim()} · Modded Legends 3 · Made and ported by ndx`;
          inst.text_changed = true;
          runtime.redraw = true;
        }
      }
    }
  }

  function applyPersistentFlags(runtime, layoutName) {
    if (layoutName === MENU_LAYOUT) {
      grantMaxCoins();
      patchNativeMenuCredit(runtime);
    } else if (layoutName === 'Loja') {
      grantMaxCoins();
    }
    if (layoutName === BATTLE_LAYOUT) {
      const inIntro = getGlobal(runtime, 'INTRO_DOS_PERSONAGENS') === 1;
      const inWin = getGlobal(runtime, 'INTRO_DE_VITORIA_DOS_PERSONAGENS') === 1;
      if (desiredSpeed !== 1.0 && !inIntro && !inWin && typeof runtime.timescale === 'number') {
        runtime.timescale = desiredSpeed;
      }
      if (infiniteKi) {
        const kiVar = getGlobalObj(runtime, 'EnergiaSempreCheio_Treino');
        if (kiVar) kiVar.data = 1;
        const p1 = window.ZLFanSkins?.findPlayerInst?.(runtime, window.ZLFanSkins?.status?.()?.profile);
        if (p1 && Array.isArray(p1.instance_vars) && p1.type?.instvar_names) {
          p1.type.instvar_names.forEach((n, idx) => {
            if (typeof n === 'string' && /^(Energia|Ki)$/i.test(n) && typeof p1.instance_vars[idx] === 'number') {
              p1.instance_vars[idx] = Math.max(p1.instance_vars[idx], 100);
            }
          });
        }
      }
      if (cpuGuard) {
        const guardVar = getGlobalObj(runtime, 'DefesaDoInimigo_Treino');
        if (guardVar) guardVar.data = 1;
      }
    }
  }

  function tick() {
    const runtime = window.cr_getC2Runtime?.();
    if (!runtime || !runtime.running_layout) return;
    applyPersistentFlags(runtime, runtime.running_layout.name);
  }

  try {
    const savedStage = localStorage.getItem('ZLegendsStageMode');
    if (savedStage) applyStageMode(savedStage);
    const savedSpeed = Number(localStorage.getItem('ZLegendsSpeed') || '1');
    if (Number.isFinite(savedSpeed) && savedSpeed >= 0.5 && savedSpeed <= 1.75) desiredSpeed = savedSpeed;
    infiniteKi = localStorage.getItem('ZLegendsInfKi') === '1';
    cpuGuard = localStorage.getItem('ZLegendsCpuGuard') === '1';
  } catch (_) {}

  if (typeof setInterval === 'function') setInterval(() => { try { tick(); } catch (_) {} }, 150);

  window.ZLGameMod = {
    VALID_LAYOUTS: Array.from(VALID_LAYOUTS),
    STAGE_FILTERS,
    goToLayout,
    setTeamSize,
    setDifficulty,
    setGameSpeed,
    setInfiniteKi,
    setCpuGuard,
    grantMaxCoins,
    setStageMode: applyStageMode,
    getStageMode: () => stageMode,
    getSettings: () => ({ stageMode, desiredSpeed, infiniteKi, cpuGuard }),
    tick,
  };
})();

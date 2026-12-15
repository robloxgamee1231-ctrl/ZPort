/* Arcade Combo Trial & Rank Engine for all 15 modded fighters (45 handcrafted trials total).
   Tracks real Construct 2 hits (ContadorDeHits), key inputs, Vanish Dash, Overdrive, and Ultimate finishers.
   Hidden by default until toggled with [N] or opened from the Mod Hub. Strictly suppressed during Intro box. */
(() => {
  'use strict';
  const BATTLE_LAYOUT = 'Cena De Luta';
  const STORAGE_KEY = 'ZLegendsComboTrials';

  // 3 handcrafted arcade combo trials per modded fighter (45 total): Rookie, Striker, Master.
  const TRIALS = {
    gogito: [
      { id: 'gogito-1', name: 'Fusion Starter', diff: 'EASY', steps: ['J', 'K', 'L'], minHits: 4, requireKeys: ['KeyJ', 'KeyK', 'KeyL'], reward: '50 Z' },
      { id: 'gogito-2', name: 'Potara Vanish Link', diff: 'MED', steps: ['J', 'K', 'R', 'J', 'L'], minHits: 6, requireKeys: ['KeyR', 'KeyL'], reward: '150 Z' },
      { id: 'gogito-3', name: 'Stardust Final', diff: ['HARD'], diffLabel: 'HARD', steps: ['F', 'J', 'K', 'R', 'E'], minHits: 10, requireKeys: ['KeyF', 'KeyE'], reward: 'Z MEDAL' }
    ],
    lol: [
      { id: 'lol-1', name: 'Violet Flurry', diff: 'EASY', steps: ['J', 'J', 'K', 'L'], minHits: 4, requireKeys: ['KeyJ', 'KeyK'], reward: '50 Z' },
      { id: 'lol-2', name: 'Potara Blink', diff: 'MED', steps: ['K', 'L', 'R', 'P'], minHits: 6, requireKeys: ['KeyR', 'KeyP'], reward: '150 Z' },
      { id: 'lol-3', name: 'Final Violet Sword', diff: 'HARD', steps: ['F', 'K', 'L', 'R', 'E'], minHits: 9, requireKeys: ['KeyF', 'KeyE'], reward: 'Z MEDAL' }
    ],
    ndx: [
      { id: 'ndx-1', name: 'Stardust Kick', diff: 'EASY', steps: ['J', 'K', 'L'], minHits: 4, requireKeys: ['KeyJ', 'KeyL'], reward: '50 Z' },
      { id: 'ndx-2', name: 'Violet Breaker', diff: 'MED', steps: ['J', 'L', 'R', 'P'], minHits: 6, requireKeys: ['KeyR', 'KeyP'], reward: '150 Z' },
      { id: 'ndx-3', name: 'Punisher Finisher', diff: 'HARD', steps: ['F', 'J', 'K', 'E'], minHits: 9, requireKeys: ['KeyF', 'KeyE'], reward: 'Z MEDAL' }
    ],
    'ue-vegito': [
      { id: 'ue-vegito-1', name: 'Ego Warmup', diff: 'EASY', steps: ['J', 'K', 'L'], minHits: 4, requireKeys: ['KeyJ', 'KeyK'], reward: '50 Z' },
      { id: 'ue-vegito-2', name: 'Hakai Snowball', diff: 'MED', steps: ['F', 'J', 'K', 'L', 'P'], minHits: 7, requireKeys: ['KeyF', 'KeyP'], reward: '150 Z' },
      { id: 'ue-vegito-3', name: 'Sovereign Impact', diff: 'HARD', steps: ['F', 'J', 'R', 'K', 'E'], minHits: 11, requireKeys: ['KeyF', 'KeyR', 'KeyE'], reward: 'Z MEDAL' }
    ],
    'ue-gogeta': [
      { id: 'ue-gogeta-1', name: 'Destroyer Chain', diff: 'EASY', steps: ['J', 'K', 'L'], minHits: 4, requireKeys: ['KeyJ', 'KeyK'], reward: '50 Z' },
      { id: 'ue-gogeta-2', name: 'Hakai Rush', diff: 'MED', steps: ['K', 'L', 'R', 'L'], minHits: 7, requireKeys: ['KeyR', 'KeyL'], reward: '150 Z' },
      { id: 'ue-gogeta-3', name: 'Stardust Destroyer', diff: 'HARD', steps: ['F', 'K', 'R', 'P', 'E'], minHits: 11, requireKeys: ['KeyF', 'KeyE'], reward: 'Z MEDAL' }
    ],
    'black-frieza': [
      { id: 'black-frieza-1', name: 'Death Needle', diff: 'EASY', steps: ['J', 'J', 'K'], minHits: 4, requireKeys: ['KeyJ', 'KeyK'], reward: '50 Z' },
      { id: 'black-frieza-2', name: 'Imperial Blitz', diff: 'MED', steps: ['R', 'J', 'K', 'P'], minHits: 6, requireKeys: ['KeyR', 'KeyP'], reward: '150 Z' },
      { id: 'black-frieza-3', name: 'Eclipse Execution', diff: 'HARD', steps: ['F', 'R', 'L', 'E'], minHits: 10, requireKeys: ['KeyF', 'KeyE'], reward: 'Z MEDAL' }
    ],
    'golden-cooler': [
      { id: 'golden-cooler-1', name: 'Tyrant Crush', diff: 'EASY', steps: ['J', 'K', 'L'], minHits: 4, requireKeys: ['KeyK', 'KeyL'], reward: '50 Z' },
      { id: 'golden-cooler-2', name: 'Molten Barrage', diff: 'MED', steps: ['K', 'L', 'P'], minHits: 6, requireKeys: ['KeyL', 'KeyP'], reward: '150 Z' },
      { id: 'golden-cooler-3', name: 'Golden Supernova', diff: 'HARD', steps: ['F', 'L', 'R', 'E'], minHits: 9, requireKeys: ['KeyF', 'KeyE'], reward: 'Z MEDAL' }
    ],
    'shadow-ui-goku': [
      { id: 'shadow-ui-goku-1', name: 'Silent Step', diff: 'EASY', steps: ['J', 'K', 'R'], minHits: 4, requireKeys: ['KeyJ', 'KeyR'], reward: '50 Z' },
      { id: 'shadow-ui-goku-2', name: 'Void Counter', diff: 'MED', steps: ['R', 'J', 'K', 'L'], minHits: 7, requireKeys: ['KeyR', 'KeyL'], reward: '150 Z' },
      { id: 'shadow-ui-goku-3', name: 'Phantom Instinct', diff: 'HARD', steps: ['F', 'R', 'J', 'K', 'E'], minHits: 10, requireKeys: ['KeyF', 'KeyR', 'KeyE'], reward: 'Z MEDAL' }
    ],
    'ssj5-goku': [
      { id: 'ssj5-goku-1', name: 'Primal String', diff: 'EASY', steps: ['J', 'K', 'L'], minHits: 4, requireKeys: ['KeyJ', 'KeyK'], reward: '50 Z' },
      { id: 'ssj5-goku-2', name: 'Silver Gale', diff: 'MED', steps: ['K', 'L', 'R', 'P'], minHits: 7, requireKeys: ['KeyR', 'KeyP'], reward: '150 Z' },
      { id: 'ssj5-goku-3', name: 'Silver Dragon Fist', diff: 'HARD', steps: ['F', 'K', 'R', 'E'], minHits: 10, requireKeys: ['KeyF', 'KeyE'], reward: 'Z MEDAL' }
    ],
    'broly-ssj4-berserk': [
      { id: 'broly-ssj4-berserk-1', name: 'Brute Slam', diff: 'EASY', steps: ['J', 'L', 'L'], minHits: 4, requireKeys: ['KeyJ', 'KeyL'], reward: '50 Z' },
      { id: 'broly-ssj4-berserk-2', name: 'Rampage Carry', diff: 'MED', steps: ['F', 'J', 'K', 'L'], minHits: 8, requireKeys: ['KeyF', 'KeyL'], reward: '150 Z' },
      { id: 'broly-ssj4-berserk-3', name: 'Omega Eraser', diff: 'HARD', steps: ['F', 'L', 'R', 'E'], minHits: 12, requireKeys: ['KeyF', 'KeyE'], reward: 'Z MEDAL' }
    ],
    'xeno-goku-black': [
      { id: 'xeno-goku-black-1', name: 'Crimson Cut', diff: 'EASY', steps: ['J', 'K', 'P'], minHits: 4, requireKeys: ['KeyJ', 'KeyP'], reward: '50 Z' },
      { id: 'xeno-goku-black-2', name: 'Scythe Crossup', diff: 'MED', steps: ['R', 'J', 'L', 'P'], minHits: 6, requireKeys: ['KeyR', 'KeyP'], reward: '150 Z' },
      { id: 'xeno-goku-black-3', name: 'Time-Breaker Rift', diff: 'HARD', steps: ['F', 'R', 'K', 'E'], minHits: 10, requireKeys: ['KeyF', 'KeyE'], reward: 'Z MEDAL' }
    ],
    'gohan-beast-max': [
      { id: 'gohan-beast-max-1', name: 'Beast Snap', diff: 'EASY', steps: ['J', 'K', 'L'], minHits: 4, requireKeys: ['KeyJ', 'KeyK'], reward: '50 Z' },
      { id: 'gohan-beast-max-2', name: 'Ascended Kick', diff: 'MED', steps: ['K', 'L', 'R', 'P'], minHits: 7, requireKeys: ['KeyR', 'KeyP'], reward: '150 Z' },
      { id: 'gohan-beast-max-3', name: 'Hyper Cannon', diff: 'HARD', steps: ['F', 'K', 'L', 'E'], minHits: 10, requireKeys: ['KeyF', 'KeyE'], reward: 'Z MEDAL' }
    ],
    'kaioken-100': [
      { id: 'kaioken-100-1', name: 'Crimson Burst', diff: 'EASY', steps: ['J', 'J', 'K', 'L'], minHits: 5, requireKeys: ['KeyJ', 'KeyL'], reward: '50 Z' },
      { id: 'kaioken-100-2', name: 'Overclock Dash', diff: 'MED', steps: ['F', 'R', 'J', 'K', 'P'], minHits: 8, requireKeys: ['KeyF', 'KeyR'], reward: '150 Z' },
      { id: 'kaioken-100-3', name: 'Limitless ×100', diff: 'HARD', steps: ['F', 'J', 'K', 'R', 'E'], minHits: 12, requireKeys: ['KeyF', 'KeyE'], reward: 'Z MEDAL' }
    ],
    'void-jiren': [
      { id: 'void-jiren-1', name: 'Gravity Jab', diff: 'EASY', steps: ['J', 'K', 'L'], minHits: 4, requireKeys: ['KeyJ', 'KeyK'], reward: '50 Z' },
      { id: 'void-jiren-2', name: 'Glare Wallbreak', diff: 'MED', steps: ['L', 'P', 'R', 'L'], minHits: 7, requireKeys: ['KeyP', 'KeyR'], reward: '150 Z' },
      { id: 'void-jiren-3', name: 'Singularity Pillar', diff: 'HARD', steps: ['F', 'L', 'R', 'E'], minHits: 10, requireKeys: ['KeyF', 'KeyE'], reward: 'Z MEDAL' }
    ],
    'shadow-trunks': [
      { id: 'shadow-trunks-1', name: 'Eclipse Slash', diff: 'EASY', steps: ['J', 'K', 'L'], minHits: 4, requireKeys: ['KeyJ', 'KeyL'], reward: '50 Z' },
      { id: 'shadow-trunks-2', name: 'Blade Blink', diff: 'MED', steps: ['K', 'R', 'J', 'P'], minHits: 6, requireKeys: ['KeyR', 'KeyP'], reward: '150 Z' },
      { id: 'shadow-trunks-3', name: 'Shadow Spirit Sword', diff: 'HARD', steps: ['F', 'R', 'K', 'E'], minHits: 10, requireKeys: ['KeyF', 'KeyE'], reward: 'Z MEDAL' }
    ]
  };

  // Normalize Gogito's diff string cleanly
  TRIALS.gogito[2].diff = 'HARD';
  delete TRIALS.gogito[2].diffLabel;

  const RANK_THRESHOLDS = [
    { minHits: 24, rank: 'Z', color: '#ffd24d', label: 'GODLIKE' },
    { minHits: 16, rank: 'S', color: '#6ef2ff', label: 'SUPREME' },
    { minHits: 11, rank: 'A', color: '#b474ff', label: 'AWESOME' },
    { minHits: 7, rank: 'B', color: '#65f2a2', label: 'GREAT' },
    { minHits: 4, rank: 'C', color: '#eef4ff', label: 'GOOD' },
    { minHits: 1, rank: 'D', color: '#9eb3cb', label: 'HIT' }
  ];

  let visible = false;
  let activeTrialIdx = 0;
  let completed = loadCompleted();
  let seenKeysThisCombo = new Set();
  let lastHits = 0;
  let peakRank = null;
  let bannerUntil = 0;
  let bannerText = '';
  let panel = null;
  let lastFighterId = '';

  function loadCompleted() {
    try {
      const raw = window.localStorage?.getItem?.(STORAGE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (_) {
      return {};
    }
  }

  function saveCompleted() {
    try { window.localStorage?.setItem?.(STORAGE_KEY, JSON.stringify(completed)); } catch (_) {}
  }

  function computeRank(hits) {
    for (const r of RANK_THRESHOLDS) {
      if (hits >= r.minHits) return r;
    }
    return null;
  }

  function activeFighterId() {
    const id = window.ZLFanSkins?.status?.()?.selected || 'original';
    return TRIALS[id] ? id : 'gogito';
  }

  function getTrialsFor(modId) {
    return TRIALS[modId] || TRIALS.gogito;
  }

  function getActiveTrial() {
    const fid = activeFighterId();
    const list = getTrialsFor(fid);
    if (activeTrialIdx >= list.length) activeTrialIdx = 0;
    return { fighterId: fid, trial: list[activeTrialIdx], index: activeTrialIdx, total: list.length };
  }

  function getProgress() {
    const totalTrials = Object.values(TRIALS).reduce((sum, list) => sum + list.length, 0);
    const doneCount = Object.keys(completed).filter(k => completed[k] === true).length;
    return { completed: doneCount, total: totalTrials, pct: totalTrials ? Math.round((doneCount / totalTrials) * 100) : 0 };
  }

  function recordKey(code) {
    if (!code) return;
    seenKeysThisCombo.add(code);
  }

  function ensurePanel() {
    if (typeof document === 'undefined' || !document.createElement || !document.body) return null;
    if (!panel) {
      panel = document.createElement('div');
      panel.id = 'zl-combo-hud';
      panel.setAttribute?.('aria-live', 'polite');
      panel.style.cssText = 'position:fixed;right:10px;bottom:10px;z-index:7;width:236px;pointer-events:none;background:rgba(8,14,26,0.90);border:2px solid #ffd24d;border-radius:8px;padding:8px 10px;color:#eef4ff;font:11px/1.4 monospace;box-shadow:0 6px 20px rgba(0,0,0,0.6)';
      document.body.appendChild(panel);
    }
    return panel;
  }

  function hidePanel() {
    if (panel) panel.hidden = true;
  }

  function renderPanel(hits, info) {
    const el = ensurePanel();
    if (!el) return;
    el.hidden = false;
    const { trial, index, total } = info;
    const isDone = !!completed[trial.id];
    const prog = getProgress();
    const rank = computeRank(hits) || peakRank;
    const keyStatus = trial.requireKeys.map(k => {
      const short = k.replace(/^Key/, '');
      const ok = seenKeysThisCombo.has(k);
      return `<span style="color:${ok ? '#65f2a2' : '#7f93ad'}">${ok ? '✓' : '·'}${short}</span>`;
    }).join(' ');
    const rankLine = rank ? `<span style="color:${rank.color};font-weight:800">[${rank.rank}] ${rank.label}</span>` : '<span style="color:#8ea4be">Ready…</span>';
    const banner = Date.now() < bannerUntil
      ? `<div style="margin-top:4px;padding:3px 5px;background:#1c3b2c;border:1px solid #65f2a2;color:#b8ffd7;font-weight:700">${bannerText}</div>`
      : '';
    el.innerHTML =
      `<div style="display:flex;justify-content:space-between;color:#ffd24d;font-weight:800">` +
      `<span>TRIAL ${index + 1}/${total} · ${trial.diff}</span>` +
      `<span>${isDone ? '★ CLEARED' : trial.reward}</span></div>` +
      `<div style="font-weight:700;margin:2px 0;color:#ffffff">${trial.name}</div>` +
      `<div style="color:#9bdfff;margin-bottom:3px">${trial.steps.join(' → ')}</div>` +
      `<div style="display:flex;justify-content:space-between"><span>Hits: ${hits}/${trial.minHits}</span>${rankLine}</div>` +
      `<div style="display:flex;justify-content:space-between;margin-top:3px;font-size:10px;color:#b8cde6"><span>Keys: ${keyStatus}</span><span>${prog.completed}/${prog.total}</span></div>` +
      banner;
  }

  function completeTrial(trial) {
    if (completed[trial.id]) return false;
    completed[trial.id] = true;
    saveCompleted();
    bannerText = `CLEARED: ${trial.name}!`;
    bannerUntil = Date.now() + 2600;
    window.ZLModAudio?.play?.('victoryFanfare');
    window.ZLModVFX?.triggerKoStamp?.('CLEAR!');
    // Auto-advance to the next incomplete trial for the same fighter.
    const fid = activeFighterId();
    const list = getTrialsFor(fid);
    const nextIdx = list.findIndex(t => !completed[t.id]);
    if (nextIdx >= 0) activeTrialIdx = nextIdx;
    return true;
  }

  function tick() {
    const runtime = window.cr_getC2Runtime?.();
    const layout = runtime?.running_layout?.name || '';
    const cineState = window.ZLModCinematics?.getState?.();

    // Suppress cleanly outside battle, when toggled off, or while Intro box is active.
    if (!visible || layout !== BATTLE_LAYOUT || cineState?.kind === 'intro') {
      hidePanel();
      return;
    }

    const fid = activeFighterId();
    if (fid !== lastFighterId) {
      lastFighterId = fid;
      const list = getTrialsFor(fid);
      const nextIdx = list.findIndex(t => !completed[t.id]);
      activeTrialIdx = nextIdx >= 0 ? nextIdx : 0;
    }

    const hits = Math.max(0, Number(runtime?.all_global_vars?.find(v => v && v.name === 'ContadorDeHits')?.data || 0));
    if (hits > 0) {
      const r = computeRank(hits);
      if (r) peakRank = r;
      const info = getActiveTrial();
      const allKeysMet = info.trial.requireKeys.every(k => seenKeysThisCombo.has(k));
      if (hits >= info.trial.minHits && allKeysMet && !completed[info.trial.id]) {
        completeTrial(info.trial);
      }
    } else if (lastHits > 0) {
      seenKeysThisCombo.clear();
    }
    lastHits = hits;
    renderPanel(hits, getActiveTrial());
  }

  function toggle(force) {
    visible = typeof force === 'boolean' ? force : !visible;
    tick();
    return visible;
  }

  function selectTrial(idx) {
    const info = getActiveTrial();
    activeTrialIdx = ((Number(idx) || 0) % info.total + info.total) % info.total;
    seenKeysThisCombo.clear();
    tick();
    return activeTrialIdx;
  }

  function resetProgress() {
    completed = {};
    saveCompleted();
    seenKeysThisCombo.clear();
    peakRank = null;
    bannerUntil = 0;
    return true;
  }

  function handleKeyDown(code) {
    recordKey(code);
    if (code === 'KeyN') { toggle(); return true; }
    return false;
  }

  if (typeof window.addEventListener === 'function') {
    window.addEventListener('keydown', e => {
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      if (e.target?.closest && e.target.closest('button,input,select,textarea,[contenteditable="true"]')) return;
      if (handleKeyDown(e.code)) e.preventDefault();
    }, true);
  }
  if (typeof setInterval === 'function') setInterval(tick, 140);

  window.ZLModCombos = {
    TRIALS,
    RANK_THRESHOLDS,
    tick,
    toggle,
    selectTrial,
    recordKey,
    computeRank,
    getActiveTrial,
    getTrialsFor,
    getProgress,
    resetProgress,
    handleKeyDown,
    isVisible: () => visible
  };
})();

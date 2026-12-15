/* Training Mode ([B]), Live Hitbox/Hurtbox Visualizer ([H]), Input History Ring Buffer,
   DPS/Combo Telemetry, Match History Persistence, and Anti-Softlock Watchdog for Z Legends 3. */
(() => {
  'use strict';
  const BATTLE_LAYOUT = 'Cena De Luta';
  const HISTORY_KEY = 'ZLegendsMatchStats';
  const MAX_HISTORY_ENTRIES = 20;
  const MAX_INPUT_LOG = 14;
  const FX_W = 542;
  const FX_H = 290;
  const LOCK_TIMEOUT_MS = 3800;

  const KEY_GLYPHS = {
    ArrowLeft: '←', KeyA: '←',
    ArrowRight: '→', KeyD: '→',
    ArrowUp: '↑', KeyW: '↑',
    ArrowDown: '↓', KeyS: '↓',
    KeyZ: '↖', KeyC: '↗',
    KeyJ: 'J', KeyK: 'K', KeyL: 'L',
    KeyI: 'I', KeyP: 'P', KeyO: 'O', KeyU: 'U', KeyQ: 'Q',
    KeyF: 'OD', KeyR: 'VD', KeyE: 'ULT', KeyX: 'ULT',
    KeyT: 'INT', KeyV: 'WIN', Space: 'KI'
  };

  const STANCE_OPTIONS = ['normal', 'stand', 'crouch', 'guard', 'aggressive'];

  let trainingEnabled = false;
  let showHitboxes = false;
  let infiniteKi = false;
  let autoHealPlayer = false;
  let autoHealEnemy = false;
  let cpuStance = 'normal';

  let hudPanel = null;
  let boxCanvas = null;
  let boxCtx = null;
  let inputLog = [];
  let lastLayout = '';
  let matchStartAt = 0;
  let blockedSince = 0;
  let lowTimescaleSince = 0;
  let recoveryEvents = 0;
  let lastRecoveryReason = '';

  let session = createEmptySession();
  let savedMatchHistory = loadHistory();

  function now() { return Date.now(); }

  function createEmptySession() {
    return {
      modId: 'original',
      fighterName: 'Original',
      startedAt: 0,
      hits: 0,
      lastRawHits: 0,
      maxCombo: 0,
      comboStartAt: 0,
      lastHitAt: 0,
      comboDmgEst: 0,
      totalDmgEst: 0,
      ultimatesUsed: 0,
      overdrivesUsed: 0,
      vanishesUsed: 0,
      peakDps: 0
    };
  }

  function loadHistory() {
    try {
      const raw = window.localStorage?.getItem?.(HISTORY_KEY);
      if (!raw) return [];
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr.slice(0, MAX_HISTORY_ENTRIES) : [];
    } catch (_) {
      return [];
    }
  }

  function saveHistory() {
    try {
      window.localStorage?.setItem?.(HISTORY_KEY, JSON.stringify(savedMatchHistory.slice(0, MAX_HISTORY_ENTRIES)));
    } catch (_) {}
  }

  function getGlobalObj(runtime, name) {
    const vars = runtime?.all_global_vars;
    if (!Array.isArray(vars)) return null;
    return vars.find(v => v && v.name === name) || null;
  }

  function getFighters(runtime) {
    const player = runtime?.types_by_index?.find(t => t && t.name === 't403')?.instances?.[0] || null;
    const pHitbox = runtime?.types_by_index?.find(t => t && t.name === 't384')?.instances?.[0] || null;
    const enemy = runtime?.types_by_index?.find(t => t && t.name === 't404')?.instances?.[0] || null;
    return { player, pHitbox, enemy };
  }

  function activeSkin() {
    const st = window.ZLFanSkins?.status?.();
    if (!st || !st.selected || st.selected === 'original') return { id: 'original', name: 'Original Fighter' };
    return { id: st.selected, name: st.profile?.name || st.selected };
  }

  function recordInput(code) {
    const glyph = KEY_GLYPHS[code];
    if (!glyph) return;
    const t = now();
    const prev = inputLog[inputLog.length - 1];
    // Collapse immediate repeats within 140ms so held keys keep the input ribbon clean.
    if (prev && prev.glyph === glyph && t - prev.at < 140) {
      prev.count = (prev.count || 1) + 1;
      prev.at = t;
      return;
    }
    inputLog.push({ code, glyph, at: t, count: 1 });
    while (inputLog.length > MAX_INPUT_LOG) inputLog.shift();
    if (code === 'KeyE' || code === 'KeyX' || code === 'KeyO') session.ultimatesUsed++;
    if (code === 'KeyF') session.overdrivesUsed++;
    if (code === 'KeyR') session.vanishesUsed++;
  }

  function findInstVarIndex(inst, pattern) {
    const names = inst?.type?.instvar_names;
    if (!Array.isArray(names) || !Array.isArray(inst.instance_vars)) return -1;
    for (let i = 0; i < names.length; i++) {
      if (pattern.test(String(names[i] || '')) && typeof inst.instance_vars[i] === 'number') return i;
    }
    return -1;
  }

  function applyTrainingRules(runtime) {
    const { player, enemy } = getFighters(runtime);
    if (infiniteKi) {
      for (const name of ['KiDoJogador', 'EnergiaDoJogador', 'Ki_Jogador', 'BarraDeKi', 'UltimateDoJogador']) {
        const g = getGlobalObj(runtime, name);
        if (g && typeof g.data === 'number' && Number.isFinite(g.data)) {
          if (/Ultimate/i.test(name)) continue;
          if (g.data < 100) g.data = 100;
        }
      }
      if (player) {
        const kiIdx = findInstVarIndex(player, /(ki|energ|barra)/i);
        if (kiIdx >= 0 && player.instance_vars[kiIdx] < 100) player.instance_vars[kiIdx] = 100;
      }
    }
    if (autoHealPlayer && player) {
      const hpIdx = findInstVarIndex(player, /(vida|hp|life)/i);
      if (hpIdx >= 0 && player.instance_vars[hpIdx] < 1000) player.instance_vars[hpIdx] = 1000;
    }
    if (autoHealEnemy && enemy) {
      const hpIdx = findInstVarIndex(enemy, /(vida|hp|life)/i);
      if (hpIdx >= 0 && enemy.instance_vars[hpIdx] < 1000) enemy.instance_vars[hpIdx] = 1000;
    }
    // Control CPU stance deterministically via Construct 2's native BLOQUEAR_CONTROLES_INIMIGO flag.
    if (trainingEnabled && cpuStance !== 'normal') {
      const enemyLock = getGlobalObj(runtime, 'BLOQUEAR_CONTROLES_INIMIGO');
      if (cpuStance === 'stand' || cpuStance === 'crouch' || cpuStance === 'guard') {
        if (enemyLock) enemyLock.data = 1;
      } else if (cpuStance === 'aggressive') {
        if (enemyLock) enemyLock.data = 0;
      }
    }
  }

  // Anti-softlock watchdog: recovers stuck controls, frozen timescale, or invalid Jogador frame IDs.
  function runWatchdog(runtime) {
    if (!runtime) return;
    const t = now();
    const layout = runtime.running_layout?.name || '';
    const cineState = window.ZLModCinematics?.getState?.();

    // 1) Clamp illegal raw frame IDs (46..60) in Jogador so C2 always spawns a valid fighter.
    const jog = getGlobalObj(runtime, 'Jogador');
    if (jog && typeof jog.data === 'number' && jog.data >= 46 && jog.data <= 60) {
      const modOrder = window.ZLInGameSelect?.MOD_ORDER;
      const modId = Array.isArray(modOrder) ? modOrder[jog.data - 46] : '';
      const mapped = modId ? window.ZLFanSkins?.PRESETS?.[modId]?.fighterId : 2;
      jog.data = (typeof mapped === 'number' && mapped >= 1 && mapped <= 45) ? mapped : 2;
      recoveryEvents++;
      lastRecoveryReason = `clamped-jogador-${jog.data}`;
    }

    if (layout !== BATTLE_LAYOUT) {
      blockedSince = 0;
      lowTimescaleSince = 0;
      return;
    }

    // 2) Recover stuck timescale < 0.9 when no Ultimate cut-in is playing.
    if (typeof runtime.timescale === 'number' && runtime.timescale < 0.9 && (!cineState || cineState.kind !== 'ultimate')) {
      if (!lowTimescaleSince) lowTimescaleSince = t;
      else if (t - lowTimescaleSince > 900) {
        runtime.timescale = 1;
        lowTimescaleSince = 0;
        recoveryEvents++;
        lastRecoveryReason = 'restored-timescale';
      }
    } else {
      lowTimescaleSince = 0;
    }

    // 3) Recover BLOQUEAR_CONTROLES stuck at 1 well after intros/cinematics ended.
    const lock = getGlobalObj(runtime, 'BLOQUEAR_CONTROLES');
    const nativeIntro = Number(getGlobalObj(runtime, 'INTRO_DOS_PERSONAGENS')?.data || 0);
    const nativeWin = Number(getGlobalObj(runtime, 'INTRO_DE_VITORIA_DOS_PERSONAGENS')?.data || 0);
    const inCinematic = !!(cineState && cineState.kind) || nativeIntro === 1 || nativeWin === 1;
    if (lock && lock.data === 1 && !inCinematic && (t - matchStartAt) > LOCK_TIMEOUT_MS) {
      if (!blockedSince) blockedSince = t;
      else if (t - blockedSince > LOCK_TIMEOUT_MS) {
        lock.data = 0;
        blockedSince = 0;
        recoveryEvents++;
        lastRecoveryReason = 'unlocked-controls';
      }
    } else {
      blockedSince = 0;
    }
  }

  function updateTelemetry(runtime) {
    const hits = Math.max(0, Number(getGlobalObj(runtime, 'ContadorDeHits')?.data || 0));
    const t = now();
    if (hits > session.lastRawHits) {
      const delta = hits - session.lastRawHits;
      if (session.lastRawHits === 0) session.comboStartAt = t;
      session.hits += delta;
      session.lastHitAt = t;
      if (hits > session.maxCombo) session.maxCombo = hits;
      const dmgPerHit = hits >= 10 ? 28 : (hits >= 5 ? 34 : 42);
      session.comboDmgEst += delta * dmgPerHit;
      session.totalDmgEst += delta * dmgPerHit;
      const elapsedSec = Math.max(0.45, (t - (session.comboStartAt || t)) / 1000);
      const curDps = Math.round(session.comboDmgEst / elapsedSec);
      if (curDps > session.peakDps) session.peakDps = curDps;
    } else if (hits === 0 && session.lastRawHits > 0) {
      session.comboDmgEst = 0;
    }
    session.lastRawHits = hits;
  }

  function commitSession() {
    if (!session.startedAt) return null;
    if (session.hits <= 0 && session.ultimatesUsed <= 0 && session.overdrivesUsed <= 0) return null;
    const entry = {
      modId: session.modId,
      fighterName: session.fighterName,
      at: session.startedAt,
      durationSec: Math.max(1, Math.round((now() - session.startedAt) / 1000)),
      totalHits: session.hits,
      maxCombo: session.maxCombo,
      totalDmgEst: session.totalDmgEst,
      peakDps: session.peakDps,
      ultimates: session.ultimatesUsed,
      overdrives: session.overdrivesUsed,
      vanishes: session.vanishesUsed
    };
    savedMatchHistory.unshift(entry);
    if (savedMatchHistory.length > MAX_HISTORY_ENTRIES) savedMatchHistory.length = MAX_HISTORY_ENTRIES;
    saveHistory();
    return entry;
  }

  function ensureBoxCanvas() {
    if (typeof document === 'undefined' || !document.createElement) return null;
    if (!boxCanvas) {
      boxCanvas = document.createElement('canvas');
      boxCanvas.id = 'zl-hitbox-canvas';
      boxCanvas.width = FX_W;
      boxCanvas.height = FX_H;
      boxCanvas.setAttribute?.('aria-hidden', 'true');
      boxCanvas.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;pointer-events:none;z-index:4;image-rendering:pixelated';
      const parent = document.getElementById('c2canvasdiv') || document.body;
      parent?.appendChild?.(boxCanvas);
      boxCtx = boxCanvas.getContext('2d');
      if (boxCtx) boxCtx.imageSmoothingEnabled = false;
    }
    const c2 = document.getElementById('c2canvas');
    if (c2?.getBoundingClientRect) {
      const r = c2.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        boxCanvas.style.left = `${r.left}px`;
        boxCanvas.style.top = `${r.top}px`;
        boxCanvas.style.width = `${r.width}px`;
        boxCanvas.style.height = `${r.height}px`;
      }
    }
    return boxCtx;
  }

  function worldToFxBox(runtime, inst) {
    if (!inst || !inst.layer || typeof inst.layer.layerToCanvas !== 'function' || !runtime?.canvas?.getBoundingClientRect) return null;
    inst.update_bbox?.();
    const b = inst.bbox;
    if (!b || !Number.isFinite(b.left) || !Number.isFinite(b.right) || b.right <= b.left) return null;
    const rect = runtime.canvas.getBoundingClientRect();
    if (!(rect.width > 0 && rect.height > 0)) return null;
    const probe0 = inst.layer.layerToCanvas(0, 290, true);
    const probe1 = inst.layer.layerToCanvas(542, 290, true);
    const isBacking = Number.isFinite(probe1 - probe0) && Math.abs(probe1 - probe0) > rect.width * 0.6 && runtime.canvas.width > 0;
    const w = isBacking ? runtime.canvas.width : rect.width;
    const h = isBacking ? runtime.canvas.height : rect.height;
    const x0 = (inst.layer.layerToCanvas(b.left, b.top, true) / w) * FX_W;
    const y0 = (inst.layer.layerToCanvas(b.left, b.top, false) / h) * FX_H;
    const x1 = (inst.layer.layerToCanvas(b.right, b.bottom, true) / w) * FX_W;
    const y1 = (inst.layer.layerToCanvas(b.right, b.bottom, false) / h) * FX_H;
    if (![x0, y0, x1, y1].every(Number.isFinite)) return null;
    return { x: Math.round(x0), y: Math.round(y0), w: Math.max(2, Math.round(x1 - x0)), h: Math.max(2, Math.round(y1 - y0)) };
  }

  function drawHitboxes(runtime) {
    const cineKind = window.ZLModCinematics?.getState?.()?.kind || '';
    if (!showHitboxes || runtime.running_layout?.name !== BATTLE_LAYOUT || cineKind === 'intro') {
      if (boxCtx && boxCanvas) {
        boxCtx.clearRect(0, 0, FX_W, FX_H);
        boxCanvas.style.visibility = 'hidden';
      }
      return;
    }
    const ctx = ensureBoxCanvas();
    if (!ctx) return;
    boxCanvas.style.visibility = 'visible';
    ctx.clearRect(0, 0, FX_W, FX_H);
    const { player, pHitbox, enemy } = getFighters(runtime);
    const drawOne = (inst, stroke, fill, tag) => {
      const box = worldToFxBox(runtime, inst);
      if (!box) return;
      ctx.save();
      ctx.fillStyle = fill;
      ctx.fillRect(box.x, box.y, box.w, box.h);
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1;
      ctx.strokeRect(box.x + 0.5, box.y + 0.5, Math.max(1, box.w - 1), Math.max(1, box.h - 1));
      ctx.font = 'bold 8px monospace';
      ctx.fillStyle = stroke;
      ctx.fillText(`${tag} ${box.w}x${box.h}`, box.x + 2, Math.max(9, box.y - 2));
      ctx.restore();
    };
    drawOne(player, '#6ef2ff', 'rgba(110,242,255,0.10)', 'P1');
    drawOne(pHitbox, '#ffd24d', 'rgba(255,210,77,0.12)', 'HB');
    drawOne(enemy, '#ff5c84', 'rgba(255,92,132,0.12)', 'CPU');
  }

  function ensureHudPanel() {
    if (typeof document === 'undefined' || !document.createElement || !document.body) return null;
    if (!hudPanel) {
      hudPanel = document.createElement('div');
      hudPanel.id = 'zl-training-hud';
      hudPanel.style.cssText = 'position:fixed;left:10px;bottom:10px;z-index:5;pointer-events:none;background:rgba(9,14,26,0.88);border:1px solid rgba(110,242,255,0.48);border-radius:6px;padding:7px 10px;font:700 10px/1.45 monospace;color:#e6f1ff;min-width:225px;box-shadow:0 4px 16px rgba(0,0,0,0.45)';
      document.body.appendChild(hudPanel);
    }
    return hudPanel;
  }

  function updateHudPanel(runtime) {
    if (!trainingEnabled || runtime.running_layout?.name !== BATTLE_LAYOUT) {
      if (hudPanel) hudPanel.hidden = true;
      return;
    }
    const el = ensureHudPanel();
    if (!el) return;
    el.hidden = false;
    const ribbon = inputLog.slice(-10).map(it => it.count > 1 ? `${it.glyph}×${it.count}` : it.glyph).join(' ');
    const flags = [
      infiniteKi ? 'INF-KI' : '',
      autoHealPlayer ? 'P1-HEAL' : '',
      autoHealEnemy ? 'CPU-HEAL' : '',
      showHitboxes ? 'BOXES' : ''
    ].filter(Boolean).join(' · ') || 'STANDARD';
    el.textContent =
      `TRAINING [B] · CPU: ${cpuStance.toUpperCase()} · ${flags}\n` +
      `COMBO ${session.lastRawHits} (MAX ${session.maxCombo}) · HITS ${session.hits}\n` +
      `DMG ${session.comboDmgEst} · PEAK DPS ${session.peakDps} · ULT ${session.ultimatesUsed}\n` +
      `INPUT: ${ribbon || '-'}`;
    el.style.whiteSpace = 'pre';
  }

  function tick() {
    const runtime = window.cr_getC2Runtime?.();
    if (!runtime) return;
    const layout = runtime.running_layout?.name || '';
    if (layout !== lastLayout) {
      if (lastLayout === BATTLE_LAYOUT && layout !== BATTLE_LAYOUT) {
        commitSession();
      }
      lastLayout = layout;
      if (layout === BATTLE_LAYOUT) {
        matchStartAt = now();
        const sk = activeSkin();
        session = createEmptySession();
        session.modId = sk.id;
        session.fighterName = sk.name;
        session.startedAt = matchStartAt;
      }
    }
    runWatchdog(runtime);
    if (layout === BATTLE_LAYOUT) {
      updateTelemetry(runtime);
      applyTrainingRules(runtime);
    }
    drawHitboxes(runtime);
    updateHudPanel(runtime);
  }

  function toggleTraining(force) {
    trainingEnabled = typeof force === 'boolean' ? force : !trainingEnabled;
    tick();
    return trainingEnabled;
  }
  function toggleHitboxes(force) {
    showHitboxes = typeof force === 'boolean' ? force : !showHitboxes;
    tick();
    return showHitboxes;
  }
  function setInfiniteKi(val) { infiniteKi = !!val; return infiniteKi; }
  function setAutoHealPlayer(val) { autoHealPlayer = !!val; return autoHealPlayer; }
  function setAutoHealEnemy(val) { autoHealEnemy = !!val; return autoHealEnemy; }
  function setCpuStance(stance) {
    cpuStance = STANCE_OPTIONS.includes(stance) ? stance : 'normal';
    return cpuStance;
  }
  function resetSession() {
    const sk = activeSkin();
    session = createEmptySession();
    session.modId = sk.id;
    session.fighterName = sk.name;
    session.startedAt = now();
    inputLog = [];
    tick();
  }
  function clearHistory() {
    savedMatchHistory = [];
    saveHistory();
  }
  function forceUnlockControls() {
    const runtime = window.cr_getC2Runtime?.();
    if (!runtime) return false;
    const lock = getGlobalObj(runtime, 'BLOQUEAR_CONTROLES');
    if (lock) lock.data = 0;
    const elock = getGlobalObj(runtime, 'BLOQUEAR_CONTROLES_INIMIGO');
    if (elock) elock.data = 0;
    if (typeof runtime.timescale === 'number') runtime.timescale = 1;
    recoveryEvents++;
    lastRecoveryReason = 'manual-unlock';
    return true;
  }

  function handleKeyDown(code) {
    recordInput(code);
    if (code === 'KeyB') { toggleTraining(); return true; }
    if (code === 'KeyH') { toggleHitboxes(); return true; }
    return false;
  }

  function getMatchReport() {
    return {
      trainingEnabled,
      showHitboxes,
      infiniteKi,
      autoHealPlayer,
      autoHealEnemy,
      cpuStance,
      session: { ...session },
      inputLog: inputLog.slice(),
      recoveryEvents,
      lastRecoveryReason,
      historyCount: savedMatchHistory.length
    };
  }

  function editable(target) {
    return !!(target?.closest && target.closest('button,input,select,textarea,[contenteditable="true"]'));
  }
  if (typeof window.addEventListener === 'function') {
    window.addEventListener('keydown', e => {
      if (e.ctrlKey || e.altKey || e.metaKey || editable(e.target)) return;
      if (handleKeyDown(e.code)) e.preventDefault();
    }, true);
  }
  if (typeof setInterval === 'function') setInterval(tick, 120);

  function recordUltimate() {
    session.ultimatesUsed++;
    return session.ultimatesUsed;
  }

  window.ZLModAI = {
    STANCE_OPTIONS,
    tick,
    handleKeyDown,
    recordInput,
    recordUltimate,
    getInputHistory: () => inputLog.slice(),
    toggleTraining,
    toggleHitboxes,
    setInfiniteKi,
    setAutoHealPlayer,
    setAutoHealEnemy,
    setCpuStance,
    resetSession,
    clearHistory,
    commitSession,
    forceUnlockControls,
    getHistory: () => savedMatchHistory.slice(),
    getMatchReport
  };
})();

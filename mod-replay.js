/* Deterministic Input Recorder & Combo Playback Tape for Training Mode.
   [G] Start/Stop recording timed key events (max 600 events); [Y] Play/Stop tape cleanly through ZLControls.
   Supports JSON export/import validation and localStorage persistence (ZLegendsComboReplays). */
(() => {
  'use strict';
  const STORAGE_KEY = 'ZLegendsComboReplays';
  const MAX_EVENTS = 600;
  const ALLOWED_CODES = new Set([
    'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown',
    'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyZ', 'KeyC',
    'KeyJ', 'KeyK', 'KeyL', 'KeyI', 'KeyP', 'KeyO',
    'KeyU', 'KeyQ', 'KeyF', 'KeyR', 'KeyE', 'Space'
  ]);

  let mode = 'idle'; // 'idle' | 'recording' | 'playing'
  let recordStartAt = 0;
  let tape = [];
  let savedSlots = loadSlots();
  let timers = [];
  let loopEnabled = false;
  let pill = null;

  function loadSlots() {
    try {
      const raw = window.localStorage?.getItem?.(STORAGE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (_) {
      return {};
    }
  }

  function saveSlots() {
    try { window.localStorage?.setItem?.(STORAGE_KEY, JSON.stringify(savedSlots)); } catch (_) {}
  }

  function clearTimers() {
    while (timers.length) {
      const id = timers.pop();
      try { clearTimeout(id); } catch (_) {}
    }
  }

  function updatePill() {
    if (typeof document === 'undefined' || !document.createElement || !document.body) return;
    if (mode === 'idle') {
      if (pill) pill.hidden = true;
      return;
    }
    if (!pill) {
      pill = document.createElement('div');
      pill.id = 'zl-replay-pill';
      pill.style.cssText = 'position:fixed;top:10px;right:10px;z-index:8;pointer-events:none;background:rgba(12,18,32,0.92);border:2px solid #ff5c77;border-radius:999px;padding:4px 12px;font:800 11px monospace;color:#fff;box-shadow:0 4px 14px rgba(0,0,0,0.55)';
      document.body.appendChild(pill);
    }
    pill.hidden = false;
    if (mode === 'recording') {
      pill.style.borderColor = '#ff5c77';
      pill.textContent = `● REC (${tape.length}/${MAX_EVENTS}) [G] Stop`;
    } else {
      pill.style.borderColor = '#65f2a2';
      pill.textContent = `▶ PLAY${loopEnabled ? ' ∞' : ''} (${tape.length}) [Y] Stop`;
    }
  }

  function startRecording() {
    stopAll();
    tape = [];
    recordStartAt = Date.now();
    mode = 'recording';
    updatePill();
    return true;
  }

  function stopRecording() {
    if (mode !== 'recording') return false;
    mode = 'idle';
    updatePill();
    return tape.length > 0;
  }

  function captureEvent(type, code) {
    if (mode !== 'recording' || !ALLOWED_CODES.has(code)) return false;
    if (type !== 'down' && type !== 'up') return false;
    if (tape.length >= MAX_EVENTS) {
      stopRecording();
      return false;
    }
    tape.push({ t: Math.max(0, Date.now() - recordStartAt), type, code });
    updatePill();
    return true;
  }

  function dispatchEvent(ev) {
    if (ev.type === 'down') {
      if (ev.code === 'KeyF') return !!window.ZLModMovesets?.triggerOverdrive?.();
      if (ev.code === 'KeyR') return !!window.ZLModMovesets?.triggerDash?.();
      if (ev.code === 'KeyE') return !!window.ZLModCinematics?.handleKeyDown?.(ev.code);
      return !!window.ZLControls?.keyDown?.(ev.code);
    }
    return !!window.ZLControls?.keyUp?.(ev.code);
  }

  function playTape(customTape) {
    const src = Array.isArray(customTape) ? sanitizeTape(customTape) : tape;
    if (!src.length) return false;
    stopAll();
    tape = src.slice();
    mode = 'playing';
    updatePill();
    const runOnce = () => {
      if (mode !== 'playing') return;
      let maxT = 0;
      for (const ev of tape) {
        if (ev.t > maxT) maxT = ev.t;
        const id = setTimeout(() => {
          if (mode === 'playing') dispatchEvent(ev);
        }, ev.t);
        timers.push(id);
      }
      const endId = setTimeout(() => {
        if (mode !== 'playing') return;
        if (loopEnabled) {
          runOnce();
        } else {
          stopAll();
        }
      }, maxT + 80);
      timers.push(endId);
    };
    runOnce();
    return true;
  }

  function stopAll() {
    clearTimers();
    const wasPlaying = mode === 'playing';
    mode = 'idle';
    if (wasPlaying) {
      try { window.ZLControls?.releaseAll?.(); } catch (_) {}
    }
    updatePill();
  }

  function sanitizeTape(raw) {
    if (!Array.isArray(raw)) return [];
    const out = [];
    let lastT = 0;
    for (const item of raw.slice(0, MAX_EVENTS)) {
      if (!item || typeof item !== 'object') continue;
      if (!ALLOWED_CODES.has(item.code)) continue;
      if (item.type !== 'down' && item.type !== 'up') continue;
      const t = Math.max(lastT, Math.min(60000, Math.round(Number(item.t) || 0)));
      lastT = t;
      out.push({ t, type: item.type, code: item.code });
    }
    return out;
  }

  function saveSlot(name) {
    const key = String(name || '').trim().slice(0, 28);
    if (!key || !tape.length) return false;
    savedSlots[key] = tape.slice();
    saveSlots();
    return true;
  }

  function loadSlot(name) {
    const data = savedSlots[String(name || '')];
    if (!Array.isArray(data)) return false;
    tape = sanitizeTape(data);
    return tape.length > 0;
  }

  function deleteSlot(name) {
    const k = String(name || '');
    if (!Object.prototype.hasOwnProperty.call(savedSlots, k)) return false;
    delete savedSlots[k];
    saveSlots();
    return true;
  }

  function exportJson() {
    return JSON.stringify({ v: 1, events: tape });
  }

  function importJson(raw) {
    try {
      const parsed = JSON.parse(String(raw || ''));
      const clean = sanitizeTape(parsed?.events);
      if (!clean.length) return false;
      tape = clean;
      return true;
    } catch (_) {
      return false;
    }
  }

  function handleKeyDown(code) {
    if (code === 'KeyG') {
      if (mode === 'recording') stopRecording();
      else startRecording();
      return true;
    }
    if (code === 'KeyY') {
      if (mode === 'playing') stopAll();
      else playTape();
      return true;
    }
    if (mode === 'recording') captureEvent('down', code);
    return false;
  }

  function handleKeyUp(code) {
    if (mode === 'recording') captureEvent('up', code);
  }

  function editable(target) {
    return !!(target?.closest && target.closest('button,input,select,textarea,[contenteditable="true"]'));
  }

  if (typeof window.addEventListener === 'function') {
    window.addEventListener('keydown', e => {
      if (e.ctrlKey || e.altKey || e.metaKey || editable(e.target)) return;
      if (handleKeyDown(e.code)) e.preventDefault();
    }, true);
    window.addEventListener('keyup', e => handleKeyUp(e.code), true);
  }

  window.ZLModReplay = {
    ALLOWED_CODES,
    MAX_EVENTS,
    startRecording,
    stopRecording,
    captureEvent,
    playTape,
    stopAll,
    setLoop(val) { loopEnabled = !!val; updatePill(); return loopEnabled; },
    saveSlot,
    loadSlot,
    deleteSlot,
    listSlots: () => Object.keys(savedSlots),
    exportJson,
    importJson,
    handleKeyDown,
    handleKeyUp,
    getMode: () => mode,
    getTape: () => tape.slice()
  };
})();

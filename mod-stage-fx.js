/* Dynamic Pixel-Art Stage Atmosphere & Battle Weather Engine.
   Adds crisp low-cost ambient particles (Namek emerald wind, Tournament dust, Hyperbolic shimmer,
   cosmic starfield drift, volcanic embers, rain streaks) + subtle edge tint tailored to each preset.
   STRICTLY suppressed whenever ZLModCinematics.getState().kind === 'intro' so the Intro stays ONE still box. */
(() => {
  'use strict';
  const BATTLE_LAYOUT = 'Cena De Luta';
  const FX_W = 542;
  const FX_H = 290;
  const STORAGE_KEY = 'ZLegendsStageFX';
  const MAX_AMBIENT = 48;

  const PRESETS = {
    off: { label: 'Off (Pure Vanilla)', count: 0, color: '#ffffff', accent: '#ffffff', tint: '', vx: 0, vy: 0, shape: 'mote' },
    auto: { label: 'Auto (Match Fighter)', count: 28, color: '#6ef2ff', accent: '#ffd24d', tint: '', vx: 12, vy: -14, shape: 'mote' },
    namek: { label: 'Namek Emerald Wind', count: 32, color: '#62f5a6', accent: '#d8ff99', tint: 'rgba(20,120,70,0.08)', vx: 38, vy: -6, shape: 'leaf' },
    tournament: { label: 'Tournament Arena Dust', count: 26, color: '#ffe49e', accent: '#ffffff', tint: 'rgba(255,210,110,0.06)', vx: 16, vy: 8, shape: 'mote' },
    hyperbolic: { label: 'Time Chamber Shimmer', count: 24, color: '#d8eeff', accent: '#a8d4ff', tint: 'rgba(180,220,255,0.06)', vx: 4, vy: -18, shape: 'diamond' },
    wasteland: { label: 'Wasteland Ash & Wind', count: 34, color: '#ffbb80', accent: '#ff6e40', tint: 'rgba(160,70,20,0.08)', vx: -42, vy: 12, shape: 'ember' },
    space: { label: 'Deep Space Drift', count: 36, color: '#9ed8ff', accent: '#d48fff', tint: 'rgba(30,20,70,0.12)', vx: -18, vy: 2, shape: 'star' },
    storm: { label: 'Apex Storm Rain', count: 44, color: '#8ad4ff', accent: '#ffffff', tint: 'rgba(10,30,60,0.12)', vx: -52, vy: 180, shape: 'rain' }
  };

  let state = loadState();
  let canvas = null;
  let ctx = null;
  let drops = [];
  let rng = 0x9e3779b9;
  let lastTickAt = 0;
  let lastPresetKey = '';

  function rand() {
    rng = (rng * 1664525 + 1013904223) >>> 0;
    return rng / 0xffffffff;
  }

  function loadState() {
    try {
      const raw = window.localStorage?.getItem?.(STORAGE_KEY);
      if (!raw) return { preset: 'auto' };
      const parsed = JSON.parse(raw);
      return { preset: PRESETS[parsed?.preset] ? parsed.preset : 'auto' };
    } catch (_) {
      return { preset: 'auto' };
    }
  }

  function saveState() {
    try { window.localStorage?.setItem?.(STORAGE_KEY, JSON.stringify(state)); } catch (_) {}
  }

  function resolveEffectiveSpec() {
    const key = state.preset;
    const base = PRESETS[key] || PRESETS.auto;
    if (key !== 'auto') return { key, spec: base };
    const st = window.ZLFanSkins?.status?.();
    const modId = st?.selected;
    if (!modId || modId === 'original') return { key: 'tournament', spec: PRESETS.tournament };
    const fx = window.ZLModVFX?.FIGHTER_FX?.[modId];
    if (!fx) return { key: 'auto', spec: base };
    return {
      key: `auto:${modId}`,
      spec: {
        ...base,
        color: fx.primary || base.color,
        accent: fx.secondary || base.accent,
        vx: modId === 'black-frieza' || modId === 'void-jiren' ? -22 : 14,
        vy: modId === 'kaioken-100' || modId === 'broly-ssj4-berserk' ? -28 : -14,
        shape: modId === 'kaioken-100' || modId === 'broly-ssj4-berserk' ? 'ember' : (modId === 'shadow-trunks' ? 'diamond' : 'mote')
      }
    };
  }

  function seedDrops(spec) {
    drops = [];
    const n = Math.min(MAX_AMBIENT, Math.max(0, spec.count || 0));
    for (let i = 0; i < n; i++) {
      drops.push({
        x: rand() * FX_W,
        y: rand() * FX_H,
        vx: spec.vx * (0.65 + rand() * 0.7),
        vy: spec.vy * (0.65 + rand() * 0.7),
        size: i % 5 === 0 ? 2 : 1,
        alt: i % 3 === 0,
        alpha: 0.25 + rand() * 0.45
      });
    }
  }

  function ensureCanvas() {
    if (typeof document === 'undefined' || !document.createElement) return null;
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.id = 'zl-stage-fx-canvas';
      canvas.width = FX_W;
      canvas.height = FX_H;
      canvas.setAttribute?.('aria-hidden', 'true');
      canvas.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;pointer-events:none;z-index:1;image-rendering:-moz-crisp-edges;image-rendering:crisp-edges;image-rendering:pixelated';
      const parent = document.getElementById('c2canvasdiv') || document.body;
      parent?.appendChild?.(canvas);
      ctx = canvas.getContext('2d');
      if (ctx) ctx.imageSmoothingEnabled = false;
    }
    const c2 = document.getElementById('c2canvas');
    if (c2?.getBoundingClientRect) {
      const r = c2.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        canvas.style.left = `${r.left}px`;
        canvas.style.top = `${r.top}px`;
        canvas.style.width = `${r.width}px`;
        canvas.style.height = `${r.height}px`;
      }
    }
    return ctx;
  }

  function hideCanvas() {
    if (ctx && canvas) {
      ctx.clearRect(0, 0, FX_W, FX_H);
      canvas.style.visibility = 'hidden';
    }
  }

  function drawDrop(c, d, spec) {
    const x = Math.round(d.x);
    const y = Math.round(d.y);
    c.globalAlpha = d.alpha;
    c.fillStyle = d.alt ? spec.accent : spec.color;
    if (spec.shape === 'rain') {
      c.fillRect(x, y, 1, 7);
      c.fillRect(x + 1, y - 4, 1, 4);
    } else if (spec.shape === 'leaf') {
      c.fillRect(x, y, 3, 1);
      c.fillRect(x + 1, y + 1, 2, 1);
    } else if (spec.shape === 'diamond') {
      c.fillRect(x, y - 1, 1, 3);
      c.fillRect(x - 1, y, 3, 1);
    } else if (spec.shape === 'ember') {
      c.fillRect(x, y, 2, 2);
      c.fillStyle = '#ffffff';
      c.fillRect(x, y, 1, 1);
    } else if (spec.shape === 'star') {
      c.fillRect(x, y, d.size, d.size);
    } else {
      c.fillRect(x, y, d.size, d.size);
    }
  }

  function tick() {
    const t = Date.now();
    const dt = lastTickAt ? Math.min(0.08, Math.max(0.01, (t - lastTickAt) / 1000)) : 0.032;
    lastTickAt = t;

    const runtime = window.cr_getC2Runtime?.();
    const layout = runtime?.running_layout?.name || '';
    const cineState = window.ZLModCinematics?.getState?.();

    // Never draw anything when off, outside battle, or while the still Intro box is up.
    if (state.preset === 'off' || layout !== BATTLE_LAYOUT || cineState?.kind === 'intro') {
      hideCanvas();
      return;
    }

    const { key, spec } = resolveEffectiveSpec();
    if (key !== lastPresetKey || drops.length !== Math.min(MAX_AMBIENT, spec.count)) {
      lastPresetKey = key;
      seedDrops(spec);
    }

    const c = ensureCanvas();
    if (!c) return;
    canvas.style.visibility = 'visible';
    c.clearRect(0, 0, FX_W, FX_H);

    if (spec.tint) {
      c.fillStyle = spec.tint;
      c.fillRect(0, 0, FX_W, FX_H);
    }

    for (const d of drops) {
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (d.x < -6) d.x += FX_W + 12;
      if (d.x > FX_W + 6) d.x -= FX_W + 12;
      if (d.y < -6) d.y += FX_H + 12;
      if (d.y > FX_H + 6) d.y -= FX_H + 12;
      drawDrop(c, d, spec);
    }
    c.globalAlpha = 1;
  }

  function setPreset(name) {
    if (!PRESETS[name]) return false;
    state.preset = name;
    lastPresetKey = '';
    saveState();
    tick();
    return true;
  }

  function cyclePreset() {
    const keys = Object.keys(PRESETS);
    const next = keys[(keys.indexOf(state.preset) + 1) % keys.length];
    setPreset(next);
    return next;
  }

  if (typeof setInterval === 'function') setInterval(tick, 50);

  window.ZLModStages = {
    PRESETS,
    tick,
    setPreset,
    cyclePreset,
    getPreset: () => state.preset,
    getParticleCount: () => drops.length,
    getEffectiveKey: () => resolveEffectiveSpec().key
  };
})();

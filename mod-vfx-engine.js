/* Dedicated 542x290 crisp pixel-art VFX engine for all 15 modded fighters.
   Drives pre-allocated particle pools, 4-frame animated mod-fx/<id>.png aura strips, directional hit sparks,
   floating arcade combo/damage popups, vanish smear arcs, beam-struggle clash bursts, danger vignette, KO stamps,
   and bespoke per-fighter overdrive/ultimate bursts.
   Strictly suppressed while the fighter's Intro box is showing so the Intro stays ONE rock-still box, nothing else. */
(() => {
  'use strict';
  const BATTLE_LAYOUT = 'Cena De Luta';
  const FX_W = 542;
  const FX_H = 290;
  const MAX_PARTICLES = 180;
  const MAX_RINGS = 16;
  const MAX_POPUPS = 18;
  const MAX_SLASHES = 20;
  const MAX_SMEARS = 12;

  // Complete bespoke VFX configuration for all 15 modded fighters.
  const FIGHTER_FX = {
    gogito: {
      primary: '#6ef2ff', secondary: '#ffd24d', accent: '#9b6bff',
      particleShape: 'diamond', sparkShape: 'cross', auraFrames: 4,
      gravity: -26, speedMul: 1.35, burstCount: 28, lightning: true,
      comboTag: 'FUSION', ultTag: 'STARDUST FINAL', ringAspect: 0.34,
      vignette: 'rgba(110,242,255,0.22)'
    },
    lol: {
      primary: '#c06bff', secondary: '#8f5cff', accent: '#e7c6ff',
      particleShape: 'square', sparkShape: 'star', auraFrames: 4,
      gravity: -18, speedMul: 1.12, burstCount: 20, lightning: true,
      comboTag: 'POTARA', ultTag: 'VIOLET FLASH', ringAspect: 0.32,
      vignette: 'rgba(192,107,255,0.20)'
    },
    ndx: {
      primary: '#b474ff', secondary: '#754aff', accent: '#e0c6ff',
      particleShape: 'diamond', sparkShape: 'star', auraFrames: 4,
      gravity: -20, speedMul: 1.14, burstCount: 20, lightning: true,
      comboTag: 'STARDUST', ultTag: 'VIOLET BREAKER', ringAspect: 0.30,
      vignette: 'rgba(180,116,255,0.20)'
    },
    'ue-vegito': {
      primary: '#d05cff', secondary: '#ffe169', accent: '#7c12a8',
      particleShape: 'shard', sparkShape: 'cross', auraFrames: 4,
      gravity: -30, speedMul: 1.28, burstCount: 26, lightning: true,
      comboTag: 'HAKAI', ultTag: 'EGO SOVEREIGN', ringAspect: 0.36,
      vignette: 'rgba(208,92,255,0.24)'
    },
    'ue-gogeta': {
      primary: '#e256ff', secondary: '#ffbc54', accent: '#9812bd',
      particleShape: 'shard', sparkShape: 'cross', auraFrames: 4,
      gravity: -32, speedMul: 1.32, burstCount: 28, lightning: true,
      comboTag: 'DESTROY', ultTag: 'HAKAI PUNISHER', ringAspect: 0.35,
      vignette: 'rgba(226,86,255,0.25)'
    },
    'black-frieza': {
      primary: '#aa8cff', secondary: '#5e508a', accent: '#ffffff',
      particleShape: 'needle', sparkShape: 'slash', auraFrames: 4,
      gravity: -10, speedMul: 1.48, burstCount: 24, lightning: false,
      comboTag: 'IMPERIAL', ultTag: 'DEATH BLITZ', ringAspect: 0.24,
      vignette: 'rgba(94,80,138,0.28)'
    },
    'golden-cooler': {
      primary: '#ffd24d', secondary: '#ff9d26', accent: '#fff4c2',
      particleShape: 'ember', sparkShape: 'star', auraFrames: 4,
      gravity: -28, speedMul: 1.20, burstCount: 26, lightning: false,
      comboTag: 'TYRANT', ultTag: 'SUPERNOVA', ringAspect: 0.38,
      vignette: 'rgba(255,210,77,0.22)'
    },
    'shadow-ui-goku': {
      primary: '#94daff', secondary: '#5c84ff', accent: '#e8f7ff',
      particleShape: 'mote', sparkShape: 'cross', auraFrames: 4,
      gravity: -14, speedMul: 1.36, burstCount: 22, lightning: false,
      comboTag: 'AUTONOMOUS', ultTag: 'VOID INSTINCT', ringAspect: 0.26,
      vignette: 'rgba(148,218,255,0.20)'
    },
    'ssj5-goku': {
      primary: '#f2f6ff', secondary: '#a8bddb', accent: '#6ec4ff',
      particleShape: 'diamond', sparkShape: 'star', auraFrames: 4,
      gravity: -24, speedMul: 1.25, burstCount: 24, lightning: true,
      comboTag: 'PRIMAL', ultTag: 'SILVER DRAGON', ringAspect: 0.33,
      vignette: 'rgba(242,246,255,0.20)'
    },
    'broly-ssj4-berserk': {
      primary: '#ff4c4c', secondary: '#ff983e', accent: '#ffe194',
      particleShape: 'ember', sparkShape: 'burst', auraFrames: 4,
      gravity: -38, speedMul: 1.42, burstCount: 32, lightning: true,
      comboTag: 'BERSERK', ultTag: 'OMEGA ROAR', ringAspect: 0.42,
      vignette: 'rgba(255,76,76,0.28)'
    },
    'xeno-goku-black': {
      primary: '#ff52b2', secondary: '#ff2a5c', accent: '#ffd6ec',
      particleShape: 'needle', sparkShape: 'slash', auraFrames: 4,
      gravity: -22, speedMul: 1.34, burstCount: 26, lightning: true,
      comboTag: 'DIVINE', ultTag: 'SCYTHE RIFT', ringAspect: 0.30,
      vignette: 'rgba(255,42,92,0.24)'
    },
    'gohan-beast-max': {
      primary: '#ff6c80', secondary: '#f2f0ff', accent: '#ff2442',
      particleShape: 'shard', sparkShape: 'cross', auraFrames: 4,
      gravity: -28, speedMul: 1.30, burstCount: 26, lightning: true,
      comboTag: 'BEAST', ultTag: 'HYPER CANNON', ringAspect: 0.34,
      vignette: 'rgba(255,108,128,0.24)'
    },
    'kaioken-100': {
      primary: '#ff3a3a', secondary: '#ffb840', accent: '#fff0d4',
      particleShape: 'ember', sparkShape: 'burst', auraFrames: 4,
      gravity: -44, speedMul: 1.50, burstCount: 34, lightning: true,
      comboTag: '×100', ultTag: 'LIMIT BREAKER', ringAspect: 0.38,
      vignette: 'rgba(255,58,58,0.30)'
    },
    'void-jiren': {
      primary: '#ff5c84', secondary: '#9066ff', accent: '#ffd1dc',
      particleShape: 'shard', sparkShape: 'burst', auraFrames: 4,
      gravity: -16, speedMul: 1.24, burstCount: 28, lightning: false,
      comboTag: 'VOID', ultTag: 'SINGULARITY', ringAspect: 0.40,
      vignette: 'rgba(144,102,255,0.26)'
    },
    'shadow-trunks': {
      primary: '#54e6ff', secondary: '#a8f8ff', accent: '#ffffff',
      particleShape: 'diamond', sparkShape: 'slash', auraFrames: 4,
      gravity: -22, speedMul: 1.32, burstCount: 24, lightning: true,
      comboTag: 'ECLIPSE', ultTag: 'SPIRIT BLADE', ringAspect: 0.28,
      vignette: 'rgba(84,230,255,0.22)'
    }
  };

  let vfxCanvas = null;
  let vfxCtx = null;
  let fxStripCache = new Map();
  let particles = [];
  let rings = [];
  let popups = [];
  let slashes = [];
  let smears = [];
  let lastHits = 0;
  let lastLayout = '';
  let lastTickAt = 0;
  let koStampUntil = 0;
  let koStampText = '';
  let vignetteAlpha = 0;
  let vignetteColor = '';
  let rngState = 0x13572468;
  let rafId = 0;
  let enabled = true;
  let totalParticlesSpawned = 0;
  let totalSparksSpawned = 0;
  let totalPopupsSpawned = 0;

  function now() { return Date.now(); }

  // Deterministic PRNG for silky, reproducible arcade bursts & unit tests.
  function rand() {
    rngState = (rngState * 1664525 + 1013904223) >>> 0;
    return rngState / 0xffffffff;
  }

  function activeInfo() {
    const st = window.ZLFanSkins?.status?.();
    if (!st || !st.selected || st.selected === 'original' || !st.profile) return null;
    const fx = FIGHTER_FX[st.selected] || {
      primary: st.profile.badge || '#6ef2ff',
      secondary: '#ffffff',
      accent: '#283b53',
      particleShape: 'diamond',
      sparkShape: 'star',
      auraFrames: 4,
      gravity: -22,
      speedMul: 1.15,
      burstCount: 20,
      lightning: false,
      comboTag: 'CUSTOM',
      ultTag: 'NOVA',
      ringAspect: 0.34,
      vignette: 'rgba(110,242,255,0.18)'
    };
    return { id: st.selected, profile: st.profile, fx };
  }

  function getGlobalObj(runtime, name) {
    const vars = runtime?.all_global_vars;
    if (!Array.isArray(vars)) return null;
    return vars.find(v => v && v.name === name) || null;
  }

  function getFighters(runtime) {
    const player = runtime?.types_by_index?.find(t => t && t.name === 't403')?.instances?.[0] || null;
    const enemy = runtime?.types_by_index?.find(t => t && t.name === 't404')?.instances?.[0] || null;
    return { player, enemy };
  }

  function loadFxStrip(modId) {
    if (!modId || typeof Image !== 'function') return null;
    if (fxStripCache.has(modId)) return fxStripCache.get(modId);
    const entry = { img: new Image(), ready: false, failed: false };
    entry.img.onload = () => { entry.ready = true; };
    entry.img.onerror = () => { entry.failed = true; };
    entry.img.src = `mod-fx/${modId}.png`;
    fxStripCache.set(modId, entry);
    return entry;
  }

  function ensureCanvas() {
    if (typeof document === 'undefined' || !document.createElement) return null;
    if (!vfxCanvas) {
      vfxCanvas = document.createElement('canvas');
      vfxCanvas.id = 'zl-vfx-canvas';
      vfxCanvas.width = FX_W;
      vfxCanvas.height = FX_H;
      vfxCanvas.setAttribute?.('aria-hidden', 'true');
      vfxCanvas.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;pointer-events:none;z-index:3;image-rendering:-moz-crisp-edges;image-rendering:crisp-edges;image-rendering:pixelated';
      const parent = document.getElementById('c2canvasdiv') || document.body;
      parent?.appendChild?.(vfxCanvas);
      vfxCtx = vfxCanvas.getContext('2d');
      if (vfxCtx) vfxCtx.imageSmoothingEnabled = false;
    }
    const c2 = document.getElementById('c2canvas');
    if (c2?.getBoundingClientRect) {
      const r = c2.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        vfxCanvas.style.left = `${r.left}px`;
        vfxCanvas.style.top = `${r.top}px`;
        vfxCanvas.style.width = `${r.width}px`;
        vfxCanvas.style.height = `${r.height}px`;
      }
    }
    return vfxCtx;
  }

  function clearCanvas() {
    if (!vfxCtx || !vfxCanvas) return;
    vfxCtx.clearRect(0, 0, FX_W, FX_H);
    vfxCanvas.style.visibility = 'hidden';
  }

  function toFxPoint(runtime, inst, fallbackX, fallbackY) {
    if (inst && inst.layer && typeof inst.layer.layerToCanvas === 'function' && runtime?.canvas?.getBoundingClientRect) {
      const rect = runtime.canvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const cx = inst.layer.layerToCanvas(inst.x, inst.y, true);
        const cy = inst.layer.layerToCanvas(inst.x, inst.y, false);
        const probe0 = inst.layer.layerToCanvas(0, 290, true);
        const probe1 = inst.layer.layerToCanvas(542, 290, true);
        const isBacking = Number.isFinite(probe1 - probe0) && Math.abs(probe1 - probe0) > rect.width * 0.6 && runtime.canvas.width > 0;
        const w = isBacking ? runtime.canvas.width : rect.width;
        const h = isBacking ? runtime.canvas.height : rect.height;
        if (Number.isFinite(cx) && Number.isFinite(cy)) {
          return {
            x: Math.max(16, Math.min(FX_W - 16, Math.round((cx / w) * FX_W))),
            y: Math.max(20, Math.min(FX_H - 14, Math.round((cy / h) * FX_H)))
          };
        }
      }
    }
    return { x: fallbackX, y: fallbackY };
  }

  // ---- Ring-buffered Spawners ----
  function spawnParticle(p) {
    if (particles.length >= MAX_PARTICLES) particles.shift();
    particles.push({
      x: p.x, y: p.y, vx: p.vx, vy: p.vy,
      size: p.size || 3,
      life: p.life || 0.45,
      age: 0,
      color: p.color || '#ffffff',
      shape: p.shape || 'square',
      gravity: p.gravity ?? 0
    });
    totalParticlesSpawned++;
  }

  function spawnRing(x, y, rx0, rx1, aspect, color, life = 0.36, width = 2) {
    if (rings.length >= MAX_RINGS) rings.shift();
    rings.push({ x, y, rx0, rx1, aspect, color, age: 0, life, width });
  }

  function spawnPopup(x, y, text, color, subColor = '#ffffff', size = 11, life = 0.85) {
    if (popups.length >= MAX_POPUPS) popups.shift();
    popups.push({ x, y, vy: -24, text, color, subColor, size, age: 0, life });
    totalPopupsSpawned++;
  }

  function spawnSlash(x, y, angle, len, color, width = 3, life = 0.22) {
    if (slashes.length >= MAX_SLASHES) slashes.shift();
    slashes.push({ x, y, angle, len, color, width, age: 0, life });
  }

  function spawnSmear(x0, y0, x1, y1, color, life = 0.24) {
    if (smears.length >= MAX_SMEARS) smears.shift();
    smears.push({ x0, y0, x1, y1, color, age: 0, life });
  }

  function emitBurst(x, y, fx, countOverride) {
    const count = countOverride || fx.burstCount || 20;
    const sp = fx.speedMul || 1.2;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (rand() - 0.5) * 0.25;
      const spd = (55 + rand() * 145) * sp;
      const col = i % 3 === 0 ? fx.accent : (i % 2 === 0 ? fx.primary : fx.secondary);
      spawnParticle({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd * 0.82,
        size: i % 4 === 0 ? 4 : 2,
        life: 0.28 + rand() * 0.34,
        color: col,
        shape: fx.particleShape,
        gravity: fx.gravity * 0.35
      });
    }
    spawnRing(x, y, 8, 72, fx.ringAspect || 0.34, fx.primary, 0.38, 3);
    spawnRing(x, y, 4, 48, (fx.ringAspect || 0.34) * 1.15, fx.secondary, 0.28, 2);
    vignetteAlpha = 0.65;
    vignetteColor = fx.vignette;
    ensureLoop();
  }

  function emitHitSpark(x, y, hits, fx) {
    totalSparksSpawned++;
    const heavy = hits >= 5 || hits % 4 === 0;
    const n = heavy ? 12 : 6;
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2 + rand() * 0.4;
      const spd = (heavy ? 125 : 80) + rand() * 90;
      spawnParticle({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: heavy ? 3 : 2,
        life: 0.20 + rand() * 0.16,
        color: i % 2 === 0 ? fx.primary : (i % 3 === 0 ? '#ffffff' : fx.secondary),
        shape: fx.particleShape,
        gravity: 30
      });
    }
    if (fx.sparkShape === 'slash') {
      spawnSlash(x, y, -0.55 + rand() * 1.1, heavy ? 54 : 34, fx.primary, heavy ? 4 : 2, 0.16);
      spawnSlash(x, y, 0.55 + rand() * 0.8, heavy ? 44 : 26, '#ffffff', 2, 0.14);
    } else if (fx.sparkShape === 'cross') {
      spawnSlash(x, y, 0, heavy ? 42 : 26, fx.primary, 2, 0.16);
      spawnSlash(x, y, Math.PI * 0.5, heavy ? 42 : 26, fx.secondary, 2, 0.16);
    } else {
      spawnRing(x, y, 4, heavy ? 38 : 22, 0.85, heavy ? fx.secondary : fx.primary, 0.20, 2);
    }
    // Crisp combo milestone popups
    if (hits >= 20 && hits % 5 === 0) {
      spawnPopup(x - 18, y - 24, `${hits} HIT ${fx.comboTag}!`, fx.secondary, '#ffffff', 12, 0.95);
    } else if (hits === 10) {
      spawnPopup(x - 16, y - 22, '10 HIT SUPER!', fx.primary, '#ffffff', 11, 0.85);
    } else if (hits === 5) {
      spawnPopup(x - 12, y - 20, '5 HIT!', fx.secondary, '#ffffff', 10, 0.72);
    } else if (heavy) {
      spawnPopup(x + (rand() - 0.5) * 18, y - 16, 'CRIT!', fx.primary, '#ffffff', 9, 0.52);
    }
    window.ZLModAudio?.play?.(heavy ? 'hitHeavy' : 'hitLight');
    ensureLoop();
  }

  function emitVanish(x0, y0, x1, y1, fx) {
    spawnSmear(x0, y0 - 16, x1, y1 - 16, fx.primary, 0.24);
    spawnSmear(x0, y0 - 12, x1, y1 - 12, fx.secondary, 0.18);
    for (let i = 0; i < 10; i++) {
      const f = i / 9;
      spawnParticle({
        x: x0 + (x1 - x0) * f,
        y: y0 - 14 + (rand() - 0.5) * 18,
        vx: -(x1 - x0) * 0.25 + (rand() - 0.5) * 35,
        vy: (rand() - 0.5) * 28,
        size: 2,
        life: 0.24 + rand() * 0.14,
        color: i % 2 === 0 ? fx.primary : '#ffffff',
        shape: 'diamond',
        gravity: -15
      });
    }
    spawnPopup(x1 - 16, y1 - 44, 'VANISH!', fx.primary, '#ffffff', 9, 0.58);
    window.ZLModAudio?.play?.('vanish');
    ensureLoop();
  }

  function emitOverdrive(x, y, fx, swappedFusion = false) {
    emitBurst(x, y - 12, fx, fx.burstCount);
    spawnPopup(x - 28, y - 48, swappedFusion ? 'FUSION SWAP!' : 'OVERDRIVE!', fx.secondary, '#ffffff', 11, 0.95);
    window.ZLModAudio?.play?.(swappedFusion ? 'fusionSwap' : 'overdrive');
    ensureLoop();
  }

  function emitClash(x, y, fx) {
    spawnRing(x, y, 6, 48, 0.9, '#ffffff', 0.22, 3);
    spawnRing(x, y, 10, 62, 0.72, fx.primary, 0.28, 2);
    for (let i = 0; i < 8; i++) {
      const a = rand() * Math.PI * 2;
      spawnParticle({
        x, y,
        vx: Math.cos(a) * 160,
        vy: Math.sin(a) * 160,
        size: 2, life: 0.22,
        color: i % 2 === 0 ? fx.primary : fx.secondary,
        shape: 'diamond'
      });
    }
    ensureLoop();
  }

  function triggerKoStamp(text = 'K.O.!') {
    koStampText = text;
    koStampUntil = now() + 1800;
    window.ZLModAudio?.play?.('koStamp');
    ensureLoop();
  }

  function clearAll() {
    particles = [];
    rings = [];
    popups = [];
    slashes = [];
    smears = [];
    vignetteAlpha = 0;
    koStampUntil = 0;
    clearCanvas();
  }

  // ---- Crisp Pixel-Art Drawing Primitives ----
  function drawParticle(ctx, pt) {
    const t = pt.age / pt.life;
    const alpha = Math.max(0, 1 - t);
    const s = Math.max(1, Math.round(pt.size * (1 - t * 0.35)));
    const x = Math.round(pt.x);
    const y = Math.round(pt.y);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = pt.color;
    if (pt.shape === 'diamond') {
      ctx.fillRect(x, y - s, 1, s * 2 + 1);
      ctx.fillRect(x - s, y, s * 2 + 1, 1);
      ctx.fillRect(x - Math.max(1, s - 1), y - Math.max(1, s - 1), s * 2 - 1, s * 2 - 1);
    } else if (pt.shape === 'needle') {
      ctx.fillRect(x - s * 2, y, s * 4, 1);
      ctx.fillRect(x, y - 1, 1, 3);
    } else if (pt.shape === 'shard') {
      ctx.fillRect(x - s, y - s, s, s * 2);
      ctx.fillRect(x, y - 1, s, 2);
    } else if (pt.shape === 'ember') {
      ctx.fillRect(x - 1, y - s, 2, s * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x, y, 1, 1);
    } else if (pt.shape === 'mote') {
      ctx.fillRect(x - 1, y - 1, 2, 2);
    } else {
      ctx.fillRect(x - Math.floor(s / 2), y - Math.floor(s / 2), s, s);
    }
  }

  function drawAuraStrip(ctx, modId, pos, scale = 2.15, alpha = 0.85) {
    const strip = loadFxStrip(modId);
    if (!strip?.ready || !strip.img) return false;
    const frame = Math.floor(now() / 85) % 4;
    const dw = Math.round(32 * scale);
    const dh = Math.round(32 * scale);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.drawImage(strip.img, frame * 32, 0, 32, 32, Math.round(pos.x - dw / 2), Math.round(pos.y - dh + 6), dw, dh);
    ctx.restore();
    return true;
  }

  function drawVignette(ctx, alpha, color) {
    if (alpha <= 0.01 || !color) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, FX_W, 5);
    ctx.fillRect(0, FX_H - 5, FX_W, 5);
    ctx.fillRect(0, 0, 5, FX_H);
    ctx.fillRect(FX_W - 5, 0, 5, FX_H);
    ctx.restore();
  }

  function drawKoStamp(ctx, fx) {
    ctx.save();
    const w = 152, h = 44;
    const x = Math.round((FX_W - w) / 2);
    const y = Math.round((FX_H - h) / 2 - 20);
    ctx.fillStyle = '#070b14';
    ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = fx.primary;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#0d1424';
    ctx.fillRect(x + 3, y + 3, w - 6, h - 6);
    ctx.font = 'bold 26px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = fx.secondary;
    ctx.fillText(koStampText, Math.round(FX_W / 2) + 2, y + 31);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(koStampText, Math.round(FX_W / 2), y + 29);
    ctx.restore();
  }

  function ensureLoop() {
    if (!rafId && typeof requestAnimationFrame === 'function') {
      rafId = requestAnimationFrame(loop);
    }
  }

  function stepSimulation(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.age += dt;
      if (p.age >= p.life) { particles.splice(i, 1); continue; }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    for (let i = rings.length - 1; i >= 0; i--) {
      rings[i].age += dt;
      if (rings[i].age >= rings[i].life) rings.splice(i, 1);
    }
    for (let i = popups.length - 1; i >= 0; i--) {
      popups[i].age += dt;
      if (popups[i].age >= popups[i].life) { popups.splice(i, 1); continue; }
      popups[i].y += popups[i].vy * dt;
    }
    for (let i = slashes.length - 1; i >= 0; i--) {
      slashes[i].age += dt;
      if (slashes[i].age >= slashes[i].life) slashes.splice(i, 1);
    }
    for (let i = smears.length - 1; i >= 0; i--) {
      smears[i].age += dt;
      if (smears[i].age >= smears[i].life) smears.splice(i, 1);
    }
    if (vignetteAlpha > 0) vignetteAlpha = Math.max(0, vignetteAlpha - dt * 1.4);
  }

  function tick() {
    const t = now();
    const dt = lastTickAt ? Math.min(0.06, Math.max(0.008, (t - lastTickAt) / 1000)) : 0.016;
    lastTickAt = t;

    const runtime = window.cr_getC2Runtime?.();
    const layout = runtime?.running_layout?.name || '';
    const info = activeInfo();
    const cineState = window.ZLModCinematics?.getState?.();

    if (!enabled || !info || layout !== BATTLE_LAYOUT) {
      if (lastLayout === BATTLE_LAYOUT) clearAll();
      lastLayout = layout;
      lastHits = 0;
      return;
    }
    lastLayout = layout;

    // HARD RULE: While the Intro box is active, render NOTHING from VFX engine (keep Intro box still, nothing else!).
    if (cineState?.kind === 'intro') {
      clearCanvas();
      return;
    }

    // Track real hit increments -> emit directional sparks & milestone popups on enemy.
    const { player, enemy } = getFighters(runtime);
    const hits = Math.max(0, Number(getGlobalObj(runtime, 'ContadorDeHits')?.data || 0));
    if (hits > lastHits && enemy) {
      const ep = toFxPoint(runtime, enemy, 410, 195);
      emitHitSpark(ep.x, ep.y - 18, hits, info.fx);
    }
    lastHits = hits;

    // Beam/punch struggle clash sparks when Construct 2 enters DISPUTA_DE_SOCOS.
    if (Number(getGlobalObj(runtime, 'DISPUTA_DE_SOCOS')?.data || 0) === 1 && player && enemy) {
      const p1 = toFxPoint(runtime, player, 180, 195);
      const p2 = toFxPoint(runtime, enemy, 360, 195);
      if (rand() < 0.45) emitClash((p1.x + p2.x) * 0.5, (p1.y + p2.y) * 0.5 - 16, info.fx);
    }

    // Gentle ambient aura particles when charging Ki or during Ultimate.
    const animName = String(player?.cur_animation?.name || '');
    const isCharging = /CarregamentoDeKi|CarregandoKi/i.test(animName);
    const showAuraStrip = (isCharging || cineState?.kind === 'ultimate' || cineState?.kind === 'burst') && !!player;
    if (showAuraStrip && player && rand() < 0.42) {
      const pp = toFxPoint(runtime, player, 150, 210);
      spawnParticle({
        x: pp.x + (rand() - 0.5) * 34,
        y: pp.y - rand() * 8,
        vx: (rand() - 0.5) * 18,
        vy: -55 - rand() * 65,
        size: 2, life: 0.35 + rand() * 0.25,
        color: rand() < 0.5 ? info.fx.primary : info.fx.secondary,
        shape: info.fx.particleShape,
        gravity: -20
      });
    }

    // Low-HP edge warning vignette pulse.
    if (player && Array.isArray(player.instance_vars) && Array.isArray(player.type?.instvar_names)) {
      const hpIdx = player.type.instvar_names.findIndex(n => /(vida|hp|life)/i.test(String(n || '')));
      if (hpIdx >= 0 && typeof player.instance_vars[hpIdx] === 'number' && player.instance_vars[hpIdx] > 0 && player.instance_vars[hpIdx] < 240) {
        vignetteAlpha = Math.max(vignetteAlpha, 0.20 + Math.abs(Math.sin(t * 0.008)) * 0.20);
        vignetteColor = 'rgba(255,56,76,0.55)';
      }
    }

    stepSimulation(dt);

    const hasVisuals = showAuraStrip || particles.length || rings.length || popups.length || slashes.length || smears.length || vignetteAlpha > 0.01 || t < koStampUntil;
    if (!hasVisuals) {
      clearCanvas();
      return;
    }

    const ctx = ensureCanvas();
    if (!ctx) return;
    vfxCanvas.style.visibility = 'visible';
    ctx.clearRect(0, 0, FX_W, FX_H);

    // 1) Animated 4-frame pixel-art aura sprite strip anchored beneath fighter.
    if (showAuraStrip && player) {
      const pp = toFxPoint(runtime, player, 150, 210);
      drawAuraStrip(ctx, info.id, pp, cineState?.kind === 'ultimate' ? 2.55 : 2.15, 0.86);
    }

    // 2) Vanish smear arcs.
    for (const sm of smears) {
      const a = Math.max(0, 1 - sm.age / sm.life);
      ctx.save();
      ctx.globalAlpha = a * 0.72;
      ctx.strokeStyle = sm.color;
      ctx.lineWidth = Math.max(1, Math.round(6 * a));
      ctx.beginPath();
      ctx.moveTo(Math.round(sm.x0), Math.round(sm.y0));
      ctx.lineTo(Math.round(sm.x1), Math.round(sm.y1));
      ctx.stroke();
      ctx.restore();
    }

    // 3) Expanding shockwave rings.
    for (const rg of rings) {
      const p = rg.age / rg.life;
      const rx = rg.rx0 + (rg.rx1 - rg.rx0) * p;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - p);
      ctx.strokeStyle = rg.color;
      ctx.lineWidth = Math.max(1, Math.round(rg.width * (1 - p * 0.5)));
      ctx.beginPath();
      ctx.ellipse(Math.round(rg.x), Math.round(rg.y), Math.max(2, Math.round(rx)), Math.max(1, Math.round(rx * rg.aspect)), 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 4) Slash/cross arcs.
    for (const sl of slashes) {
      const a = Math.max(0, 1 - sl.age / sl.life);
      const dx = Math.cos(sl.angle) * sl.len * 0.5;
      const dy = Math.sin(sl.angle) * sl.len * 0.5;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.strokeStyle = sl.color;
      ctx.lineWidth = Math.max(1, Math.round(sl.width * a));
      ctx.beginPath();
      ctx.moveTo(Math.round(sl.x - dx), Math.round(sl.y - dy));
      ctx.lineTo(Math.round(sl.x + dx), Math.round(sl.y + dy));
      ctx.stroke();
      ctx.restore();
    }

    // 5) Particle pool.
    ctx.save();
    for (const pt of particles) drawParticle(ctx, pt);
    ctx.restore();

    // 6) Floating crisp arcade combo/action popups.
    for (const pp of popups) {
      const a = Math.max(0, 1 - pp.age / pp.life);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = `bold ${pp.size}px monospace`;
      ctx.fillStyle = '#070b14';
      ctx.fillText(pp.text, Math.round(pp.x) + 1, Math.round(pp.y) + 1);
      ctx.fillStyle = pp.color;
      ctx.fillText(pp.text, Math.round(pp.x), Math.round(pp.y));
      ctx.restore();
    }

    // 7) Screen-edge vignette & KO stamp.
    drawVignette(ctx, vignetteAlpha, vignetteColor);
    if (t < koStampUntil) drawKoStamp(ctx, info.fx);
  }

  function loop() {
    rafId = 0;
    tick();
    const keepRunning = particles.length || rings.length || popups.length || slashes.length || smears.length || vignetteAlpha > 0.01 || now() < koStampUntil;
    if (enabled && keepRunning) {
      rafId = requestAnimationFrame(loop);
    }
  }

  if (typeof setInterval === 'function') setInterval(tick, 90);

  window.ZLModVFX = {
    FIGHTER_FX,
    tick,
    emitBurst,
    emitHitSpark,
    emitVanish,
    emitOverdrive,
    emitClash,
    triggerKoStamp,
    clearAll,
    setEnabled(val) { enabled = !!val; if (!enabled) clearAll(); return enabled; },
    getStats: () => ({
      enabled,
      fighterCount: Object.keys(FIGHTER_FX).length,
      particles: particles.length,
      rings: rings.length,
      popups: popups.length,
      slashes: slashes.length,
      smears: smears.length,
      totalParticlesSpawned,
      totalSparksSpawned,
      totalPopupsSpawned
    })
  };
})();

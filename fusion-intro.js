/* Zero-overlay native Construct 2 Fusion Intro Engine for GOGITO Fusion (f2-m1 on Gogeta Blue t56).
   ZERO HTML/CSS/DOM overlays! ZERO extra t403 fighter instances (no AI/hitbox/event conflicts)!
   Plays right at the start of every battle (Cena De Luta) when GOGITO Fusion is equipped:
     Phase 1 (0.00-1.05s): Real Gogeta Blue (cyan aura) & real Vegito Blue (golden aura) face off
                           with crackling Potara/fusion lightning & pixel-art "FUSION!" crest.
     Phase 2 (1.05-1.90s): Both dash together leaving cyan/gold afterimages into a swirling fusion orb.
     Phase 3 (1.90-2.42s): Massive cyan-gold-white flash burst, shockwave rings, shattering ki shards,
                           real C2 explosion FX, Vegito vanishes & real split-hair GOGITO bursts in!
     Phase 4 (2.42-2.75s): Flash & "GOGITO!" banner fade cleanly into live combat control.
   Press Attack / Space / Enter / Escape after 0.25s to skip directly into GOGITO. */
(() => {
  'use strict';

  const BATTLE_LAYOUT = 'Cena De Luta';
  const SKIP_KEYS = new Set(['Space', 'Enter', 'Escape', 'KeyJ', 'KeyK', 'KeyL', 'KeyP', 'KeyO', 'KeyE', 'KeyR', 'KeyT']);
  const DEFAULT_DURATION_MS = 2750;
  const PHASE_DASH_MS = 1050;
  const PHASE_FLASH_MS = 1900;
  const PHASE_REVEAL_MS = 2010;
  const PHASE_SETTLE_MS = 2420;
  const HARD_CAP_MS = 3200;

  let configMap = {};
  let active = null; // { id, cfg, startedAt, durationMs, done, lockedByUs, dancePlayed, boomPlayed, fxSpawned, fxInst, fxTimer, lastProfileId }
  let doneForBattle = false;
  let lastLayout = '';
  let lastProfileId = '';

  const imgCache = new Map();     // url -> { img, ready, failed }
  const cropCache = new Map();    // key -> { source, texture, failed, w, h }
  const fxTexCache = new Map();   // key -> { source, texture, failed }
  const audioCache = new Map();   // url -> HTMLAudioElement
  let glLost = false;

  const BITMAP_FONT = {
    A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
    E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
    F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
    G: ['01111', '10000', '10000', '10111', '10001', '10001', '01110'],
    I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
    N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
    O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
    S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
    T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
    U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
    V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
    '+': ['00000', '00100', '00100', '11111', '00100', '00100', '00000'],
    '!': ['00100', '00100', '00100', '00100', '00100', '00000', '00100'],
    ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
  };

  function cacheBust(url) {
    const v = typeof window !== 'undefined' ? window.ZLBuildId : '';
    if (!v || !url) return url;
    return url + (url.includes('?') ? '&' : '?') + 'v=' + encodeURIComponent(String(v));
  }

  function clamp01(v) {
    return v < 0 ? 0 : (v > 1 ? 1 : v);
  }

  function getGlobalObj(runtime, name) {
    const vars = runtime?.all_global_vars;
    if (!Array.isArray(vars)) return null;
    return vars.find(v => v && v.name === name) || null;
  }

  function registerConfig(map) {
    if (!map || typeof map !== 'object') return false;
    configMap = map;
    return true;
  }

  function getFallbackConfig(profileId) {
    if (profileId !== 'f2-m1') return null;
    return {
      id: 'f2-m1',
      title: 'GOGITO!',
      subTitle: 'GOGETA + VEGITO',
      durationMs: DEFAULT_DURATION_MS,
      left: {
        type: 't56', label: 'Gogeta Blue',
        aura1: [96, 242, 255], aura2: [36, 138, 255],
        idle: [], pose: [], dash: [],
      },
      right: {
        type: 't57', label: 'Vegito Blue',
        aura1: [255, 224, 72], aura2: [242, 138, 28],
        idle: [], pose: [], dash: [],
      },
      danceSfx: 'media/gogetafusiondancesound.ogg',
      boomSfx: 'media/kefla_fusion_sounds.ogg',
      fxTypes: ['t334', 't332', 't353', 't329'],
    };
  }

  function getConfigForProfile(profile) {
    if (!profile || !profile.id) return null;
    return configMap[profile.id] || getFallbackConfig(profile.id);
  }

  function loadImageRecord(rel) {
    if (!rel || typeof Image !== 'function') return null;
    let rec = imgCache.get(rel);
    if (rec) return rec;
    const img = new Image();
    rec = { img, ready: false, failed: false };
    imgCache.set(rel, rec);
    img.onload = () => {
      if (!rec.failed) {
        rec.ready = true;
        const rt = window.cr_getC2Runtime?.();
        if (rt) rt.redraw = true;
      }
    };
    img.onerror = () => { rec.failed = true; };
    img.src = cacheBust(rel);
    return rec;
  }

  function preloadForProfile(profile) {
    const cfg = getConfigForProfile(profile);
    if (!cfg) return;
    for (const side of [cfg.left, cfg.right]) {
      if (!side) continue;
      for (const list of [side.idle, side.pose, side.dash]) {
        if (!Array.isArray(list)) continue;
        for (const fr of list) {
          if (fr && fr.file) loadImageRecord(fr.file);
        }
      }
    }
    if (typeof Audio === 'function') {
      for (const sfx of [cfg.danceSfx, cfg.boomSfx]) {
        if (!sfx || audioCache.has(sfx)) continue;
        try {
          const a = new Audio(cacheBust(sfx));
          a.preload = 'auto';
          a.volume = 0.72;
          audioCache.set(sfx, a);
        } catch (_) {}
      }
    }
  }

  function playSfx(url) {
    if (!url || typeof Audio !== 'function') return;
    try {
      let a = audioCache.get(url);
      if (!a) {
        a = new Audio(cacheBust(url));
        a.volume = 0.72;
        audioCache.set(url, a);
      }
      a.currentTime = 0;
      const p = a.play?.();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch (_) {}
  }

  function collectFramesFromRuntime(runtime, tname, patterns) {
    const typeObj = runtime?.types_by_index?.find(t => t && t.name === tname);
    const anims = typeObj?.animations;
    if (!Array.isArray(anims)) return [];
    let chosen = null;
    for (const pat of patterns) {
      chosen = anims.find(a => a && pat.test(a.name || '') && Array.isArray(a.frames) && a.frames.length);
      if (chosen) break;
    }
    if (!chosen) chosen = anims.find(a => a && Array.isArray(a.frames) && a.frames.length);
    if (!chosen) return [];
    return chosen.frames.slice(0, 4).map(fr => ({
      file: fr.texture_file || '',
      offx: fr.offx || 0,
      offy: fr.offy || 0,
      w: fr.width || 64,
      h: fr.height || 80,
      hx: fr.hotspotX ?? 0.5,
      hy: fr.hotspotY ?? 0.5,
      img: fr.texture_img || null,
    }));
  }

  function pickSideFrame(runtime, sideCfg, role, idx) {
    const list = (sideCfg && Array.isArray(sideCfg[role]) && sideCfg[role].length)
      ? sideCfg[role]
      : (sideCfg && Array.isArray(sideCfg.idle) && sideCfg.idle.length ? sideCfg.idle : null);
    if (list) return list[idx % list.length];
    const pats = role === 'dash'
      ? [/^Dash$/i, /^Dash_Start$/i, /^Idle$/i]
      : [/^Intro_Pt[1-4]$/i, /^Intro/i, /^Idle$/i, /^Parado$/i];
    const rtFrames = collectFramesFromRuntime(runtime, sideCfg?.type || '', pats);
    return rtFrames.length ? rtFrames[idx % rtFrames.length] : null;
  }

  function getCroppedFrameEntry(fr) {
    if (!fr || (!fr.file && !fr.img)) return null;
    const key = `${fr.file || 'rt'}:${fr.offx || 0},${fr.offy || 0},${fr.w || 0},${fr.h || 0}`;
    let entry = cropCache.get(key);
    if (entry?.failed) return null;
    if (entry?.source) return entry;

    let srcImg = fr.img && fr.img.complete !== false && (fr.img.naturalWidth || fr.img.width) ? fr.img : null;
    if (!srcImg && fr.file) {
      const rec = loadImageRecord(fr.file);
      if (rec?.ready && !rec.failed) srcImg = rec.img;
    }
    if (!srcImg || typeof document === 'undefined' || !document.createElement) return null;

    const imgScale = (typeof window !== 'undefined' && window.c2ImageScale && fr.file && window.c2ImageScale[fr.file]) || 1;
    const natW = srcImg.naturalWidth || srcImg.width || 1;
    const natH = srcImg.naturalHeight || srcImg.height || 1;
    const rx = Math.max(0, Math.min(natW - 1, Math.floor((fr.offx || 0) * imgScale)));
    const ry = Math.max(0, Math.min(natH - 1, Math.floor((fr.offy || 0) * imgScale)));
    const rw = Math.max(1, Math.min(natW - rx, Math.ceil((fr.w || natW) * imgScale)));
    const rh = Math.max(1, Math.min(natH - ry, Math.ceil((fr.h || natH) * imgScale)));
    try {
      const c = document.createElement('canvas');
      c.width = rw; c.height = rh;
      const ctx = c.getContext('2d');
      if (!ctx) return null;
      ctx.drawImage(srcImg, rx, ry, rw, rh, 0, 0, rw, rh);
      entry = { source: c, texture: null, failed: false, w: rw, h: rh };
      cropCache.set(key, entry);
      return entry;
    } catch (_) {
      cropCache.set(key, { failed: true });
      return null;
    }
  }

  function makeCanvas(w, h) {
    if (typeof document === 'undefined' || !document.createElement) return null;
    try {
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      const ctx = c.getContext('2d');
      if (!ctx || typeof ctx.getImageData !== 'function' || typeof ctx.putImageData !== 'function') return null;
      return { canvas: c, ctx };
    } catch (_) {
      return null;
    }
  }

  function getCachedFx(key, buildFn) {
    const existing = fxTexCache.get(key);
    if (existing) return existing.failed ? null : existing;
    const canvas = buildFn();
    if (!canvas) {
      fxTexCache.set(key, { failed: true });
      return null;
    }
    const rec = { source: canvas, texture: null, failed: false };
    fxTexCache.set(key, rec);
    return rec;
  }

  function buildAuraCanvas(a1, a2, frameIdx) {
    const W = 48, H = 64;
    const pair = makeCanvas(W, H);
    if (!pair) return null;
    const imgData = pair.ctx.getImageData(0, 0, W, H);
    const d = imgData.data;
    const phase = frameIdx * 1.5707963;
    const cx = W * 0.5, cy = H * 0.56;
    for (let y = 0; y < H; y++) {
      const ny = (y - cy) / (H * 0.44);
      const heightBias = 1 - y / (H - 1);
      for (let x = 0; x < W; x++) {
        const nx = (x - cx) / (W * 0.42);
        const dist = Math.sqrt(nx * nx + ny * ny);
        const idx = (y * W + x) * 4;
        const taper = 0.78 + (1 - heightBias) * 0.36;
        const wave = Math.sin(x * 0.62 + phase + y * 0.21) * 0.14
          + Math.sin(x * 1.18 - y * 0.26 + phase * 1.7) * 0.09;
        const edge = taper + wave - dist;
        if (edge <= 0 || heightBias > 0.96 || y > H - 2) { d[idx + 3] = 0; continue; }
        const fade = Math.max(0, Math.min(1, Math.min(1, (0.96 - heightBias) * 4.5) * Math.min(1, (H - 1 - y) * 0.16)));
        if (edge > 0.34) {
          const hot = Math.min(1, (edge - 0.34) * 1.7);
          d[idx] = Math.min(255, Math.round(a1[0] + (255 - a1[0]) * hot * 0.6));
          d[idx + 1] = Math.min(255, Math.round(a1[1] + (255 - a1[1]) * hot * 0.6));
          d[idx + 2] = Math.min(255, Math.round(a1[2] + (255 - a1[2]) * hot * 0.6));
          d[idx + 3] = Math.round(fade * (185 + hot * 45));
        } else {
          d[idx] = a2[0]; d[idx + 1] = a2[1]; d[idx + 2] = a2[2];
          d[idx + 3] = Math.round(fade * (edge / 0.34) * 155);
        }
      }
    }
    pair.ctx.putImageData(imgData, 0, 0);
    return pair.canvas;
  }

  function buildSilhouetteCanvas(rgbCore, rgbEdge) {
    const W = 40, H = 56;
    const pair = makeCanvas(W, H);
    if (!pair) return null;
    const imgData = pair.ctx.getImageData(0, 0, W, H);
    const d = imgData.data;
    const cx = W * 0.5;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const dx = (x - cx) / 14;
        const head = ((x - cx) / 9) ** 2 + ((y - 14) / 9.5) ** 2 <= 1;
        const spike = y < 14 && Math.abs(x - cx) < (16 - y * 0.6) && Math.sin(x * 0.9) > -0.15;
        const torso = Math.abs(dx) <= 0.88 - Math.abs(y - 32) * 0.015 && y >= 20 && y <= 41;
        const legs = y > 40 && y < 54 && Math.abs(Math.abs(x - cx) - 5.5) < 4;
        if (!head && !spike && !torso && !legs) continue;
        const i = (y * W + x) * 4;
        const edge = Math.abs(x - cx) > 7 || y < 10 || y > 48;
        const col = edge ? rgbEdge : rgbCore;
        d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = 225;
      }
    }
    pair.ctx.putImageData(imgData, 0, 0);
    return pair.canvas;
  }

  function buildFusionOrbCanvas(frameIdx) {
    const S = 64;
    const pair = makeCanvas(S, S);
    if (!pair) return null;
    const imgData = pair.ctx.getImageData(0, 0, S, S);
    const d = imgData.data;
    const c = S * 0.5, rot = frameIdx * 0.95;
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const dx = (x - c) / (S * 0.46), dy = (y - c) / (S * 0.46);
        const r = Math.sqrt(dx * dx + dy * dy);
        if (r > 1) continue;
        const ang = Math.atan2(dy, dx);
        const swirl = Math.sin(ang * 3 + r * 6 - rot);
        const idx = (y * S + x) * 4;
        if (r < 0.30) {
          d[idx] = 255; d[idx + 1] = 255; d[idx + 2] = 255; d[idx + 3] = 250;
        } else {
          const isCyan = swirl >= 0;
          const cr = isCyan ? 92 : 255;
          const cg = isCyan ? 242 : 212;
          const cb = isCyan ? 255 : 64;
          const fall = Math.pow(1 - r, 0.72);
          d[idx] = Math.round(cr + (255 - cr) * (1 - r) * 0.55);
          d[idx + 1] = Math.round(cg + (255 - cg) * (1 - r) * 0.55);
          d[idx + 2] = Math.round(cb + (255 - cb) * (1 - r) * 0.55);
          d[idx + 3] = Math.round(fall * (0.72 + Math.abs(swirl) * 0.28) * 245);
        }
      }
    }
    pair.ctx.putImageData(imgData, 0, 0);
    return pair.canvas;
  }

  function buildFlashStarCanvas() {
    const S = 128;
    const pair = makeCanvas(S, S);
    if (!pair) return null;
    const imgData = pair.ctx.getImageData(0, 0, S, S);
    const d = imgData.data;
    const c = S * 0.5;
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const dx = (x - c) / (S * 0.49), dy = (y - c) / (S * 0.49);
        const r = Math.sqrt(dx * dx + dy * dy);
        if (r > 1) continue;
        const ang = Math.atan2(dy, dx);
        const ray = Math.pow(Math.max(0, Math.cos(ang * 6)), 3) * 0.45 + 0.55;
        const intensity = clamp01((1 - r) * ray * 1.45);
        const sideT = clamp01((dx + 0.6) / 1.2);
        const br = Math.round(92 + (255 - 92) * sideT);
        const bg = Math.round(240 + (214 - 240) * sideT);
        const bb = Math.round(255 + (72 - 255) * sideT);
        const whiteMix = clamp01(1 - r * 1.55);
        const idx = (y * S + x) * 4;
        d[idx] = Math.min(255, Math.round(br + (255 - br) * whiteMix));
        d[idx + 1] = Math.min(255, Math.round(bg + (255 - bg) * whiteMix));
        d[idx + 2] = Math.min(255, Math.round(bb + (255 - bb) * whiteMix));
        d[idx + 3] = Math.round(intensity * 255);
      }
    }
    pair.ctx.putImageData(imgData, 0, 0);
    return pair.canvas;
  }

  function buildShockRingCanvas() {
    const S = 96;
    const pair = makeCanvas(S, S);
    if (!pair) return null;
    const imgData = pair.ctx.getImageData(0, 0, S, S);
    const d = imgData.data;
    const c = S * 0.5;
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const dx = (x - c) / (S * 0.48), dy = (y - c) / (S * 0.48);
        const r = Math.sqrt(dx * dx + dy * dy);
        if (r < 0.72 || r > 0.98) continue;
        const ring = 1 - Math.abs(r - 0.86) / 0.13;
        if (ring <= 0) continue;
        const sideT = clamp01((dx + 0.7) / 1.4);
        const idx = (y * S + x) * 4;
        d[idx] = Math.round(120 + (255 - 120) * sideT + (1 - sideT) * 60 * ring);
        d[idx + 1] = Math.round(244 + (226 - 244) * sideT);
        d[idx + 2] = Math.round(255 + (92 - 255) * sideT);
        d[idx + 3] = Math.round(ring * 240);
      }
    }
    pair.ctx.putImageData(imgData, 0, 0);
    return pair.canvas;
  }

  function buildArcCanvas(frameIdx) {
    const W = 96, H = 24;
    const pair = makeCanvas(W, H);
    if (!pair) return null;
    const imgData = pair.ctx.getImageData(0, 0, W, H);
    const d = imgData.data;
    const seed = frameIdx * 13 + 7;
    let py = H * 0.5;
    for (let x = 0; x < W; x++) {
      const target = H * 0.5 + Math.sin(x * 0.34 + seed) * 5.2 + Math.cos(x * 0.85 - seed * 1.3) * 2.4;
      py += (target - py) * 0.55;
      const t = x / (W - 1);
      const gr = Math.round(92 + (255 - 92) * t);
      const gg = Math.round(244 + (216 - 244) * t);
      const gb = Math.round(255 + (68 - 255) * t);
      const iy = Math.max(1, Math.min(H - 2, Math.round(py)));
      for (let dy = -2; dy <= 2; dy++) {
        const yy = iy + dy;
        if (yy < 0 || yy >= H) continue;
        const idx = (yy * W + x) * 4;
        if (dy === 0) {
          d[idx] = 255; d[idx + 1] = 255; d[idx + 2] = 255; d[idx + 3] = 250;
        } else {
          const al = Math.abs(dy) === 1 ? 210 : 120;
          if (d[idx + 3] < al) {
            d[idx] = gr; d[idx + 1] = gg; d[idx + 2] = gb; d[idx + 3] = al;
          }
        }
      }
    }
    pair.ctx.putImageData(imgData, 0, 0);
    return pair.canvas;
  }

  function buildBannerCanvas(text) {
    const clean = String(text || 'GOGITO!').toUpperCase();
    const charW = 6;
    const W = clean.length * charW + 6;
    const H = 13;
    const pair = makeCanvas(W, H);
    if (!pair) return null;
    const imgData = pair.ctx.getImageData(0, 0, W, H);
    const d = imgData.data;
    const glyphMask = new Uint8Array(W * H);
    for (let ci = 0; ci < clean.length; ci++) {
      const g = BITMAP_FONT[clean[ci]] || BITMAP_FONT[' '];
      const ox = 3 + ci * charW;
      for (let r = 0; r < 7; r++) {
        const row = g[r];
        for (let c = 0; c < 5; c++) {
          if (row[c] === '1') {
            glyphMask[(3 + r) * W + (ox + c)] = 1;
          }
        }
      }
    }
    // Pass 1: crisp dark navy outline + soft drop shadow so text stays ultra-legible over white bursts
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (glyphMask[y * W + x]) continue;
        let near = false;
        let shadow = false;
        for (let dy = -1; dy <= 1 && !near; dy++) {
          for (let dx = -1; dx <= 1 && !near; dx++) {
            const nx = x + dx, ny = y + dy;
            if (nx >= 0 && nx < W && ny >= 0 && ny < H && glyphMask[ny * W + nx]) near = true;
          }
        }
        if (!near && x > 0 && y > 1 && (glyphMask[(y - 2) * W + (x - 1)] || glyphMask[(y - 1) * W + (x - 1)])) {
          shadow = true;
        }
        if (near || shadow) {
          const i = (y * W + x) * 4;
          d[i] = 6; d[i + 1] = 10; d[i + 2] = 28; d[i + 3] = near ? 250 : 165;
        }
      }
    }
    // Pass 2: bright cyan-left -> white-center -> gold-right anime lettering!
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (!glyphMask[y * W + x]) continue;
        const t = x / Math.max(1, W - 1);
        const topLift = y <= 5 ? 0.42 : (y <= 7 ? 0.12 : 0);
        const cr = Math.round(92 + (255 - 92) * t);
        const cg = Math.round(244 + (216 - 244) * t);
        const cb = Math.round(255 + (64 - 255) * t);
        const i = (y * W + x) * 4;
        d[i] = Math.min(255, Math.round(cr + (255 - cr) * topLift));
        d[i + 1] = Math.min(255, Math.round(cg + (255 - cg) * topLift));
        d[i + 2] = Math.min(255, Math.round(cb + (255 - cb) * topLift));
        d[i + 3] = 255;
      }
    }
    pair.ctx.putImageData(imgData, 0, 0);
    return pair.canvas;
  }

  function buildShardCanvas(rgbCore, rgbEdge) {
    const S = 16;
    const pair = makeCanvas(S, S);
    if (!pair) return null;
    const imgData = pair.ctx.getImageData(0, 0, S, S);
    const d = imgData.data;
    const c = S * 0.5;
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const man = Math.abs(x - c) * 1.45 + Math.abs(y - c) * 0.9;
        if (man > 6.5) continue;
        const i = (y * S + x) * 4;
        const col = man < 2.8 ? [255, 255, 255] : (man < 4.7 ? rgbCore : rgbEdge);
        d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2];
        d[i + 3] = Math.round(clamp01(1 - man / 6.8) * 255);
      }
    }
    pair.ctx.putImageData(imgData, 0, 0);
    return pair.canvas;
  }

  function ensureGLTex(rec, glw) {
    if (!rec || rec.failed || !rec.source || !glw || typeof glw.loadTexture !== 'function') return null;
    if (rec.texture === null || rec.texture === undefined) {
      try { rec.texture = glw.loadTexture(rec.source, false, false, 0); }
      catch (_) { rec.failed = true; return null; }
    }
    return (rec.texture === null || rec.texture === undefined) ? null : rec.texture;
  }

  function drawQuadGL(glw, rec, cx, cy, w, h, alpha, flipX) {
    if (!glw || typeof glw.quad !== 'function' || alpha <= 0.01) return;
    const tex = ensureGLTex(rec, glw);
    if (tex === null || tex === undefined) return;
    const hw = w * 0.5, hh = h * 0.5;
    const lx = cx - hw, rx = cx + hw;
    try {
      glw.setTexture(tex);
      glw.setOpacity(Math.max(0, Math.min(1, alpha)));
      if (flipX) {
        glw.quad(rx, cy - hh, lx, cy - hh, lx, cy + hh, rx, cy + hh);
      } else {
        glw.quad(lx, cy - hh, rx, cy - hh, rx, cy + hh, lx, cy + hh);
      }
    } catch (_) {}
  }

  function drawQuad2D(ctx, rec, cx, cy, w, h, alpha, flipX) {
    if (!ctx || !rec || !rec.source || alpha <= 0.01 || typeof ctx.drawImage !== 'function') return;
    const prevAlpha = ctx.globalAlpha;
    try {
      ctx.globalAlpha = (prevAlpha ?? 1) * Math.max(0, Math.min(1, alpha));
      if (flipX && typeof ctx.save === 'function') {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(-1, 1);
        ctx.drawImage(rec.source, -w * 0.5, -h * 0.5, w, h);
        ctx.restore();
      } else {
        ctx.drawImage(rec.source, cx - w * 0.5, cy - h * 0.5, w, h);
      }
    } catch (_) {}
    finally { ctx.globalAlpha = prevAlpha; }
  }

  function spawnFlashExplosion(runtime, inst, cfg) {
    if (!runtime || typeof runtime.createInstance !== 'function' || !inst?.layer) return;
    const fxList = Array.isArray(cfg?.fxTypes) ? cfg.fxTypes : [];
    for (const tn of fxList) {
      const fxType = runtime.types_by_index?.find(t => t && t.name === tn);
      if (!fxType) continue;
      try {
        const fx = runtime.createInstance(fxType, inst.layer, inst.x || 0, (inst.y || 0) - 10);
        if (!fx) continue;
        fx._zlModOwner = cfg.id;
        fx.visible = true;
        fx.opacity = 1;
        if (typeof fx.width === 'number') fx.width *= 1.35;
        if (typeof fx.height === 'number') fx.height *= 1.35;
        fx.set_bbox_changed?.();
        if (active) {
          active.fxInst = fx;
          active.fxTimer = setTimeout(() => {
            try { runtime.DestroyInstance?.(fx); } catch (_) {}
          }, 850);
        }
        return;
      } catch (_) {}
    }
  }

  function releaseLock(runtime) {
    if (!active || !active.lockedByUs) return;
    active.lockedByUs = false;
    const lock = getGlobalObj(runtime, 'BLOQUEAR_CONTROLES');
    if (lock && lock.data === 1) lock.data = 0;
  }

  function finishIntro(runtime) {
    if (!active) return;
    releaseLock(runtime);
    if (active.fxTimer) { clearTimeout(active.fxTimer); active.fxTimer = 0; }
    active.done = true;
    active = null;
    doneForBattle = true;
    if (runtime) runtime.redraw = true;
  }

  function resetState(runtime) {
    if (active) {
      releaseLock(runtime);
      if (active.fxTimer) clearTimeout(active.fxTimer);
      active = null;
    }
    doneForBattle = false;
  }

  function syncState(runtime, profile) {
    const layout = runtime?.running_layout?.name || '';
    const pid = profile?.id || 'original';
    if (layout !== lastLayout || pid !== lastProfileId) {
      resetState(runtime);
      lastLayout = layout;
      lastProfileId = pid;
      if (profile) preloadForProfile(profile);
    }
    if (layout !== BATTLE_LAYOUT) return null;
    const cfg = getConfigForProfile(profile);
    if (!cfg) return null;
    if (doneForBattle) return null;
    if (!active) {
      const now = Date.now();
      const lock = getGlobalObj(runtime, 'BLOQUEAR_CONTROLES');
      let lockedByUs = false;
      if (lock && Number(lock.data || 0) === 0) {
        lock.data = 1;
        lockedByUs = true;
      }
      active = {
        id: profile.id,
        cfg,
        startedAt: now,
        durationMs: Number(cfg.durationMs) || DEFAULT_DURATION_MS,
        done: false,
        lockedByUs,
        dancePlayed: false,
        boomPlayed: false,
        fxSpawned: false,
        fxInst: null,
        fxTimer: 0,
      };
      if (cfg.danceSfx) {
        active.dancePlayed = true;
        playSfx(cfg.danceSfx);
      }
    }
    const elapsed = Date.now() - active.startedAt;
    if (elapsed >= active.durationMs || elapsed >= HARD_CAP_MS) {
      finishIntro(runtime);
      return null;
    }
    if (elapsed >= PHASE_FLASH_MS && !active.boomPlayed) {
      active.boomPlayed = true;
      if (active.cfg.boomSfx) playSfx(active.cfg.boomSfx);
    }
    return { state: active, elapsed };
  }

  function computeFrameAnchor(instance) {
    const q = instance?.bquad;
    if (q && Number.isFinite(q.tlx) && Number.isFinite(q.brx)) {
      const cx = (q.tlx + q.trx + q.brx + q.blx) * 0.25;
      const cy = (q.tly + q.try_ + q.bry + q.bly) * 0.25;
      const spanW = Math.max(Math.abs(q.trx - q.tlx), Math.abs(q.brx - q.blx), Math.abs(instance.width || 64));
      const spanH = Math.max(Math.abs(q.bly - q.tly), Math.abs(q.bry - q.try_), Math.abs(instance.height || 80));
      return { cx, cy, spanW, spanH };
    }
    return {
      cx: Number(instance?.x || 240),
      cy: Number(instance?.y || 320),
      spanW: Math.abs(instance?.width || 64),
      spanH: Math.abs(instance?.height || 80),
    };
  }

  function drawScene(instance, drawFn, runtime, profile, phaseOnly) {
    const hit = syncState(runtime, profile);
    if (!hit) return { active: false, showFused: true, shakeX: 0, shakeY: 0 };
    const { state, elapsed } = hit;
    const cfg = state.cfg;
    const { cx, cy, spanW, spanH } = computeFrameAnchor(instance);
    const frameIdx = Math.floor(elapsed / 95) % 4;
    const showFused = elapsed >= PHASE_REVEAL_MS;

    const shakeAmp = (elapsed >= PHASE_FLASH_MS && elapsed < PHASE_SETTLE_MS)
      ? 6 * (1 - (elapsed - PHASE_FLASH_MS) / (PHASE_SETTLE_MS - PHASE_FLASH_MS))
      : 0;
    const shakeX = shakeAmp > 0 ? Math.sin(elapsed * 0.14) * shakeAmp : 0;
    const shakeY = shakeAmp > 0 ? Math.cos(elapsed * 0.19) * shakeAmp * 0.7 : 0;

    if (phaseOnly === 'pre') {
      if (elapsed >= PHASE_FLASH_MS && !state.fxSpawned) {
        state.fxSpawned = true;
        spawnFlashExplosion(runtime, instance, cfg);
      }
      if (!showFused) {
        const dashT = elapsed < PHASE_DASH_MS ? 0 : clamp01((elapsed - PHASE_DASH_MS) / (PHASE_FLASH_MS - PHASE_DASH_MS));
        const ease = dashT * dashT * (0.4 + 0.6 * dashT);
        const startSep = Math.max(88, spanW * 1.48);
        const standoffSep = Math.max(70, spanW * 1.18);
        const sep = elapsed < PHASE_DASH_MS
          ? startSep - (startSep - standoffSep) * (elapsed / PHASE_DASH_MS)
          : standoffSep * (1 - ease);
        const bob = Math.sin(elapsed * 0.016) * 3.5;
        const leftX = cx - sep;
        const rightX = cx + sep;
        const role = elapsed < PHASE_DASH_MS ? 'pose' : 'dash';
        const auraW = spanW * 1.72;
        const auraH = spanH * 1.56;

        // Dual cyan (Gogeta) & gold (Vegito) roaring ki auras behind the fusing fighters
        const cyanAura = getCachedFx(`aura-l-${frameIdx}`, () => buildAuraCanvas(cfg.left.aura1, cfg.left.aura2, frameIdx));
        const goldAura = getCachedFx(`aura-r-${frameIdx}`, () => buildAuraCanvas(cfg.right.aura1, cfg.right.aura2, (frameIdx + 2) % 4));
        if (cyanAura) drawFn(cyanAura, leftX, cy + bob - spanH * 0.08, auraW, auraH, 0.85, false);
        if (goldAura) drawFn(goldAura, rightX, cy - bob - spanH * 0.08, auraW, auraH, 0.85, false);

        // Real Gogeta Blue (left) & real Vegito Blue (right, mirrored!) pixel-art sprites
        const leftFr = pickSideFrame(runtime, cfg.left, role, frameIdx);
        const rightFr = pickSideFrame(runtime, cfg.right, role, frameIdx);
        const leftRec = getCroppedFrameEntry(leftFr) || getCachedFx('sil-l', () => buildSilhouetteCanvas([86, 224, 255], [22, 62, 138]));
        const rightRec = getCroppedFrameEntry(rightFr) || getCachedFx('sil-r', () => buildSilhouetteCanvas([255, 212, 64], [148, 86, 12]));

        // Cyan & Gold speed-line afterimage ghosts during the dash clash!
        if (elapsed >= PHASE_DASH_MS && dashT > 0.08) {
          for (let g = 2; g >= 1; g--) {
            const trail = g * 20 * (0.4 + dashT * 0.8);
            if (cyanAura) drawFn(cyanAura, leftX - trail, cy + bob, spanW * 1.05, spanH * 1.08, 0.24 / g, false);
            if (goldAura) drawFn(goldAura, rightX + trail, cy - bob, spanW * 1.05, spanH * 1.08, 0.24 / g, true);
          }
        }
        const lw = leftRec.w ? Math.min(spanW * 1.35, Math.max(spanW * 0.9, leftRec.w * (spanH / Math.max(1, leftRec.h)))) : spanW;
        const rw = rightRec.w ? Math.min(spanW * 1.35, Math.max(spanW * 0.9, rightRec.w * (spanH / Math.max(1, rightRec.h)))) : spanW;
        if (leftRec) drawFn(leftRec, leftX, cy + bob, lw, spanH, 1.0, false);
        if (rightRec) drawFn(rightRec, rightX, cy - bob, rw, spanH, 1.0, true);
      }
      return { active: true, showFused, shakeX, shakeY };
    }

    // phaseOnly === 'post' (energy tether, swirling fusion orb, radial starburst flash, shockwave rings & pixel banner!)
    if (!showFused && elapsed < PHASE_FLASH_MS) {
      const arcRec = getCachedFx(`arc-${frameIdx}`, () => buildArcCanvas(frameIdx));
      const dashT = elapsed < PHASE_DASH_MS ? 0 : clamp01((elapsed - PHASE_DASH_MS) / (PHASE_FLASH_MS - PHASE_DASH_MS));
      const arcSpan = Math.max(24, (elapsed < PHASE_DASH_MS ? 140 : 140 * (1 - dashT)) * (spanW / 64));
      if (arcRec) drawFn(arcRec, cx, cy - spanH * 0.08, arcSpan, 24 * (spanH / 80), 0.78 + 0.18 * Math.sin(elapsed * 0.04), false);

      if (elapsed >= PHASE_DASH_MS * 0.7) {
        const orbT = clamp01((elapsed - PHASE_DASH_MS * 0.7) / (PHASE_FLASH_MS - PHASE_DASH_MS * 0.7));
        const orbRec = getCachedFx(`orb-${frameIdx}`, () => buildFusionOrbCanvas(frameIdx));
        const orbSize = spanH * (0.28 + orbT * 1.48);
        if (orbRec) drawFn(orbRec, cx, cy - spanH * 0.06, orbSize, orbSize, 0.35 + orbT * 0.65, false);
      }
    }

    if (elapsed >= PHASE_FLASH_MS) {
      const ft = clamp01((elapsed - PHASE_FLASH_MS) / (state.durationMs - PHASE_FLASH_MS));
      const flashAlpha = ft < 0.18 ? 0.96 : Math.max(0, 0.96 * (1 - (ft - 0.18) / 0.68));
      const flashRec = getCachedFx('flash-star', buildFlashStarCanvas);
      const ringRec = getCachedFx('shock-ring', buildShockRingCanvas);
      const starSize = spanH * (1.8 + ft * 4.4);
      if (ringRec) {
        const rSize = spanH * (0.9 + ft * 4.2);
        drawFn(ringRec, cx + shakeX, cy + shakeY - spanH * 0.05, rSize, rSize, Math.max(0, (1 - ft) * 0.92), false);
        if (ft > 0.12) {
          const rSize2 = spanH * (0.6 + (ft - 0.12) * 3.1);
          drawFn(ringRec, cx + shakeX, cy + shakeY - spanH * 0.05, rSize2, rSize2, Math.max(0, (1 - ft) * 0.7), false);
        }
      }
      if (flashRec) {
        drawFn(flashRec, cx + shakeX, cy + shakeY - spanH * 0.05, starSize, starSize, flashAlpha * 0.9, false);
      }
      // 10 radial cyan & gold diamond ki shards exploding outward from the fusion core!
      const shardC = getCachedFx('shard-c', () => buildShardCanvas([108, 246, 255], [38, 152, 255]));
      const shardG = getCachedFx('shard-g', () => buildShardCanvas([255, 224, 72], [242, 138, 28]));
      if (shardC && shardG) {
        const sAlpha = Math.max(0, (1 - ft) * 0.95);
        for (let si = 0; si < 10; si++) {
          const ang = (si / 10) * Math.PI * 2 + 0.25;
          const dist = spanH * (0.28 + ft * (1.85 + (si % 3) * 0.35));
          const sx = cx + Math.cos(ang) * dist;
          const sy = cy - spanH * 0.05 + Math.sin(ang) * dist * 0.78;
          const sz = spanW * (0.22 + (1 - ft) * 0.16);
          drawFn(si % 2 === 0 ? shardC : shardG, sx, sy, sz, sz, sAlpha, false);
        }
      }
    }

    // Crisp pixel-art banner: "FUSION!" -> "GOGITO!"
    const isPost = elapsed >= PHASE_FLASH_MS;
    const bannerText = isPost ? (cfg.title || 'GOGITO!') : 'FUSION!';
    const bannerRec = getCachedFx(`ban-${bannerText}`, () => buildBannerCanvas(bannerText));
    if (bannerRec) {
      const bAlpha = isPost
        ? clamp01((state.durationMs - elapsed) / 380)
        : clamp01(elapsed / 220) * (elapsed > PHASE_FLASH_MS - 180 ? clamp01((PHASE_FLASH_MS - elapsed) / 180) : 1);
      const bW = bannerRec.source.width * (spanW / 64) * (isPost ? 1.55 : 1.28);
      const bH = bannerRec.source.height * (spanW / 64) * (isPost ? 1.55 : 1.28);
      drawFn(bannerRec, cx + shakeX, cy - spanH * 0.92 + shakeY, bW, bH, bAlpha, false);
    }

    return { active: true, showFused, shakeX, shakeY };
  }

  function isEligibleInstance(instance, profile) {
    if (!instance || !profile || profile.id !== 'f2-m1') return false;
    if (instance.runtime?.running_layout?.name !== BATTLE_LAYOUT) return false;
    if (!profile.types || !profile.types.includes(instance.type?.name)) return false;
    const tf = instance.curFrame?.texture_file || '';
    return !tf || String(tf).toLowerCase().includes('/gogetassjblue_');
  }

  function syncLayout(runtime, profile) {
    const layout = runtime?.running_layout?.name || '';
    const pid = profile?.id || 'original';
    if (layout !== lastLayout || pid !== lastProfileId) {
      resetState(runtime);
      lastLayout = layout;
      lastProfileId = pid;
      if (profile) preloadForProfile(profile);
    }
  }

  function beginGL(instance, glw, profile) {
    syncLayout(instance?.runtime, profile);
    if (glLost || !glw || typeof glw.quad !== 'function' || !isEligibleInstance(instance, profile)) {
      return { active: false, showFused: true, shakeX: 0, shakeY: 0 };
    }
    return drawScene(instance, (rec, x, y, w, h, a, f) => drawQuadGL(glw, rec, x, y, w, h, a, f), instance.runtime, profile, 'pre');
  }

  function endGL(instance, glw, profile) {
    if (glLost || !glw || typeof glw.quad !== 'function' || !isEligibleInstance(instance, profile)) return;
    drawScene(instance, (rec, x, y, w, h, a, f) => drawQuadGL(glw, rec, x, y, w, h, a, f), instance.runtime, profile, 'post');
    try { glw.setOpacity(instance.opacity ?? 1); } catch (_) {}
  }

  function begin2D(instance, ctx, profile) {
    syncLayout(instance?.runtime, profile);
    if (!ctx || !isEligibleInstance(instance, profile)) {
      return { active: false, showFused: true, shakeX: 0, shakeY: 0 };
    }
    return drawScene(instance, (rec, x, y, w, h, a, f) => drawQuad2D(ctx, rec, x, y, w, h, a, f), instance.runtime, profile, 'pre');
  }

  function end2D(instance, ctx, profile) {
    if (!ctx || !isEligibleInstance(instance, profile)) return;
    drawScene(instance, (rec, x, y, w, h, a, f) => drawQuad2D(ctx, rec, x, y, w, h, a, f), instance.runtime, profile, 'post');
  }

  function skip(runtime) {
    if (!active) return false;
    const elapsed = Date.now() - active.startedAt;
    if (elapsed < 220) return false;
    finishIntro(runtime || window.cr_getC2Runtime?.());
    return true;
  }

  function replay() {
    doneForBattle = false;
    if (active) resetState(window.cr_getC2Runtime?.());
    const rt = window.cr_getC2Runtime?.();
    if (rt) rt.redraw = true;
    return true;
  }

  function clearTextures(glwrap) {
    const dispose = rec => {
      if (!rec) return;
      if (rec.texture && glwrap && !glLost) {
        try { glwrap.deleteTexture(rec.texture); } catch (_) {}
      }
      rec.texture = null;
    };
    for (const r of cropCache.values()) dispose(r);
    for (const r of fxTexCache.values()) dispose(r);
    cropCache.clear();
    fxTexCache.clear();
  }

  function onContextLost() {
    glLost = true;
    for (const r of cropCache.values()) r.texture = null;
    for (const r of fxTexCache.values()) r.texture = null;
  }

  function onContextRestored() {
    glLost = false;
  }

  function onKeyDown(e) {
    if (!active || !SKIP_KEYS.has(e?.code)) return false;
    return skip(window.cr_getC2Runtime?.());
  }

  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('keydown', onKeyDown, true);
  }

  window.ZLFusionIntro = {
    registerConfig,
    preloadForProfile,
    syncLayout,
    beginGL,
    endGL,
    begin2D,
    end2D,
    isActive: () => !!active,
    isDone: () => doneForBattle,
    skip,
    replay,
    reset: () => resetState(window.cr_getC2Runtime?.()),
    clearTextures,
    onContextLost,
    onContextRestored,
    getPhase: () => {
      if (!active) return doneForBattle ? 'done' : 'idle';
      const e = Date.now() - active.startedAt;
      if (e < PHASE_DASH_MS) return 'standoff';
      if (e < PHASE_FLASH_MS) return 'dash';
      if (e < PHASE_SETTLE_MS) return 'flash';
      return 'settle';
    },
    getConfig: id => configMap[id] || getFallbackConfig(id),
    _handleKey: code => onKeyDown({ code }),
  };
})();

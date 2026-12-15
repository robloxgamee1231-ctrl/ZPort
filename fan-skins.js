/* Real-art form & Ultimate cutscene renderer mod for Z Legends 3: NDX Overdrive Edition.
   Supports ALL 45 base fighters x 3 modded forms (135 forms total) driven by mod-roster.json:
     1. Transforms the game's REAL hand-drawn pixel-art fighter sheets (t55..t99) via ZLPixelFX.
     2. Transforms the REAL Character Select P1 big preview (t236, x < 542) live when picking a form.
     3. Swaps the P1 in-battle HUD faceset (t247, x < 542) to mod-portraits/<fid>-<formIdx>.png.
     4. Transforms the active sub-rect of REAL t267 Ultimate/Intro/Victory cutscenes (zero 2048x2048 OOM!).
     5. Keeps every modded fighter cleanly on its real base fighterId (1..45) — zero Jogador 46..69 crashes. */
(() => {
  'use strict';

  const BATTLE_LAYOUT = 'Cena De Luta';
  const SELECT_LAYOUT = 'Nova Selecao De Personagens';
  const MAX_SHEET_CACHE = 12;
  const MAX_CUTIN_CACHE = 24;

  const BASE_FIGHTERS = [
    { type: 't55', prefix: 'gokuui_', label: 'Goku Ultra Instinct', fighterId: 1, cutscenePrefixes: ['GokuUi_', 'GokuMUI_', 'GokuBlue_'] },
    { type: 't56', prefix: 'gogetassjblue_', label: 'Gogeta Blue', fighterId: 2, cutscenePrefixes: ['GogetaBlue_', 'Gogeta_'] },
    { type: 't57', prefix: 'vegettossjblue_', label: 'Vegito Blue', fighterId: 3, cutscenePrefixes: ['VegettoBlue_', 'Vegetto_'] },
    { type: 't58', prefix: 'vegetasagasaiyan_', label: 'Vegeta (Saiyan Saga)', fighterId: 11, cutscenePrefixes: ['Vegeta_'] },
    { type: 't59', prefix: 'moro73_', label: 'Moro 73', fighterId: 5, cutscenePrefixes: ['Moro_'] },
    { type: 't60', prefix: 'gogetassj4_', label: 'Gogeta SSJ4', fighterId: 4, cutscenePrefixes: ['GogetaSsj4_', 'Gogeta_'] },
    { type: 't61', prefix: 'kefla_', label: 'Kefla', fighterId: 10, cutscenePrefixes: ['Kefla_'] },
    { type: 't62', prefix: 'hitto_', label: 'Hit', fighterId: 12, cutscenePrefixes: ['Hitto_', 'Hit_'] },
    { type: 't63', prefix: 'gohanssj2_', label: 'Gohan SSJ2', fighterId: 6, cutscenePrefixes: ['GohanSsj2_', 'Gohan_'] },
    { type: 't64', prefix: 'raditz_', label: 'Raditz', fighterId: 7, cutscenePrefixes: ['Raditz_'] },
    { type: 't65', prefix: 'bardockssj_', label: 'Bardock SSJ', fighterId: 14, cutscenePrefixes: ['BardockSSJ_', 'Bardock_'] },
    { type: 't66', prefix: 'tienshihan_', label: 'Tien', fighterId: 8, cutscenePrefixes: ['Tien_', 'Tienshihan_'] },
    { type: 't67', prefix: 'bardock_', label: 'Bardock', fighterId: 13, cutscenePrefixes: ['Bardock_'] },
    { type: 't68', prefix: 'gohanbeast_', label: 'Gohan Beast', fighterId: 15, cutscenePrefixes: ['GohanBeast_', 'GohanMistico_'] },
    { type: 't69', prefix: 'brolyz_', label: 'Broly Z', fighterId: 9, cutscenePrefixes: ['BrolyZ_', 'Broly_'] },
    { type: 't70', prefix: 'brolyikari_', label: 'Broly Ikari', fighterId: 16, cutscenePrefixes: ['BrolyIkari_', 'Broly_'] },
    { type: 't71', prefix: 'gokubase_', label: 'Goku Base', fighterId: 17, cutscenePrefixes: ['GokuBase_', 'Goku_'] },
    { type: 't72', prefix: 'gokussj_', label: 'Goku SSJ', fighterId: 18, cutscenePrefixes: ['GokuSsj_', 'Goku_'] },
    { type: 't73', prefix: 'gokublackrose_', label: 'Goku Black Rosé', fighterId: 19, cutscenePrefixes: ['GokuBlackRose_', 'GokuBlack_'] },
    { type: 't74', prefix: 'miraitrunks_', label: 'Future Trunks', fighterId: 20, cutscenePrefixes: ['MiraiTrunks_', 'Trunks_'] },
    { type: 't75', prefix: 'zamasufusion_', label: 'Fused Zamasu', fighterId: 21, cutscenePrefixes: ['ZamasuFusion_', 'Zamasu_'] },
    { type: 't76', prefix: 'jiren_', label: 'Jiren', fighterId: 22, cutscenePrefixes: ['Jiren_'] },
    { type: 't77', prefix: 'superbaby2_', label: 'Super Baby 2', fighterId: 23, cutscenePrefixes: ['SuperBaby2_', 'Baby_'] },
    { type: 't78', prefix: 'janemba_', label: 'Janemba', fighterId: 24, cutscenePrefixes: ['Janemba_'] },
    { type: 't79', prefix: 'vegetassj_', label: 'Vegeta SSJ', fighterId: 26, cutscenePrefixes: ['VegetaSsj_', 'Vegeta_'] },
    { type: 't80', prefix: 'vegetaegosuperior_', label: 'Vegeta Ultra Ego', fighterId: 34, cutscenePrefixes: ['VegetaEgo_', 'Vegeta_'] },
    { type: 't81', prefix: 'nappa_', label: 'Nappa', fighterId: 25, cutscenePrefixes: ['Nappa_'] },
    { type: 't82', prefix: 'android18_', label: 'Android 18', fighterId: 29, cutscenePrefixes: ['Android18_'] },
    { type: 't83', prefix: 'miraigohan_', label: 'Future Gohan', fighterId: 27, cutscenePrefixes: ['MiraiGohan_', 'Gohan_'] },
    { type: 't84', prefix: 'piccolo_', label: 'Piccolo', fighterId: 28, cutscenePrefixes: ['Piccolo_'] },
    { type: 't85', prefix: 'android17_', label: 'Android 17', fighterId: 31, cutscenePrefixes: ['Android17_'] },
    { type: 't86', prefix: 'bills_', label: 'Beerus', fighterId: 30, cutscenePrefixes: ['Bills_', 'Beerus_'] },
    { type: 't87', prefix: 'kidbuu_', label: 'Kid Buu', fighterId: 33, cutscenePrefixes: ['KidBuu_', 'Buu_'] },
    { type: 't88', prefix: 'cell_', label: 'Cell', fighterId: 32, cutscenePrefixes: ['Cell_'] },
    { type: 't89', prefix: 'freeza_', label: 'Frieza', fighterId: 35, cutscenePrefixes: ['Freeza_'] },
    { type: 't90', prefix: 'gokublue_', label: 'Goku Blue', fighterId: 36, cutscenePrefixes: ['GokuBlue_', 'Goku_'] },
    { type: 't91', prefix: 'ginyu_', label: 'Ginyu', fighterId: 37, cutscenePrefixes: ['Ginyu_'] },
    { type: 't92', prefix: 'gohanultimate_', label: 'Ultimate Gohan', fighterId: 39, cutscenePrefixes: ['GohanUltimate_', 'Gohan_'] },
    { type: 't93', prefix: 'majinbuu_', label: 'Majin Buu', fighterId: 38, cutscenePrefixes: ['MajinBuu_', 'Buu_'] },
    { type: 't94', prefix: 'vegetabase_', label: 'Vegeta Base', fighterId: 40, cutscenePrefixes: ['VegetaBase_', 'Vegeta_'] },
    { type: 't95', prefix: 'cooler_', label: 'Cooler', fighterId: 41, cutscenePrefixes: ['Cooler_'] },
    { type: 't96', prefix: 'krillin_', label: 'Krillin', fighterId: 42, cutscenePrefixes: ['Krillin_'] },
    { type: 't97', prefix: 'supertrunks_', label: 'Super Trunks', fighterId: 43, cutscenePrefixes: ['SuperTrunks_', 'Trunks_'] },
    { type: 't98', prefix: 'android21_', label: 'Android 21', fighterId: 44, cutscenePrefixes: ['Android21_'] },
    { type: 't99', prefix: 'gokugt_', label: 'Goku GT', fighterId: 45, cutscenePrefixes: ['GokuGT_', 'GokuSsj4_'] },
  ];

  const baseByType = new Map(BASE_FIGHTERS.map(f => [f.type, f]));
  const baseById = new Map(BASE_FIGHTERS.map(f => [f.fighterId, f]));

  let rosterData = null;
  let rosterPromise = null;
  let rosterByFighterId = new Map();
  let paletteMap = {};
  const PRESETS = {};

  let selected = 'original';
  let activeProfile = null;
  let glLost = false;
  let blockedSince = 0;
  let lowTimescaleSince = 0;

  const sheetCache = new Map();
  const cutinCache = new Map();
  const facesetCache = new Map();
  const savedBehaviors = [];

  const sprite = cr.plugins_.Sprite.prototype.Instance.prototype;
  const drawGL = sprite.drawGL;
  const draw2d = sprite.draw;

  function cacheBust(url) {
    const v = typeof window !== 'undefined' ? window.ZLBuildId : '';
    if (!v) return url;
    return url + (url.includes('?') ? '&' : '?') + 'v=' + encodeURIComponent(String(v));
  }

  function clamp(val, min, max, fallback) {
    const n = Number(val);
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
  }

  function registerRoster(data) {
    if (!data || !Array.isArray(data.fighters)) return false;
    rosterData = data;
    paletteMap = data.palettes || {};
    rosterByFighterId = new Map();
    for (const k of Object.keys(PRESETS)) delete PRESETS[k];
    for (const f of data.fighters) {
      rosterByFighterId.set(f.fighterId, f);
      for (const form of (f.forms || [])) {
        PRESETS[form.id] = {
          id: form.id,
          name: form.name,
          ultName: form.ultName,
          baseLabel: f.label,
          archetype: f.archetype,
          type: f.type,
          types: [f.type],
          prefix: f.prefix,
          prefixes: [f.prefix],
          fighterId: f.fighterId,
          fighterIds: [f.fighterId],
          formIdx: form.formIdx,
          paletteMode: form.paletteMode,
          fx: form.fx,
          aura1: form.aura1,
          aura2: form.aura2,
          speed: form.speed,
          jump: form.jump,
          beamDmg: form.beamDmg,
          ultMult: form.ultMult,
          badge: form.accent,
          cutscenePrefixes: f.cutscenePrefixes || [],
          source: 'pixel-fx',
        };
      }
    }
    if (typeof window.dispatchEvent === 'function' && typeof Event === 'function') {
      try { window.dispatchEvent(new Event('zl-roster-ready')); } catch (_) {}
    }
    return true;
  }

  function loadRoster() {
    if (rosterPromise) return rosterPromise;
    if (typeof fetch !== 'function') return Promise.resolve(null);
    rosterPromise = fetch(cacheBust('mod-roster.json'))
      .then(r => (r.ok ? r.json() : null))
      .then(json => {
        if (json) registerRoster(json);
        return json;
      })
      .catch(() => null);
    return rosterPromise;
  }

  function getFormsForFighter(fighterId) {
    const fid = Number(fighterId);
    const base = baseById.get(fid);
    const rf = rosterByFighterId.get(fid);
    if (!base && !rf) return [];
    const out = [{
      id: 'original',
      fighterId: fid,
      formIdx: 0,
      name: (rf?.label || base?.label || 'Original') + ' (Base)',
      ultName: 'Original Ultimate',
      speed: 1,
      jump: 1,
      beamDmg: 1,
      ultMult: 1,
      accent: '#8dd0fa',
      portrait: cacheBust(`mod-portraits/${fid}-0.png`),
    }];
    if (rf && Array.isArray(rf.forms)) {
      for (const fm of rf.forms) {
        out.push(Object.assign({}, fm, { portrait: cacheBust(`mod-portraits/${fid}-${fm.formIdx}.png`) }));
      }
    }
    return out;
  }

  function normalizeProfile(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const base = baseByType.get(raw.type) || baseById.get(Number(raw.fighterId || 0));
    if (!base && !raw.prefix && !Array.isArray(raw.prefixes)) return null;
    const types = Array.isArray(raw.types) && raw.types.length ? raw.types.map(String) : [base ? base.type : String(raw.type)];
    const prefixes = Array.isArray(raw.prefixes) && raw.prefixes.length ? raw.prefixes.map(String) : [base ? base.prefix : String(raw.prefix)];
    const fighterIds = Array.isArray(raw.fighterIds) && raw.fighterIds.length
      ? raw.fighterIds.map(Number)
      : [Number(raw.fighterId || base?.fighterId || 0)];
    return {
      id: String(raw.id || 'custom').slice(0, 64),
      name: String(raw.name || base?.label || 'Modded Fighter').slice(0, 40),
      ultName: raw.ultName ? String(raw.ultName) : 'OVERDRIVE FINALE',
      archetype: raw.archetype ? String(raw.archetype) : '',
      baseLabel: raw.baseLabel ? String(raw.baseLabel) : (base?.label || ''),
      type: types[0],
      types,
      prefix: prefixes[0],
      prefixes,
      fighterId: fighterIds[0] || 0,
      fighterIds,
      formIdx: Number(raw.formIdx || 0),
      paletteMode: raw.paletteMode ? String(raw.paletteMode) : '',
      source: raw.source === 'pixel-fx' ? 'pixel-fx' : 'filter',
      cutscenePrefixes: Array.isArray(raw.cutscenePrefixes) && raw.cutscenePrefixes.length
        ? raw.cutscenePrefixes.map(String)
        : (base?.cutscenePrefixes || []),
      hue: clamp(raw.hue, -360, 360, 0),
      sat: clamp(raw.sat, 0, 250, 100),
      bright: clamp(raw.bright, 40, 180, 100),
      contrast: clamp(raw.contrast, 50, 180, 100),
      speed: clamp(raw.speed, 0.7, 1.8, 1),
      jump: clamp(raw.jump, 0.7, 1.6, 1),
      beamDmg: clamp(raw.beamDmg, 0.7, 2.0, 1),
      ultMult: clamp(raw.ultMult, 1.0, 2.2, 1),
      aura1: Array.isArray(raw.aura1) ? raw.aura1 : null,
      aura2: Array.isArray(raw.aura2) ? raw.aura2 : null,
      fx: raw.fx ? String(raw.fx) : '',
      badge: typeof raw.badge === 'string' ? raw.badge : '#6ef2ff',
    };
  }

  function paintCustomFilter(img, profile) {
    if (typeof document === 'undefined' || !document.createElement) return img;
    const w = img.naturalWidth || img.width || 0;
    const h = img.naturalHeight || img.height || 0;
    if (!(w > 0 && h > 0)) return img;
    try {
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      const ctx = c.getContext('2d');
      if (!ctx) return img;
      if ('filter' in ctx) {
        ctx.filter = `hue-rotate(${Math.round(profile.hue)}deg) saturate(${Math.round(profile.sat)}%) brightness(${Math.round(profile.bright)}%) contrast(${Math.round(profile.contrast)}%)`;
      }
      ctx.drawImage(img, 0, 0, w, h);
      return c;
    } catch (_) {
      return img;
    }
  }

  function evictOldest(map, maxSize, glwrap) {
    while (map.size >= maxSize) {
      const firstKey = map.keys().next().value;
      if (firstKey === undefined) break;
      const entry = map.get(firstKey);
      map.delete(firstKey);
      disposeEntry(entry, glwrap);
    }
  }

  function disposeEntry(entry, glwrap) {
    if (!entry) return;
    if (entry.texture && glwrap && !glLost) {
      try { glwrap.deleteTexture(entry.texture); } catch (_) {}
    }
    if (entry.source && entry.source !== entry.img && 'width' in entry.source) {
      try { entry.source.width = 0; entry.source.height = 0; } catch (_) {}
    }
  }

  function clearMap(map, glwrap) {
    for (const entry of map.values()) disposeEntry(entry, glwrap);
    map.clear();
  }

  function clearTextures() {
    const runtime = window.cr_getC2Runtime?.();
    clearMap(sheetCache, runtime?.glwrap);
    clearMap(cutinCache, runtime?.glwrap);
    clearMap(facesetCache, runtime?.glwrap);
    if (runtime) runtime.redraw = true;
  }

  function matchesType(profile, typeName) {
    return !!(profile && typeName && profile.types.includes(typeName));
  }

  function matchesCutsceneAnim(profile, animName) {
    if (!profile || !animName || !profile.cutscenePrefixes.length) return false;
    return profile.cutscenePrefixes.some(p => animName.startsWith(p));
  }

  function transformFrameImage(img, profile, isCutscene) {
    if (profile.source === 'pixel-fx' && profile.paletteMode && paletteMap[profile.paletteMode] && window.ZLPixelFX) {
      return window.ZLPixelFX.transformImage(img, paletteMap[profile.paletteMode], isCutscene);
    }
    return paintCustomFilter(img, profile);
  }

  function getModdedSheetEntry(instance) {
    const profile = activeProfile;
    const frame = instance?.curFrame;
    if (!profile || !frame || !frame.texture_file || !frame.texture_file.endsWith('.png')) return null;
    const layout = instance?.runtime?.running_layout?.name;
    const tname = instance?.type?.name;

    // 1) In-battle fighter sprites (both primary _jogador and shared secondary _inimigo sheets!).
    const isBattleFighter = layout === BATTLE_LAYOUT && matchesType(profile, tname);
    // 2) Character Select P1 big preview (t236, left side x < 542 only!).
    const isSelectPreview = layout === SELECT_LAYOUT && tname === 't236' && (typeof instance.x !== 'number' || instance.x < 542);
    if (!isBattleFighter && !isSelectPreview) return null;

    const srcImg = frame.texture_img;
    if (!srcImg || !(srcImg.naturalWidth || srcImg.width)) return null;
    const key = `${profile.id}:${frame.texture_file}`;
    let entry = sheetCache.get(key);
    if (entry?.ready) return entry;
    if (entry?.failed) return null;

    evictOldest(sheetCache, MAX_SHEET_CACHE, instance?.runtime?.glwrap);
    const out = transformFrameImage(srcImg, profile, false);
    entry = { img: srcImg, source: out, ready: true, texture: null, failed: false, standalone: false };
    sheetCache.set(key, entry);
    return entry;
  }

  // Real t267 Ultimate / Intro / Victory cutscene sub-rect transformer (zero 2048x2048 offscreen OOM!).
  function getModdedCutsceneEntry(instance) {
    const profile = activeProfile;
    const frame = instance?.curFrame;
    if (!profile || !frame || !frame.texture_img) return null;
    if (instance?.type?.name !== 't267') return null;
    if (instance?.runtime?.running_layout?.name !== BATTLE_LAYOUT) return null;
    const animName = instance?.cur_animation?.name || '';
    if (!matchesCutsceneAnim(profile, animName)) return null;
    const srcImg = frame.texture_img;
    if (!(srcImg.naturalWidth || srcImg.width)) return null;

    const sx = frame.offx || 0;
    const sy = frame.offy || 0;
    const sw = frame.width || srcImg.naturalWidth || srcImg.width;
    const sh = frame.height || srcImg.naturalHeight || srcImg.height;
    // Guard against absurdly huge full-atlas frames; only sub-rect transforms stay ultra-fast and safe.
    if (sw <= 0 || sh <= 0 || sw > 1280 || sh > 1024) return null;

    const key = `${profile.id}:${frame.texture_file}:${sx},${sy},${sw},${sh}`;
    let entry = cutinCache.get(key);
    if (entry?.ready) return entry;
    if (entry?.failed) return null;

    evictOldest(cutinCache, MAX_CUTIN_CACHE, instance?.runtime?.glwrap);
    const pal = paletteMap[profile.paletteMode];
    const out = (profile.source === 'pixel-fx' && pal && window.ZLPixelFX)
      ? window.ZLPixelFX.transformSubRect(srcImg, pal, sx, sy, sw, sh, true)
      : (window.ZLPixelFX?.transformSubRect ? null : paintCustomFilter(srcImg, profile));
    if (!out) return null;
    entry = { img: srcImg, source: out, ready: true, texture: null, failed: false, standalone: true, width: sw, height: sh };
    cutinCache.set(key, entry);
    return entry;
  }

  // Real in-battle HUD health-bar faceset swap (t247, player left side only).
  function getModdedFacesetEntry(instance) {
    const profile = activeProfile;
    if (!profile || !profile.formIdx || profile.formIdx <= 0 || instance?.type?.name !== 't247') return null;
    if (instance?.runtime?.running_layout?.name !== BATTLE_LAYOUT) return null;
    if (typeof instance.x === 'number' && instance.x >= 542) return null;
    const cf = instance.cur_frame;
    if (!profile.fighterIds.some(fid => fid > 0 && cf === fid - 1)) return null;

    let entry = facesetCache.get(profile.id);
    if (entry?.failed) return null;
    if (!entry) {
      const img = new Image();
      const url = cacheBust(`mod-portraits/${profile.fighterId}-${profile.formIdx}.png`);
      entry = { img, source: img, ready: false, texture: null, failed: false, standalone: true, url };
      facesetCache.set(profile.id, entry);
      img.onload = () => {
        if (activeProfile !== profile || entry.failed) return;
        entry.ready = true;
        if (instance.runtime) instance.runtime.redraw = true;
      };
      img.onerror = () => { entry.failed = true; };
      img.src = url;
    }
    return entry.ready ? entry : null;
  }

  function resolveEntry(instance) {
    return getModdedSheetEntry(instance) || getModdedCutsceneEntry(instance) || getModdedFacesetEntry(instance);
  }

  function makeStandaloneFrame(oldFrame, entry) {
    const src = entry.source || entry.img;
    return Object.assign({}, oldFrame, {
      spritesheeted: false,
      offx: 0,
      offy: 0,
      width: entry.width || (src && (src.naturalWidth || src.width)) || oldFrame.width || 64,
      height: entry.height || (src && (src.naturalHeight || src.height)) || oldFrame.height || 64,
      texture_file: entry.url || oldFrame.texture_file,
      texture_img: src,
    });
  }

  sprite.drawGL = function (glw) {
    if (glLost || !glw || !this?.curFrame || !this?.runtime) return drawGL.call(this, glw);
    const entry = resolveEntry(this);
    if (!entry) return drawGL.call(this, glw);
    if (!entry.texture) {
      try {
        entry.texture = glw.loadTexture(entry.source || entry.img, false, this.runtime.linearSampling, this.curFrame.pixelformat);
      } catch (err) {
        entry.failed = true;
        console.warn('Mod sprite WebGL upload failed, using base texture:', err);
        return drawGL.call(this, glw);
      }
      if (!entry.texture) return drawGL.call(this, glw);
    }
    const oldTex = this.curWebGLTexture;
    const oldFrame = this.curFrame;
    this.curWebGLTexture = entry.texture;
    if (entry.standalone) this.curFrame = makeStandaloneFrame(oldFrame, entry);
    try { return drawGL.call(this, glw); }
    finally {
      this.curWebGLTexture = oldTex;
      if (entry.standalone) this.curFrame = oldFrame;
    }
  };

  sprite.draw = function (ctx) {
    if (!ctx || !this?.curFrame || !this?.runtime) return draw2d.call(this, ctx);
    const entry = resolveEntry(this);
    if (!entry) return draw2d.call(this, ctx);
    if (entry.standalone) {
      const oldFrame = this.curFrame;
      this.curFrame = makeStandaloneFrame(oldFrame, entry);
      try { return draw2d.call(this, ctx); }
      finally { this.curFrame = oldFrame; }
    }
    const old = this.curFrame.texture_img;
    this.curFrame.texture_img = entry.source || entry.img;
    try { return draw2d.call(this, ctx); }
    finally { this.curFrame.texture_img = old; }
  };

  function restoreBehaviors() {
    while (savedBehaviors.length) {
      const { beh, saved } = savedBehaviors.pop();
      if (saved.maxspeed !== undefined) beh.maxspeed = saved.maxspeed;
      if (saved.acc !== undefined) beh.acc = saved.acc;
      if (saved.dec !== undefined) beh.dec = saved.dec;
      if (saved.jumpstrength !== undefined) beh.jumpstrength = saved.jumpstrength;
    }
  }

  function updateBadge(show, profile) {
    if (typeof document === 'undefined' || !document.createElement || !document.body) return;
    let badge = document.getElementById('zl-mod-badge');
    if (!show || !profile) {
      if (badge) badge.hidden = true;
      return;
    }
    if (!badge) {
      badge = document.createElement('div');
      badge.id = 'zl-mod-badge';
      badge.setAttribute('aria-live', 'polite');
      badge.style.cssText = 'position:fixed;top:6px;left:50%;transform:translateX(-50%);z-index:4;pointer-events:none;display:inline-flex;align-items:center;gap:7px;background:rgba(10,18,32,0.88);border:1px solid #6ef2ff;border-radius:999px;padding:3px 13px;font:700 11px system-ui,sans-serif;letter-spacing:.03em;color:#eef4ff;white-space:nowrap;backdrop-filter:blur(5px);box-shadow:0 4px 16px rgba(0,0,0,0.48)';
      document.body.appendChild(badge);
    }
    while (badge.firstChild) badge.removeChild(badge.firstChild);
    const label = document.createElement('span');
    const extras = [];
    if (profile.ultName) extras.push(profile.ultName);
    if (profile.speed !== 1) extras.push(`${profile.speed.toFixed(2)}× SPD`);
    extras.push('by ndx');
    label.textContent = `${profile.name} · ${extras.join(' · ')}`;
    badge.appendChild(label);
    badge.style.borderColor = profile.badge || '#6ef2ff';
    badge.hidden = false;
  }

  function runWatchdog(runtime) {
    if (!runtime) return;
    const vars = runtime.all_global_vars;
    const getVar = n => (Array.isArray(vars) ? vars.find(v => v && v.name === n) : null);
    const jog = getVar('Jogador');
    if (jog && typeof jog.data === 'number' && jog.data > 45) {
      jog.data = (activeProfile?.fighterId >= 1 && activeProfile.fighterId <= 45) ? activeProfile.fighterId : 1;
    }
    if (runtime.running_layout?.name !== BATTLE_LAYOUT) {
      blockedSince = 0;
      lowTimescaleSince = 0;
      return;
    }
    const now = Date.now();
    const inIntro = Number(getVar('INTRO_DOS_PERSONAGENS')?.data || 0) === 1;
    const inWin = Number(getVar('INTRO_DE_VITORIA_DOS_PERSONAGENS')?.data || 0) === 1;
    if (typeof runtime.timescale === 'number' && runtime.timescale < 0.9 && !inIntro && !inWin) {
      if (!lowTimescaleSince) lowTimescaleSince = now;
      else if (now - lowTimescaleSince > 1500) { runtime.timescale = 1; lowTimescaleSince = 0; }
    } else {
      lowTimescaleSince = 0;
    }
    const lock = getVar('BLOQUEAR_CONTROLES');
    if (lock && lock.data === 1 && !inIntro && !inWin) {
      if (!blockedSince) blockedSince = now;
      else if (now - blockedSince > 5500) { lock.data = 0; blockedSince = 0; }
    } else {
      blockedSince = 0;
    }
  }

  function applyStatsAndBadge() {
    restoreBehaviors();
    const runtime = window.cr_getC2Runtime?.();
    runWatchdog(runtime);
    const profile = activeProfile;
    if (!runtime || !profile || runtime.running_layout?.name !== BATTLE_LAYOUT) {
      updateBadge(false);
      return;
    }
    const spriteInst = runtime.types_by_index?.find(t => t.name === 't403')?.instances?.[0];
    if (!spriteInst || !matchesType(profile, spriteInst.type?.name)) {
      updateBadge(false);
      return;
    }
    updateBadge(true, profile);
    if (window.ZLModMovesets) return;
    if (profile.speed === 1 && profile.jump === 1) return;
    const hitbox = runtime.types_by_index?.find(t => t.name === 't384')?.instances?.[0];
    const behaviors = hitbox?.behavior_insts;
    if (!Array.isArray(behaviors)) return;
    for (const beh of behaviors) {
      if (!beh || typeof beh !== 'object') continue;
      const saved = {};
      if (typeof beh.maxspeed === 'number' && Number.isFinite(beh.maxspeed)) { saved.maxspeed = beh.maxspeed; beh.maxspeed *= profile.speed; }
      if (typeof beh.acc === 'number' && Number.isFinite(beh.acc)) { saved.acc = beh.acc; beh.acc *= profile.speed; }
      if (typeof beh.dec === 'number' && Number.isFinite(beh.dec)) { saved.dec = beh.dec; beh.dec *= profile.speed; }
      if (typeof beh.jumpstrength === 'number' && Number.isFinite(beh.jumpstrength)) { saved.jumpstrength = beh.jumpstrength; beh.jumpstrength *= profile.jump; }
      if (Object.keys(saved).length) savedBehaviors.push({ beh, saved });
    }
  }

  function applySelection(nextId, profile) {
    const changed = selected !== nextId || activeProfile?.type !== profile?.type ||
      activeProfile?.formIdx !== profile?.formIdx || activeProfile?.paletteMode !== profile?.paletteMode ||
      activeProfile?.hue !== profile?.hue || activeProfile?.sat !== profile?.sat ||
      activeProfile?.bright !== profile?.bright || activeProfile?.name !== profile?.name;
    if (changed) {
      clearTextures();
      selected = nextId;
      activeProfile = profile;
      applyStatsAndBadge();
    }
    return selected;
  }

  window.ZLFanSkins = {
    BASE_FIGHTERS,
    PRESETS,
    registerRoster,
    loadRoster,
    getRoster: () => rosterData,
    getFormsForFighter,
    setForm(fighterId, formIdx) {
      const fid = Number(fighterId);
      const idx = Number(formIdx);
      if (!(fid >= 1 && fid <= 45) || !(idx >= 1 && idx <= 3)) {
        return applySelection('original', null);
      }
      const key = `f${fid}-m${idx}`;
      const preset = PRESETS[key];
      if (!preset) return applySelection('original', null);
      return applySelection(key, normalizeProfile(preset));
    },
    set(name) {
      const preset = PRESETS[name];
      if (!preset) return applySelection('original', null);
      return applySelection(preset.id, normalizeProfile(preset));
    },
    setProfile(raw) {
      const profile = normalizeProfile(raw);
      if (!profile) return applySelection('original', null);
      return applySelection(profile.id, profile);
    },
    matchesCutsceneAnim(animName) { return matchesCutsceneAnim(activeProfile, animName); },
    clearTextures,
    runWatchdog,
    status() {
      return {
        selected,
        profile: activeProfile,
        textures: [...sheetCache.entries()].map(([name, e]) => ({ name, ready: e.ready, uploaded: !!e.texture, failed: e.failed })),
        cutinTextures: cutinCache.size,
        facesetTextures: facesetCache.size,
        glLost,
      };
    },
  };

  loadRoster();
  if (typeof setInterval === 'function') setInterval(() => { try { applyStatsAndBadge(); } catch (_) {} }, 500);
  const canvasEl = document.getElementById('c2canvas');
  canvasEl?.addEventListener?.('webglcontextlost', () => {
    glLost = true;
    for (const entry of sheetCache.values()) entry.texture = null;
    for (const entry of cutinCache.values()) entry.texture = null;
    for (const entry of facesetCache.values()) entry.texture = null;
  });
  canvasEl?.addEventListener?.('webglcontextrestored', () => {
    glLost = false;
    const runtime = window.cr_getC2Runtime?.();
    if (runtime) runtime.redraw = true;
  });
})();

/* Player-only native renderer mod for Z Legends 3:
   1. Swaps real baked pixel-art fighter sprite sheets (fan-sprites/) in WebGL & Canvas 2D.
   2. Recolors the game's real native t267 Intro & Victory cutscene animations (no overlay canvas!).
   3. Swaps the player's real in-battle HUD faceset portrait (t247, left side only) to mod-portraits/.
   4. Supports custom CSS-filter fighters across all 45 base movesets + silent anti-softlock watchdog. */
(() => {
  'use strict';
  const BATTLE_LAYOUT = 'Cena De Luta';
  const BASE_FIGHTERS = [
    { type: 't55', prefix: 'gokuui_', label: 'Goku Ultra Instinct', fighterId: 1 },
    { type: 't56', prefix: 'gogetassjblue_', label: 'Gogeta Blue', fighterId: 2 },
    { type: 't57', prefix: 'vegettossjblue_', label: 'Vegito Blue', fighterId: 3 },
    { type: 't58', prefix: 'vegetasagasaiyan_', label: 'Vegeta (Saiyan Saga)', fighterId: 11 },
    { type: 't59', prefix: 'moro73_', label: 'Moro 73', fighterId: 5 },
    { type: 't60', prefix: 'gogetassj4_', label: 'Gogeta SSJ4', fighterId: 4 },
    { type: 't61', prefix: 'kefla_', label: 'Kefla', fighterId: 10 },
    { type: 't62', prefix: 'hitto_', label: 'Hit', fighterId: 12 },
    { type: 't63', prefix: 'gohanssj2_', label: 'Gohan SSJ2', fighterId: 6 },
    { type: 't64', prefix: 'raditz_', label: 'Raditz', fighterId: 7 },
    { type: 't65', prefix: 'bardockssj_', label: 'Bardock SSJ', fighterId: 14 },
    { type: 't66', prefix: 'tienshihan_', label: 'Tien', fighterId: 8 },
    { type: 't67', prefix: 'bardock_', label: 'Bardock', fighterId: 13 },
    { type: 't68', prefix: 'gohanbeast_', label: 'Gohan Beast', fighterId: 15 },
    { type: 't69', prefix: 'brolyz_', label: 'Broly Z', fighterId: 9 },
    { type: 't70', prefix: 'brolyikari_', label: 'Broly Ikari', fighterId: 16 },
    { type: 't71', prefix: 'gokubase_', label: 'Goku Base', fighterId: 17 },
    { type: 't72', prefix: 'gokussj_', label: 'Goku SSJ', fighterId: 18 },
    { type: 't73', prefix: 'gokublackrose_', label: 'Goku Black Rosé', fighterId: 19 },
    { type: 't74', prefix: 'miraitrunks_', label: 'Future Trunks', fighterId: 20 },
    { type: 't75', prefix: 'zamasufusion_', label: 'Fused Zamasu', fighterId: 21 },
    { type: 't76', prefix: 'jiren_', label: 'Jiren', fighterId: 22 },
    { type: 't77', prefix: 'superbaby2_', label: 'Super Baby 2', fighterId: 23 },
    { type: 't78', prefix: 'janemba_', label: 'Janemba', fighterId: 24 },
    { type: 't79', prefix: 'vegetassj_', label: 'Vegeta SSJ', fighterId: 26 },
    { type: 't80', prefix: 'vegetaegosuperior_', label: 'Vegeta Ultra Ego', fighterId: 34 },
    { type: 't81', prefix: 'nappa_', label: 'Nappa', fighterId: 25 },
    { type: 't82', prefix: 'android18_', label: 'Android 18', fighterId: 29 },
    { type: 't83', prefix: 'miraigohan_', label: 'Future Gohan', fighterId: 27 },
    { type: 't84', prefix: 'piccolo_', label: 'Piccolo', fighterId: 28 },
    { type: 't85', prefix: 'android17_', label: 'Android 17', fighterId: 31 },
    { type: 't86', prefix: 'bills_', label: 'Beerus', fighterId: 30 },
    { type: 't87', prefix: 'kidbuu_', label: 'Kid Buu', fighterId: 33 },
    { type: 't88', prefix: 'cell_', label: 'Cell', fighterId: 32 },
    { type: 't89', prefix: 'freeza_', label: 'Frieza', fighterId: 35 },
    { type: 't90', prefix: 'gokublue_', label: 'Goku Blue', fighterId: 36 },
    { type: 't91', prefix: 'ginyu_', label: 'Ginyu', fighterId: 37 },
    { type: 't92', prefix: 'gohanultimate_', label: 'Ultimate Gohan', fighterId: 39 },
    { type: 't93', prefix: 'majinbuu_', label: 'Majin Buu', fighterId: 38 },
    { type: 't94', prefix: 'vegetabase_', label: 'Vegeta Base', fighterId: 40 },
    { type: 't95', prefix: 'cooler_', label: 'Cooler', fighterId: 41 },
    { type: 't96', prefix: 'krillin_', label: 'Krillin', fighterId: 42 },
    { type: 't97', prefix: 'supertrunks_', label: 'Super Trunks', fighterId: 43 },
    { type: 't98', prefix: 'android21_', label: 'Android 21', fighterId: 44 },
    { type: 't99', prefix: 'gokugt_', label: 'Goku GT', fighterId: 45 }
  ];
  const baseByType = new Map(BASE_FIGHTERS.map(f => [f.type, f]));

  const PRESETS = {
    gogito: {
      id: 'gogito', name: 'GOGITO', baseLabel: 'Gogeta Blue or Vegito Blue',
      type: 't56', types: ['t56', 't57'], prefix: 'gogetassjblue_', prefixes: ['gogetassjblue_', 'vegettossjblue_'],
      fighterId: 2, fighterIds: [2, 3], source: 'fan-sprites/gogito', speed: 1.40, jump: 1.18, badge: '#6ef2ff',
      cutscenePrefixes: ['GogetaBlue_', 'VegettoBlue_', 'Gogeta_'],
      t267Filter: 'hue-rotate(28deg) saturate(1.55) brightness(1.08) contrast(1.12)'
    },
    lol: {
      id: 'lol', name: 'Lol', baseLabel: 'Vegito Blue',
      type: 't57', prefix: 'vegettossjblue_', fighterId: 3, source: 'fan-sprites', speed: 1, jump: 1,
      cutscenePrefixes: ['VegettoBlue_'],
      t267Filter: 'hue-rotate(65deg) saturate(1.35) brightness(1.02)'
    },
    ndx: {
      id: 'ndx', name: 'Ndx', baseLabel: 'Gogeta Blue',
      type: 't56', prefix: 'gogetassjblue_', fighterId: 2, source: 'fan-sprites', speed: 1, jump: 1,
      cutscenePrefixes: ['GogetaBlue_'],
      t267Filter: 'hue-rotate(65deg) saturate(1.35) brightness(1.02)'
    },
    'ue-vegito': {
      id: 'ue-vegito', name: 'Ultra Ego Vegito', baseLabel: 'Vegito Blue',
      type: 't57', prefix: 'vegettossjblue_', fighterId: 3, source: 'fan-sprites/ue-vegito', speed: 1.18, jump: 1.08, badge: '#c06bff',
      cutscenePrefixes: ['VegettoBlue_'],
      t267Filter: 'hue-rotate(80deg) saturate(1.70) brightness(0.95) contrast(1.16)'
    },
    'ue-gogeta': {
      id: 'ue-gogeta', name: 'Ultra Ego Gogeta', baseLabel: 'Gogeta Blue',
      type: 't56', prefix: 'gogetassjblue_', fighterId: 2, source: 'fan-sprites/ue-gogeta', speed: 1.22, jump: 1.10, badge: '#b85cff',
      cutscenePrefixes: ['GogetaBlue_'],
      t267Filter: 'hue-rotate(86deg) saturate(1.75) brightness(0.94) contrast(1.18)'
    },
    'black-frieza': {
      id: 'black-frieza', name: 'Black Frieza', baseLabel: 'Frieza',
      type: 't89', prefix: 'freeza_', fighterId: 35, source: 'fan-sprites/black-frieza', speed: 1.28, jump: 1.14, badge: '#a389ff',
      cutscenePrefixes: ['Freeza_'],
      t267Filter: 'grayscale(0.35) brightness(0.42) contrast(1.65) hue-rotate(42deg) saturate(1.2)'
    },
    'golden-cooler': {
      id: 'golden-cooler', name: 'Golden Cooler', baseLabel: 'Cooler',
      type: 't95', prefix: 'cooler_', fighterId: 41, source: 'fan-sprites/golden-cooler', speed: 1.16, jump: 1.06, badge: '#ffd24d',
      cutscenePrefixes: ['Cooler_'],
      t267Filter: 'sepia(0.92) hue-rotate(8deg) saturate(3.1) brightness(1.12) contrast(1.18)'
    },
    'shadow-ui-goku': {
      id: 'shadow-ui-goku', name: 'Shadow UI Goku', baseLabel: 'Goku Ultra Instinct',
      type: 't55', prefix: 'gokuui_', fighterId: 1, source: 'fan-sprites/shadow-ui-goku', speed: 1.32, jump: 1.16, badge: '#99b8ff',
      cutscenePrefixes: ['GokuUi_', 'GokuMUI_', 'GokuBlue_'],
      t267Filter: 'hue-rotate(180deg) saturate(1.25) brightness(0.84) contrast(1.25)'
    },
    'ssj5-goku': {
      id: 'ssj5-goku', name: 'SSJ5 Goku', baseLabel: 'Goku GT',
      type: 't99', prefix: 'gokugt_', fighterId: 45, source: 'fan-sprites/ssj5-goku', speed: 1.24, jump: 1.12, badge: '#e8edf7',
      cutscenePrefixes: ['GokuGT_', 'GokuSsj4_'],
      t267Filter: 'grayscale(0.88) brightness(1.20) contrast(1.16)'
    },
    'broly-ssj4-berserk': {
      id: 'broly-ssj4-berserk', name: 'Broly Berserk', baseLabel: 'Broly Z',
      type: 't69', prefix: 'brolyz_', fighterId: 9, source: 'fan-sprites/broly-ssj4-berserk', speed: 1.14, jump: 1.10, badge: '#ff5252',
      cutscenePrefixes: ['BrolyZ_', 'Broly_'],
      t267Filter: 'hue-rotate(-112deg) saturate(1.85) brightness(0.96) contrast(1.20)'
    },
    'xeno-goku-black': {
      id: 'xeno-goku-black', name: 'Xeno Goku Black', baseLabel: 'Goku Black Rosé',
      type: 't73', prefix: 'gokublackrose_', fighterId: 19, source: 'fan-sprites/xeno-goku-black', speed: 1.26, jump: 1.12, badge: '#ff6ec7',
      cutscenePrefixes: ['GokuBlackRose_', 'GokuBlack_'],
      t267Filter: 'hue-rotate(-24deg) saturate(1.65) brightness(0.88) contrast(1.22)'
    },
    'gohan-beast-max': {
      id: 'gohan-beast-max', name: 'Gohan Beast Max', baseLabel: 'Gohan Beast',
      type: 't68', prefix: 'gohanbeast_', fighterId: 15, source: 'fan-sprites/gohan-beast-max', speed: 1.25, jump: 1.14, badge: '#ff7a7a',
      cutscenePrefixes: ['GohanBeast_', 'GohanMistico_'],
      t267Filter: 'hue-rotate(-18deg) saturate(1.45) brightness(1.06) contrast(1.18)'
    },
    'kaioken-100': {
      id: 'kaioken-100', name: 'Kaioken ×100 Goku', baseLabel: 'Goku SSJ',
      type: 't72', prefix: 'gokussj_', fighterId: 18, source: 'fan-sprites/kaioken-100', speed: 1.35, jump: 1.16, badge: '#ff3b3b',
      cutscenePrefixes: ['GokuSsj_', 'GokuBlue_'],
      t267Filter: 'hue-rotate(-48deg) saturate(2.1) brightness(1.02) contrast(1.22)'
    },
    'void-jiren': {
      id: 'void-jiren', name: 'Void Jiren', baseLabel: 'Jiren',
      type: 't76', prefix: 'jiren_', fighterId: 22, source: 'fan-sprites/void-jiren', speed: 1.18, jump: 1.12, badge: '#ff6b6b',
      cutscenePrefixes: ['Jiren_'],
      t267Filter: 'hue-rotate(-68deg) saturate(1.25) brightness(0.76) contrast(1.28)'
    },
    'shadow-trunks': {
      id: 'shadow-trunks', name: 'Shadow Trunks', baseLabel: 'Future Trunks',
      type: 't74', prefix: 'miraitrunks_', fighterId: 20, source: 'fan-sprites/shadow-trunks', speed: 1.28, jump: 1.14, badge: '#54e6ff',
      cutscenePrefixes: ['MiraiTrunks_', 'Trunks_'],
      t267Filter: 'hue-rotate(138deg) saturate(1.55) brightness(0.92) contrast(1.16)'
    }
  };

  let selected = 'original';
  let activeProfile = null;
  let blockedSince = 0;
  let lowTimescaleSince = 0;
  const cache = new Map();
  const t267Cache = new Map();
  const facesetCache = new Map();
  const savedBehaviors = [];

  const sprite = cr.plugins_.Sprite.prototype.Instance.prototype;
  const drawGL = sprite.drawGL;
  const draw2d = sprite.draw;

  function clamp(val, min, max, fallback) {
    const n = Number(val);
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
  }

  function isStaticSource(src) {
    return typeof src === 'string' && (src === 'fan-sprites' || /^fan-sprites\/[a-z0-9-]+$/.test(src));
  }

  function normalizeProfile(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const base = baseByType.get(raw.type);
    if (!base && !raw.prefix && !Array.isArray(raw.prefixes)) return null;
    const types = Array.isArray(raw.types) && raw.types.length ? raw.types.map(String) : [base ? base.type : String(raw.type)];
    const prefixes = Array.isArray(raw.prefixes) && raw.prefixes.length ? raw.prefixes.map(String) : [base ? base.prefix : String(raw.prefix)];
    const source = isStaticSource(raw.source) ? raw.source : 'filter';
    const fighterIds = Array.isArray(raw.fighterIds) && raw.fighterIds.length
      ? raw.fighterIds.map(Number)
      : [Number(raw.fighterId || base?.fighterId || 0)];
    return {
      id: String(raw.id || 'custom').slice(0, 64),
      name: String(raw.name || base?.label || 'Custom Fighter').slice(0, 40),
      baseLabel: raw.baseLabel ? String(raw.baseLabel) : (base?.label || ''),
      type: types[0],
      types,
      prefix: prefixes[0],
      prefixes,
      fighterId: fighterIds[0] || 0,
      fighterIds,
      source,
      cutscenePrefixes: Array.isArray(raw.cutscenePrefixes) ? raw.cutscenePrefixes.map(String) : [],
      t267Filter: typeof raw.t267Filter === 'string' ? raw.t267Filter : '',
      hue: clamp(raw.hue, -360, 360, 0),
      sat: clamp(raw.sat, 0, 250, 100),
      bright: clamp(raw.bright, 40, 180, 100),
      contrast: clamp(raw.contrast, 50, 180, 100),
      speed: clamp(raw.speed, 0.7, 1.8, 1),
      jump: clamp(raw.jump, 0.7, 1.6, 1),
      badge: typeof raw.badge === 'string' ? raw.badge : '#8dd0fa'
    };
  }

  function matchesType(profile, typeName) {
    return !!(profile && typeName && profile.types.includes(typeName));
  }

  function matchingFilename(profile, textureFile) {
    if (!profile || !textureFile || !textureFile.endsWith('.png')) return null;
    for (const prefix of profile.prefixes) {
      if (prefix && textureFile.startsWith('images/' + prefix)) {
        return textureFile.slice('images/'.length);
      }
    }
    return null;
  }

  function filterString(profile) {
    return `hue-rotate(${Math.round(profile.hue)}deg) saturate(${Math.round(profile.sat)}%) brightness(${Math.round(profile.bright)}%) contrast(${Math.round(profile.contrast)}%)`;
  }

  function effectiveCutsceneFilter(profile) {
    if (!profile) return '';
    if (profile.t267Filter) return profile.t267Filter;
    if (profile.source === 'filter' && (profile.hue !== 0 || profile.sat !== 100 || profile.bright !== 100 || profile.contrast !== 100)) {
      return filterString(profile);
    }
    return '';
  }

  function needsVisualSwap(profile) {
    if (!profile) return false;
    if (isStaticSource(profile.source)) return true;
    return profile.hue !== 0 || profile.sat !== 100 || profile.bright !== 100 || profile.contrast !== 100;
  }

  function match(instance) {
    const profile = activeProfile;
    const frame = instance.curFrame;
    if (!profile || !needsVisualSwap(profile) ||
        instance.runtime.running_layout?.name !== BATTLE_LAYOUT ||
        !matchesType(profile, instance.type.name) || !frame) return null;
    return matchingFilename(profile, frame.texture_file);
  }

  function paintFiltered(img, filterCss) {
    if (typeof document === 'undefined' || !document.createElement) return img;
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    if (!(w > 0 && h > 0)) return img;
    try {
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return img;
      if ('filter' in ctx) ctx.filter = filterCss;
      ctx.drawImage(img, 0, 0, w, h);
      return canvas;
    } catch (_) {
      return img;
    }
  }

  function getModdedSprite(instance) {
    const name = match(instance);
    if (!name) return null;
    const profile = activeProfile;
    let entry = cache.get(name);
    if (entry?.failed) return null;
    if (!entry) {
      const img = new Image();
      entry = { img, source: img, ready: false, texture: null, failed: false };
      cache.set(name, entry);
      img.onload = () => {
        if (activeProfile !== profile || entry.failed) return;
        entry.source = profile.source === 'filter' ? paintFiltered(img, filterString(profile)) : img;
        entry.ready = true;
        instance.runtime.redraw = true;
      };
      img.onerror = () => {
        entry.failed = true;
        console.error('Could not load modded fighter sprite:', name);
      };
      const folder = isStaticSource(profile.source) ? profile.source + '/' : 'images/';
      img.src = folder + name;
    }
    return entry.ready ? entry : null;
  }

  function matchesCutsceneAnim(profile, animName) {
    if (!profile || !animName || !profile.cutscenePrefixes.length) return false;
    return profile.cutscenePrefixes.some(pref => animName.startsWith(pref));
  }

  // Real-time GPU-filtered recolor for Construct 2's native t267 Intro & Victory cutscene sheets (zero HTML overlays).
  function getRecoloredT267(instance) {
    const profile = activeProfile;
    if (!profile || instance.type?.name !== 't267') return null;
    if (instance.runtime?.running_layout?.name !== BATTLE_LAYOUT) return null;
    const filter = effectiveCutsceneFilter(profile);
    if (!filter) return null;
    const animName = String(instance.cur_animation?.name || '');
    if (!matchesCutsceneAnim(profile, animName)) return null;
    const frame = instance.curFrame;
    const srcImg = frame?.texture_img;
    if (!frame || !srcImg || srcImg.complete === false || !(srcImg.naturalWidth || srcImg.width)) return null;
    const key = `${profile.id}|${frame.texture_file}`;
    let entry = t267Cache.get(key);
    if (entry?.failed) return null;
    if (!entry) {
      if (typeof document === 'undefined' || !document.createElement) return null;
      const canvas = document.createElement('canvas');
      canvas.width = srcImg.naturalWidth || srcImg.width;
      canvas.height = srcImg.naturalHeight || srcImg.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      try {
        if ('filter' in ctx) ctx.filter = filter;
        ctx.drawImage(srcImg, 0, 0, canvas.width, canvas.height);
      } catch (_) {
        canvas.width = 0;
        canvas.height = 0;
        return null;
      }
      if (t267Cache.size >= 2) {
        const oldestKey = t267Cache.keys().next().value;
        const old = t267Cache.get(oldestKey);
        if (old?.texture && instance.runtime?.glwrap) instance.runtime.glwrap.deleteTexture(old.texture);
        if (old?.source && 'width' in old.source) { old.source.width = 0; old.source.height = 0; }
        t267Cache.delete(oldestKey);
      }
      entry = { source: canvas, img: canvas, ready: true, texture: null, failed: false };
      t267Cache.set(key, entry);
    }
    return entry;
  }

  // Real in-battle HUD health-bar faceset swap (t247, player left side only).
  function getModdedFaceset(instance) {
    const profile = activeProfile;
    if (!profile || !isStaticSource(profile.source) || instance.type?.name !== 't247') return null;
    if (instance.runtime?.running_layout?.name !== BATTLE_LAYOUT) return null;
    // Left half of the 1084x580 HUD belongs to Player 1; never touch CPU facesets on the right.
    if (typeof instance.x === 'number' && instance.x >= 542) return null;
    const cf = instance.cur_frame;
    const matchesBase = profile.fighterIds.some(fid => fid > 0 && cf === fid - 1);
    if (!matchesBase) return null;
    let entry = facesetCache.get(profile.id);
    if (entry?.failed) return null;
    if (!entry) {
      const img = new Image();
      entry = { img, source: img, ready: false, texture: null, failed: false };
      facesetCache.set(profile.id, entry);
      img.onload = () => {
        if (activeProfile !== profile || entry.failed) return;
        entry.ready = true;
        instance.runtime.redraw = true;
      };
      img.onerror = () => { entry.failed = true; };
      img.src = `mod-portraits/${profile.id}.png`;
    }
    return entry.ready ? entry : null;
  }

  function resolveEntry(instance) {
    return getModdedSprite(instance) || getRecoloredT267(instance) || getModdedFaceset(instance);
  }

  sprite.drawGL = function (glw) {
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
    const old = this.curWebGLTexture;
    this.curWebGLTexture = entry.texture;
    try { return drawGL.call(this, glw); }
    finally { this.curWebGLTexture = old; }
  };

  sprite.draw = function (ctx) {
    const entry = resolveEntry(this);
    if (!entry) return draw2d.call(this, ctx);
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
      badge.style.cssText = 'position:fixed;top:6px;left:50%;transform:translateX(-50%);z-index:4;pointer-events:none;display:inline-flex;align-items:center;gap:7px;background:rgba(10,18,32,0.86);border:1px solid rgba(180,217,242,0.45);border-radius:999px;padding:3px 12px;font:700 11px system-ui,sans-serif;letter-spacing:.04em;color:#eef4ff;white-space:nowrap;backdrop-filter:blur(5px);box-shadow:0 4px 16px rgba(0,0,0,0.45)';
      document.body.appendChild(badge);
    }
    while (badge.firstChild) badge.removeChild(badge.firstChild);
    const label = document.createElement('span');
    const stats = [];
    if (profile.speed !== 1) stats.push(`${profile.speed.toFixed(2)}× SPD`);
    if (profile.jump !== 1) stats.push(`${profile.jump.toFixed(2)}× JMP`);
    label.textContent = stats.length ? `${profile.name} · ${stats.join(' · ')}` : profile.name;
    badge.appendChild(label);
    badge.style.borderColor = profile.badge || '#8dd0fa';
    badge.hidden = false;
  }

  // Tiny silent watchdog: clamps illegal Jogador 46..60 IDs and recovers stuck timescale/control locks.
  function runWatchdog(runtime) {
    if (!runtime) return;
    const vars = runtime.all_global_vars;
    const getVar = n => Array.isArray(vars) ? vars.find(v => v && v.name === n) : null;
    const jog = getVar('Jogador');
    if (jog && typeof jog.data === 'number' && jog.data >= 46 && jog.data <= 60) {
      const modOrder = window.ZLInGameSelect?.MOD_ORDER;
      const modId = Array.isArray(modOrder) ? modOrder[jog.data - 46] : '';
      const mapped = modId ? PRESETS[modId]?.fighterId : 2;
      jog.data = (typeof mapped === 'number' && mapped >= 1 && mapped <= 45) ? mapped : 2;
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

  function clearMap(map, glwrap) {
    for (const entry of map.values()) {
      if (entry.texture && glwrap) glwrap.deleteTexture(entry.texture);
      if (entry.source && entry.source !== entry.img && 'width' in entry.source) {
        entry.source.width = 0;
        entry.source.height = 0;
      }
    }
    map.clear();
  }

  function clearTextures() {
    const runtime = window.cr_getC2Runtime?.();
    clearMap(cache, runtime?.glwrap);
    clearMap(t267Cache, runtime?.glwrap);
    clearMap(facesetCache, runtime?.glwrap);
    if (runtime) runtime.redraw = true;
  }

  function applySelection(nextId, profile) {
    const changed = selected !== nextId || activeProfile?.type !== profile?.type ||
      activeProfile?.source !== profile?.source ||
      activeProfile?.hue !== profile?.hue || activeProfile?.sat !== profile?.sat ||
      activeProfile?.bright !== profile?.bright || activeProfile?.contrast !== profile?.contrast ||
      activeProfile?.speed !== profile?.speed || activeProfile?.jump !== profile?.jump ||
      activeProfile?.name !== profile?.name;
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
    getT267Filter() { return effectiveCutsceneFilter(activeProfile); },
    clearTextures,
    runWatchdog,
    status() {
      return {
        selected,
        profile: activeProfile,
        textures: [...cache.entries()].map(([name, e]) => ({ name, ready: e.ready, uploaded: !!e.texture, failed: e.failed })),
        cutsceneTextures: t267Cache.size,
        facesetTextures: facesetCache.size
      };
    }
  };

  if (typeof setInterval === 'function') setInterval(applyStatsAndBadge, 500);
  document.getElementById('c2canvas')?.addEventListener?.('webglcontextlost', () => {
    for (const entry of cache.values()) entry.texture = null;
    for (const entry of t267Cache.values()) entry.texture = null;
    for (const entry of facesetCache.values()) entry.texture = null;
  });
})();

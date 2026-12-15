/* Player-only native pixel-art renderer mod for Z Legends 3:
   1. Swaps real baked pixel-art fighter sprite sheets (fan-sprites/) in WebGL & Canvas 2D.
   2. Swaps the player's real in-battle HUD faceset portrait (t247, left side only) to mod-portraits/.
   3. Zero CSS/canvas hue-rotate filters on modded fighters or 2048x2048 cutscene sheets.
   4. Supports custom user-created fighters across all 45 base movesets + silent anti-softlock watchdog. */
(() => {
  'use strict';
  const BATTLE_LAYOUT = 'Cena De Luta';
  const SELECT_LAYOUT = 'Nova Selecao De Personagens';
  const MENU_LAYOUT = 'Menu Inicial';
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
      cutscenePrefixes: ['GogetaBlue_', 'VegettoBlue_', 'Gogeta_']
    },
    lol: {
      id: 'lol', name: 'Lol', baseLabel: 'Vegito Blue',
      type: 't57', prefix: 'vegettossjblue_', fighterId: 3, source: 'fan-sprites/lol', speed: 1, jump: 1, badge: '#c06bff',
      cutscenePrefixes: ['VegettoBlue_']
    },
    ndx: {
      id: 'ndx', name: 'Ndx', baseLabel: 'Gogeta Blue',
      type: 't56', prefix: 'gogetassjblue_', fighterId: 2, source: 'fan-sprites/ndx', speed: 1, jump: 1, badge: '#c06bff',
      cutscenePrefixes: ['GogetaBlue_']
    },
    'ue-vegito': {
      id: 'ue-vegito', name: 'Ultra Ego Vegito', baseLabel: 'Vegito Blue',
      type: 't57', prefix: 'vegettossjblue_', fighterId: 3, source: 'fan-sprites/ue-vegito', speed: 1.18, jump: 1.08, badge: '#c06bff',
      cutscenePrefixes: ['VegettoBlue_']
    },
    'ue-gogeta': {
      id: 'ue-gogeta', name: 'Ultra Ego Gogeta', baseLabel: 'Gogeta Blue',
      type: 't56', prefix: 'gogetassjblue_', fighterId: 2, source: 'fan-sprites/ue-gogeta', speed: 1.22, jump: 1.10, badge: '#b85cff',
      cutscenePrefixes: ['GogetaBlue_']
    },
    'black-frieza': {
      id: 'black-frieza', name: 'Black Frieza', baseLabel: 'Frieza',
      type: 't89', prefix: 'freeza_', fighterId: 35, source: 'fan-sprites/black-frieza', speed: 1.28, jump: 1.14, badge: '#a389ff',
      cutscenePrefixes: ['Freeza_']
    },
    'golden-cooler': {
      id: 'golden-cooler', name: 'Golden Cooler', baseLabel: 'Cooler',
      type: 't95', prefix: 'cooler_', fighterId: 41, source: 'fan-sprites/golden-cooler', speed: 1.16, jump: 1.06, badge: '#ffd24d',
      cutscenePrefixes: ['Cooler_']
    },
    'shadow-ui-goku': {
      id: 'shadow-ui-goku', name: 'Shadow UI Goku', baseLabel: 'Goku Ultra Instinct',
      type: 't55', prefix: 'gokuui_', fighterId: 1, source: 'fan-sprites/shadow-ui-goku', speed: 1.32, jump: 1.16, badge: '#99b8ff',
      cutscenePrefixes: ['GokuUi_', 'GokuMUI_', 'GokuBlue_']
    },
    'ssj5-goku': {
      id: 'ssj5-goku', name: 'SSJ5 Goku', baseLabel: 'Goku GT',
      type: 't99', prefix: 'gokugt_', fighterId: 45, source: 'fan-sprites/ssj5-goku', speed: 1.24, jump: 1.12, badge: '#e8edf7',
      cutscenePrefixes: ['GokuGT_', 'GokuSsj4_']
    },
    'broly-ssj4-berserk': {
      id: 'broly-ssj4-berserk', name: 'Broly Berserk', baseLabel: 'Broly Z',
      type: 't69', prefix: 'brolyz_', fighterId: 9, source: 'fan-sprites/broly-ssj4-berserk', speed: 1.14, jump: 1.10, badge: '#ff5252',
      cutscenePrefixes: ['BrolyZ_', 'Broly_']
    },
    'xeno-goku-black': {
      id: 'xeno-goku-black', name: 'Xeno Goku Black', baseLabel: 'Goku Black Rosé',
      type: 't73', prefix: 'gokublackrose_', fighterId: 19, source: 'fan-sprites/xeno-goku-black', speed: 1.26, jump: 1.12, badge: '#ff6ec7',
      cutscenePrefixes: ['GokuBlackRose_', 'GokuBlack_']
    },
    'gohan-beast-max': {
      id: 'gohan-beast-max', name: 'Gohan Beast Max', baseLabel: 'Gohan Beast',
      type: 't68', prefix: 'gohanbeast_', fighterId: 15, source: 'fan-sprites/gohan-beast-max', speed: 1.25, jump: 1.14, badge: '#ff7a7a',
      cutscenePrefixes: ['GohanBeast_', 'GohanMistico_']
    },
    'kaioken-100': {
      id: 'kaioken-100', name: 'Kaioken ×100 Goku', baseLabel: 'Goku SSJ',
      type: 't72', prefix: 'gokussj_', fighterId: 18, source: 'fan-sprites/kaioken-100', speed: 1.35, jump: 1.16, badge: '#ff3b3b',
      cutscenePrefixes: ['GokuSsj_', 'GokuBlue_']
    },
    'void-jiren': {
      id: 'void-jiren', name: 'Void Jiren', baseLabel: 'Jiren',
      type: 't76', prefix: 'jiren_', fighterId: 22, source: 'fan-sprites/void-jiren', speed: 1.18, jump: 1.12, badge: '#ff6b6b',
      cutscenePrefixes: ['Jiren_']
    },
    'shadow-trunks': {
      id: 'shadow-trunks', name: 'Shadow Trunks', baseLabel: 'Future Trunks',
      type: 't74', prefix: 'miraitrunks_', fighterId: 20, source: 'fan-sprites/shadow-trunks', speed: 1.28, jump: 1.14, badge: '#54e6ff',
      cutscenePrefixes: ['MiraiTrunks_', 'Trunks_']
    },
    'golden-frieza': {
      id: 'golden-frieza', name: 'Golden Frieza', baseLabel: 'Frieza',
      type: 't89', prefix: 'freeza_', fighterId: 35, source: 'fan-sprites/golden-frieza', speed: 1.26, jump: 1.12, badge: '#ffd63e',
      cutscenePrefixes: ['Freeza_']
    },
    'ego-vegeta-ultra': {
      id: 'ego-vegeta-ultra', name: 'Ego Vegeta Ultra', baseLabel: 'Vegeta Ultra Ego',
      type: 't80', prefix: 'vegetaegosuperior_', fighterId: 34, source: 'fan-sprites/ego-vegeta-ultra', speed: 1.24, jump: 1.10, badge: '#cc58ff',
      cutscenePrefixes: ['VegetaEgo_', 'Vegeta_']
    },
    'orange-piccolo': {
      id: 'orange-piccolo', name: 'Orange Piccolo', baseLabel: 'Piccolo',
      type: 't84', prefix: 'piccolo_', fighterId: 28, source: 'fan-sprites/orange-piccolo', speed: 1.14, jump: 1.08, badge: '#ff9824',
      cutscenePrefixes: ['Piccolo_']
    },
    'cell-max': {
      id: 'cell-max', name: 'Cell Max', baseLabel: 'Cell',
      type: 't88', prefix: 'cell_', fighterId: 32, source: 'fan-sprites/cell-max', speed: 1.12, jump: 1.06, badge: '#ea3a30',
      cutscenePrefixes: ['Cell_']
    },
    'masked-goku-black': {
      id: 'masked-goku-black', name: 'Masked Goku Black', baseLabel: 'Goku Black Rosé',
      type: 't73', prefix: 'gokublackrose_', fighterId: 19, source: 'fan-sprites/masked-goku-black', speed: 1.30, jump: 1.14, badge: '#ff4492',
      cutscenePrefixes: ['GokuBlackRose_', 'GokuBlack_']
    },
    'true-mui-goku': {
      id: 'true-mui-goku', name: 'True MUI Goku', baseLabel: 'Goku Ultra Instinct',
      type: 't55', prefix: 'gokuui_', fighterId: 1, source: 'fan-sprites/true-mui-goku', speed: 1.38, jump: 1.18, badge: '#d6f2ff',
      cutscenePrefixes: ['GokuUi_', 'GokuMUI_', 'GokuBlue_']
    },
    'ssj3-bardock': {
      id: 'ssj3-bardock', name: 'SSJ3 Bardock', baseLabel: 'Bardock SSJ',
      type: 't65', prefix: 'bardockssj_', fighterId: 14, source: 'fan-sprites/ssj3-bardock', speed: 1.24, jump: 1.12, badge: '#ffd63a',
      cutscenePrefixes: ['BardockSSJ_', 'Bardock_']
    },
    'janemba-black': {
      id: 'janemba-black', name: 'Black Janemba', baseLabel: 'Janemba',
      type: 't78', prefix: 'janemba_', fighterId: 24, source: 'fan-sprites/janemba-black', speed: 1.26, jump: 1.16, badge: '#92c0e4',
      cutscenePrefixes: ['Janemba_']
    },
    'god-kid-buu': {
      id: 'god-kid-buu', name: 'God Kid Buu', baseLabel: 'Kid Buu',
      type: 't87', prefix: 'kidbuu_', fighterId: 33, source: 'fan-sprites/god-kid-buu', speed: 1.34, jump: 1.18, badge: '#c6a8ff',
      cutscenePrefixes: ['KidBuu_', 'Buu_']
    }
  };

  let selected = 'original';
  let activeProfile = null;
  let blockedSince = 0;
  let lowTimescaleSince = 0;
  let glLost = false;
  const cache = new Map();
  const facesetCache = new Map();
  const previewCache = new Map();
  const savedBehaviors = [];

  function cacheBust(url) {
    const v = typeof window !== 'undefined' ? window.ZLBuildId : '';
    if (!v) return url;
    return url + (url.includes('?') ? '&' : '?') + 'v=' + encodeURIComponent(String(v));
  }

  function inferPreviewKey(animName) {
    const s = String(animName || '');
    if (/ultimate|dramatic|beam|kame|final|supernova|charge|transform|power|intro|victory|vitoria/i.test(s)) return 'power';
    if (/attack|punch|soco|kick|chute|slash|sword|scythe|combo|heavy|light|special|blast/i.test(s)) return 'attack';
    return (Math.floor(Date.now() / 320) % 2 === 0) ? '0' : '1';
  }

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

  function needsVisualSwap(profile) {
    if (!profile) return false;
    if (isStaticSource(profile.source)) return true;
    return profile.hue !== 0 || profile.sat !== 100 || profile.bright !== 100 || profile.contrast !== 100;
  }

  function match(instance) {
    const profile = activeProfile;
    const frame = instance?.curFrame;
    if (!profile || !needsVisualSwap(profile) ||
        instance?.runtime?.running_layout?.name !== BATTLE_LAYOUT ||
        !matchesType(profile, instance?.type?.name) || !frame) return null;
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
      img.src = cacheBust(folder + name);
    }
    return entry.ready ? entry : null;
  }

  function loadPreviewEntry(profile, poseKey, runtime) {
    const key = `${profile.id}:${poseKey}`;
    let entry = previewCache.get(key);
    if (entry?.failed) return null;
    if (!entry) {
      const img = new Image();
      const url = cacheBust(`mod-previews/${profile.id}/${poseKey}.png`);
      entry = { img, source: img, ready: false, texture: null, failed: false, standalone: true, url };
      previewCache.set(key, entry);
      img.onload = () => {
        if (activeProfile !== profile || entry.failed) return;
        entry.ready = true;
        if (runtime) runtime.redraw = true;
      };
      img.onerror = () => { entry.failed = true; };
      img.src = url;
    }
    return entry.ready ? entry : null;
  }

  function matchesCutsceneAnim(profile, animName) {
    if (!profile || !animName || !profile.cutscenePrefixes.length) return false;
    return profile.cutscenePrefixes.some(pref => animName.startsWith(pref));
  }

  function getModdedPreview(instance) {
    const profile = activeProfile;
    if (!profile || !isStaticSource(profile.source)) return null;
    const layout = instance?.runtime?.running_layout?.name;
    const tname = instance?.type?.name;
    // 1) Character Select big P1 preview (t236, left side x < 542 only).
    if (tname === 't236' && layout === SELECT_LAYOUT) {
      if (typeof instance.x === 'number' && instance.x >= 542) return null;
      return loadPreviewEntry(profile, (Math.floor(Date.now() / 360) % 2 === 0) ? '0' : '1', instance.runtime);
    }
    // 2) Intro / Victory / Dramatic cutscene card (t267 -> lightweight 256x144 widescreen card, zero 2048x2048 canvases).
    if (tname === 't267' && layout === BATTLE_LAYOUT && matchesCutsceneAnim(profile, instance.cur_animation?.name)) {
      return loadPreviewEntry(profile, 'cutin', instance.runtime);
    }
    // 3) Battle fallback for any secondary shared _inimigo sheet inside t55..t99 OR while main sheet loads.
    //    Guarantees ZERO unmodded original fighter pixels ever flash when a modded fighter is selected!
    if (layout === BATTLE_LAYOUT && matchesType(profile, tname)) {
      return loadPreviewEntry(profile, inferPreviewKey(instance.cur_animation?.name), instance.runtime);
    }
    return null;
  }

  // Real in-battle HUD health-bar faceset swap (t247, player left side only).
  function getModdedFaceset(instance) {
    const profile = activeProfile;
    if (!profile || !isStaticSource(profile.source) || instance?.type?.name !== 't247') return null;
    if (instance?.runtime?.running_layout?.name !== BATTLE_LAYOUT) return null;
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
        if (instance.runtime) instance.runtime.redraw = true;
      };
      img.onerror = () => { entry.failed = true; };
      img.src = cacheBust(`mod-portraits/${profile.id}.png`);
    }
    return entry.ready ? entry : null;
  }

  function resolveEntry(instance) {
    return getModdedSprite(instance) || getModdedFaceset(instance) || getModdedPreview(instance);
  }

  function makeStandaloneFrame(oldFrame, entry) {
    const src = entry.source || entry.img;
    return Object.assign({}, oldFrame, {
      spritesheeted: false,
      offx: 0,
      offy: 0,
      width: (src && (src.naturalWidth || src.width)) || oldFrame.width || 128,
      height: (src && (src.naturalHeight || src.height)) || oldFrame.height || 128,
      texture_file: entry.url || oldFrame.texture_file,
      texture_img: src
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
      badge.style.cssText = 'position:fixed;top:6px;left:50%;transform:translateX(-50%);z-index:4;pointer-events:none;display:inline-flex;align-items:center;gap:7px;background:rgba(10,18,32,0.86);border:1px solid rgba(180,217,242,0.45);border-radius:999px;padding:3px 12px;font:700 11px system-ui,sans-serif;letter-spacing:.04em;color:#eef4ff;white-space:nowrap;backdrop-filter:blur(5px);box-shadow:0 4px 16px rgba(0,0,0,0.45)';
      document.body.appendChild(badge);
    }
    while (badge.firstChild) badge.removeChild(badge.firstChild);
    const label = document.createElement('span');
    const stats = [];
    if (profile.speed !== 1) stats.push(`${profile.speed.toFixed(2)}× SPD`);
    if (profile.jump !== 1) stats.push(`${profile.jump.toFixed(2)}× JMP`);
    label.textContent = (stats.length ? `${profile.name} · ${stats.join(' · ')}` : profile.name) + ' · by ndx';
    badge.appendChild(label);
    badge.style.borderColor = profile.badge || '#8dd0fa';
    badge.hidden = false;
  }

  // Tiny silent watchdog: clamps illegal Jogador 46..69 IDs and recovers stuck timescale/control locks.
  function runWatchdog(runtime) {
    if (!runtime) return;
    const vars = runtime.all_global_vars;
    const getVar = n => Array.isArray(vars) ? vars.find(v => v && v.name === n) : null;
    const jog = getVar('Jogador');
    if (jog && typeof jog.data === 'number' && jog.data >= 46 && jog.data <= 69) {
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
      if (entry.texture && glwrap && !glLost) {
        try { glwrap.deleteTexture(entry.texture); } catch (_) {}
      }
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
    clearMap(facesetCache, runtime?.glwrap);
    clearMap(previewCache, runtime?.glwrap);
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
    clearTextures,
    runWatchdog,
    status() {
      return {
        selected,
        profile: activeProfile,
        textures: [...cache.entries()].map(([name, e]) => ({ name, ready: e.ready, uploaded: !!e.texture, failed: e.failed })),
        facesetTextures: facesetCache.size,
        previewTextures: previewCache.size,
        glLost
      };
    }
  };

  if (typeof setInterval === 'function') setInterval(() => { try { applyStatsAndBadge(); } catch (_) {} }, 500);
  const canvasEl = document.getElementById('c2canvas');
  canvasEl?.addEventListener?.('webglcontextlost', () => {
    glLost = true;
    for (const entry of cache.values()) entry.texture = null;
    for (const entry of facesetCache.values()) entry.texture = null;
    for (const entry of previewCache.values()) entry.texture = null;
  });
  canvasEl?.addEventListener?.('webglcontextrestored', () => {
    glLost = false;
    const runtime = window.cr_getC2Runtime?.();
    if (runtime) runtime.redraw = true;
  });
})();

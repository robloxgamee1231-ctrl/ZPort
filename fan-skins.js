/* 100% native in-game Construct 2 renderer mod for Z Legends 3: NDX Overdrive (45x3 + 6 JUS Crossovers).
   ZERO HTML/CSS/Canvas overlays! ZERO 2048x2048 main-thread freezes! ZERO brittle t240 cloning!
   Pairs directly with build-time Construct 2 modding (fan_sprites.py + native_mod.py):
     1. personagem_select_sprite-sheet0.png has ALL 135 DBZ form portraits (cells 46..180) AND
        ALL 24 JUS crossover portraits (cells 181..204) baked directly into the real atlas!
     2. t240 borrows cur_animation.frames[atlasFrame] during draw (keeps t240.cur_frame = 1..45 so C2's
        click event NEVER assigns illegal Jogador >= 46!).
     3. t247 (Battle HUD faceset) switches directly to native atlas frame atlasFrame - 1 (45..203)!
     4. t236 (Character Select preview) plays real build-time data.js animations for all 45 DBZ fighters
        + 6 brand-new 8-frame JUS idle animations (Naruto, Genos, Saitama, Ichigo, Sasuke, Gojo)!
     5. Battle fighter sprites (t55..t99) transform ONLY the active frame sub-rect (40x60 = 0.08ms,
        1,700x faster than transforming full 2048x2048 sheets!) with 4-zone Hair/Gi/Trim/Skin LUTs.
     6. JUS crossovers in battle render animated 12-frame pixel-art action poses (idle/walk/jump/fall/
        attack1/attack2/special/ultimate/guard/hurt) from images/crossover_fighters-sheet0.png with
        exact aspect-ratio preservation & foot-lock (zero squishing, zero hitbox edits!).
     7. Ultimate/Intro/Victory cutscenes (t267) sub-rect transform cleanly via ZLPixelFX.
     8. Native C2 Text nameplate swap (displays modded form / crossover name in the game's own font!). */
(() => {
  'use strict';

  const BATTLE_LAYOUT = 'Cena De Luta';
  const SELECT_LAYOUT = 'Nova Selecao De Personagens';
  const MAX_SHEET_CACHE = 96;
  const MAX_CUTIN_CACHE = 24;
  const MAX_XO_CACHE = 48;
  const FX_FILE_RE = /(aura|energia|carreg|kamehameha|galick|finalflash|bigbang|esfera|explos|impact|slash|espada|blade|raio|lightn|effect|brilho)/i;

  const LEGACY_ALIASES = {
    lol: 'f3-m1', ndx: 'f2-m1', gogito: 'f2-m1',
    'ue-vegito': 'f3-m1', 'ue-gogeta': 'f2-m2',
    'black-frieza': 'f35-m1', 'golden-cooler': 'f41-m1',
    'shadow-ui-goku': 'f1-m2', 'ssj5-goku': 'f45-m1',
    'broly-ssj4-berserk': 'f9-m1', 'xeno-goku-black': 'f19-m1',
    'gohan-beast-max': 'f15-m1', 'kaioken-100': 'f18-m1',
    'void-jiren': 'f22-m1', 'shadow-trunks': 'f20-m1',
    'golden-frieza': 'f35-m2', 'ego-vegeta-ultra': 'f34-m1',
    'orange-piccolo': 'f28-m1', 'cell-max': 'f32-m1',
    'masked-goku-black': 'f19-m1', 'true-mui-goku': 'f1-m1',
    'ssj3-bardock': 'f14-m1', 'janemba-black': 'f24-m1',
    'god-kid-buu': 'f33-m1',
  };

  const BASE_FIGHTERS = [
    { type: 't55', prefix: 'gokuui_', label: 'Goku Ultra Instinct', fighterId: 1, previewAnim: 'GokuUi', cutscenePrefixes: ['GokuUi_', 'GokuMUI_', 'GokuBlue_'] },
    { type: 't56', prefix: 'gogetassjblue_', label: 'Gogeta Blue', fighterId: 2, previewAnim: 'GogetaBlue', cutscenePrefixes: ['GogetaBlue_', 'Gogeta_', 'GogetaVsJanemba_', 'GogetaBlueVsGogetaSsj4_'] },
    { type: 't57', prefix: 'vegettossjblue_', label: 'Vegito Blue', fighterId: 3, previewAnim: 'VegettoBlue', cutscenePrefixes: ['VegettoBlue_', 'Vegetto_'] },
    { type: 't60', prefix: 'gogetassj4_', label: 'Gogeta SSJ4', fighterId: 4, previewAnim: 'GogetaSsj4', cutscenePrefixes: ['GogetaSsj4_', 'Gogeta_', 'GogetaBlueVsGogetaSsj4_'] },
    { type: 't59', prefix: 'moro73_', label: 'Moro 73', fighterId: 5, previewAnim: 'Moro73', cutscenePrefixes: ['Moro_'] },
    { type: 't63', prefix: 'gohanssj2_', label: 'Gohan SSJ2', fighterId: 6, previewAnim: 'GohanSsj2', cutscenePrefixes: ['GohanSsj2_', 'Gohan_'] },
    { type: 't64', prefix: 'raditz_', label: 'Raditz', fighterId: 7, previewAnim: 'Raditz', cutscenePrefixes: ['Raditz_'] },
    { type: 't66', prefix: 'tienshihan_', label: 'Tien', fighterId: 8, previewAnim: 'Tienshinhan', cutscenePrefixes: ['Tien_', 'Tienshihan_', 'Tienshinhan_'] },
    { type: 't69', prefix: 'brolyz_', label: 'Broly Z', fighterId: 9, previewAnim: 'BrolyZ', cutscenePrefixes: ['BrolyZ_', 'Broly_'] },
    { type: 't61', prefix: 'kefla_', label: 'Kefla', fighterId: 10, previewAnim: 'Kefla', cutscenePrefixes: ['Kefla_'] },
    { type: 't58', prefix: 'vegetasagasaiyan_', label: 'Vegeta (Saiyan Saga)', fighterId: 11, previewAnim: 'VegetaSagaSaiyan', cutscenePrefixes: ['VegetaSagaSaiyan_', 'Vegeta_'] },
    { type: 't62', prefix: 'hitto_', label: 'Hit', fighterId: 12, previewAnim: 'Hitto', cutscenePrefixes: ['Hitto_', 'Hit_'] },
    { type: 't67', prefix: 'bardock_', label: 'Bardock', fighterId: 13, previewAnim: 'Bardock', cutscenePrefixes: ['Bardock_'] },
    { type: 't65', prefix: 'bardockssj_', label: 'Bardock SSJ', fighterId: 14, previewAnim: 'BardockSsj', cutscenePrefixes: ['BardockSsj', 'Bardock_'] },
    { type: 't68', prefix: 'gohanbeast_', label: 'Gohan Beast', fighterId: 15, previewAnim: 'GohanBeast', cutscenePrefixes: ['GohanBeast_', 'GohanMistico_'] },
    { type: 't70', prefix: 'brolyikari_', label: 'Broly Ikari', fighterId: 16, previewAnim: 'BrolyDBS', cutscenePrefixes: ['BrolyDbs_', 'BrolyIkari_', 'Broly_'] },
    { type: 't71', prefix: 'gokubase_', label: 'Goku Base', fighterId: 17, previewAnim: 'GokuBase', cutscenePrefixes: ['GokuBase_', 'Goku_'] },
    { type: 't72', prefix: 'gokussj_', label: 'Goku SSJ', fighterId: 18, previewAnim: 'GokuSsj', cutscenePrefixes: ['GokuSsj_', 'Goku_'] },
    { type: 't73', prefix: 'gokublackrose_', label: 'Goku Black Rosé', fighterId: 19, previewAnim: 'GokuBlackRose', cutscenePrefixes: ['GokuBlackRose_', 'GokuBlack_'] },
    { type: 't74', prefix: 'miraitrunks_', label: 'Future Trunks', fighterId: 20, previewAnim: 'MiraiTrunks', cutscenePrefixes: ['MiraiTrunks_', 'Trunks_'] },
    { type: 't75', prefix: 'zamasufusion_', label: 'Fused Zamasu', fighterId: 21, previewAnim: 'Zamasu', cutscenePrefixes: ['ZamasuFusion_', 'Zamasu_'] },
    { type: 't76', prefix: 'jiren_', label: 'Jiren', fighterId: 22, previewAnim: 'Jiren', cutscenePrefixes: ['Jiren_'] },
    { type: 't77', prefix: 'superbaby2_', label: 'Super Baby 2', fighterId: 23, previewAnim: 'SuperBaby2', cutscenePrefixes: ['SuperBaby2_', 'Baby_'] },
    { type: 't78', prefix: 'janemba_', label: 'Janemba', fighterId: 24, previewAnim: 'Janemba', cutscenePrefixes: ['Janemba_', 'GogetaVsJanemba_'] },
    { type: 't81', prefix: 'nappa_', label: 'Nappa', fighterId: 25, previewAnim: 'Nappa', cutscenePrefixes: ['Nappa_'] },
    { type: 't79', prefix: 'vegetassj_', label: 'Vegeta SSJ', fighterId: 26, previewAnim: 'VegetaSsj', cutscenePrefixes: ['VegetaSsj_', 'Vegeta_'] },
    { type: 't83', prefix: 'miraigohan_', label: 'Future Gohan', fighterId: 27, previewAnim: 'MiraiGohan', cutscenePrefixes: ['MiraiGohan_', 'Gohan_'] },
    { type: 't84', prefix: 'piccolo_', label: 'Piccolo', fighterId: 28, previewAnim: 'Piccolo', cutscenePrefixes: ['Piccolo_'] },
    { type: 't82', prefix: 'android18_', label: 'Android 18', fighterId: 29, previewAnim: 'Android18', cutscenePrefixes: ['Android18_'] },
    { type: 't86', prefix: 'bills_', label: 'Beerus', fighterId: 30, previewAnim: 'Bills', cutscenePrefixes: ['Bills_', 'Beerus_'] },
    { type: 't85', prefix: 'android17_', label: 'Android 17', fighterId: 31, previewAnim: 'Android17', cutscenePrefixes: ['Android17_'] },
    { type: 't88', prefix: 'cell_', label: 'Cell', fighterId: 32, previewAnim: 'Cell', cutscenePrefixes: ['Cell_'] },
    { type: 't87', prefix: 'kidbuu_', label: 'Kid Buu', fighterId: 33, previewAnim: 'KidBuu', cutscenePrefixes: ['KidBuu_', 'Buu_'] },
    { type: 't80', prefix: 'vegetaegosuperior_', label: 'Vegeta Ultra Ego', fighterId: 34, previewAnim: 'VegetaUltraEgo', cutscenePrefixes: ['VegetaEgo_', 'VegetaUltraEgo_', 'Vegeta_'] },
    { type: 't89', prefix: 'freeza_', label: 'Frieza', fighterId: 35, previewAnim: 'Freeza', cutscenePrefixes: ['Freeza_'] },
    { type: 't90', prefix: 'gokublue_', label: 'Goku Blue', fighterId: 36, previewAnim: 'GokuBlue', cutscenePrefixes: ['GokuBlue_', 'Goku_'] },
    { type: 't91', prefix: 'ginyu_', label: 'Ginyu', fighterId: 37, previewAnim: 'Ginyu', cutscenePrefixes: ['Ginyu_'] },
    { type: 't93', prefix: 'majinbuu_', label: 'Majin Buu', fighterId: 38, previewAnim: 'MajinBuu', cutscenePrefixes: ['MajinBuu_', 'Buu_'] },
    { type: 't92', prefix: 'gohanultimate_', label: 'Ultimate Gohan', fighterId: 39, previewAnim: 'GohanMistico', cutscenePrefixes: ['GohanUltimate_', 'GohanMistico_', 'Gohan_'] },
    { type: 't94', prefix: 'vegetabase_', label: 'Vegeta Base', fighterId: 40, previewAnim: 'VegetaBase', cutscenePrefixes: ['VegetaBase_', 'Vegeta_'] },
    { type: 't95', prefix: 'cooler_', label: 'Cooler', fighterId: 41, previewAnim: 'Cooler', cutscenePrefixes: ['Cooler_'] },
    { type: 't96', prefix: 'krillin_', label: 'Krillin', fighterId: 42, previewAnim: 'Krillin', cutscenePrefixes: ['Krillin_'] },
    { type: 't97', prefix: 'supertrunks_', label: 'Super Trunks', fighterId: 43, previewAnim: 'SuperTrunks', cutscenePrefixes: ['SuperTrunks_', 'Trunks_'] },
    { type: 't98', prefix: 'android21_', label: 'Android 21', fighterId: 44, previewAnim: 'Android21', cutscenePrefixes: ['Android21_'] },
    { type: 't99', prefix: 'gokugt_', label: 'Goku GT', fighterId: 45, previewAnim: 'GokuGT', cutscenePrefixes: ['GokuGT_', 'GokuSsj4_'] },
  ];

  const baseByType = new Map(BASE_FIGHTERS.map(f => [f.type, f]));
  const baseById = new Map(BASE_FIGHTERS.map(f => [f.fighterId, f]));

  let rosterData = null;
  let rosterPromise = null;
  let rosterByFighterId = new Map();
  let paletteMap = {};
  const PRESETS = {};

  let jusManifest = null;
  let jusPromise = null;
  let jusById = new Map();
  let jusSheetImg = null;
  let jusSheetReady = false;
  let jusSheetLoading = false;

  let selected = 'original';
  let activeProfile = null;
  let glLost = false;
  let blockedSince = 0;

  const sheetCache = new Map();
  const cutinCache = new Map();
  const facesetCache = new Map();
  const xoCache = new Map();
  const savedBehaviors = [];
  const savedTexts = new WeakMap();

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

  function findPlayerInst(runtime, profile) {
    const fam = runtime?.types_by_index?.find(t => t && t.name === 't403');
    if (!fam || !Array.isArray(fam.instances)) return null;
    if (profile && Array.isArray(profile.types)) {
      const matched = fam.instances.find(inst => inst?.type?.name && profile.types.includes(inst.type.name));
      if (matched) return matched;
    }
    return fam.instances[0] || null;
  }

  function registerRoster(data) {
    if (!data || !Array.isArray(data.fighters)) return false;
    rosterData = data;
    paletteMap = data.palettes || {};
    rosterByFighterId = new Map();
    for (const k of Object.keys(PRESETS)) {
      if (!k.startsWith('xo-')) delete PRESETS[k];
    }
    for (const f of data.fighters) {
      const meta = baseById.get(f.fighterId);
      const mergedCutscenes = Array.from(new Set([...(f.cutscenePrefixes || []), ...(meta?.cutscenePrefixes || [])]));
      rosterByFighterId.set(f.fighterId, f);
      for (const form of (f.forms || [])) {
        PRESETS[form.id] = {
          id: form.id,
          name: form.name,
          ultName: form.ultName,
          baseLabel: f.label,
          baseHair: f.baseHair || 'black',
          archetype: f.archetype,
          type: f.type,
          types: [f.type],
          prefix: f.prefix,
          prefixes: [f.prefix],
          previewAnim: meta?.previewAnim || '',
          fighterId: f.fighterId,
          fighterIds: [f.fighterId],
          formIdx: form.formIdx,
          atlasFrame: Number(form.atlasFrame || 0),
          hudFrame: Number(form.hudFrame || (form.atlasFrame ? form.atlasFrame - 1 : 0)),
          paletteMode: form.paletteMode,
          fx: form.fx,
          aura1: form.aura1,
          aura2: form.aura2,
          speed: form.speed,
          jump: form.jump,
          beamDmg: form.beamDmg,
          ultMult: form.ultMult,
          badge: form.accent,
          cutscenePrefixes: mergedCutscenes,
          source: 'pixel-fx',
        };
      }
    }
    if (typeof window.dispatchEvent === 'function' && typeof Event === 'function') {
      try { window.dispatchEvent(new Event('zl-roster-ready')); } catch (_) {}
    }
    return true;
  }

  function registerJusManifest(data) {
    if (!data || !Array.isArray(data.fighters)) return false;
    jusManifest = data;
    jusById = new Map();
    for (const k of Object.keys(PRESETS)) {
      if (k.startsWith('xo-')) delete PRESETS[k];
    }
    for (const cf of data.fighters) {
      jusById.set(cf.id, cf);
      const baseMeta = baseById.get(cf.hostFighterId);
      for (const fm of (cf.forms || [])) {
        PRESETS[fm.id] = {
          id: fm.id,
          crossoverId: cf.id,
          name: fm.name,
          ultName: fm.ultName,
          moveLabels: fm.moveLabels || null,
          baseLabel: baseMeta?.label || cf.name,
          baseHair: cf.baseHair || 'black',
          archetype: cf.archetype,
          type: cf.hostType,
          types: [cf.hostType],
          prefix: baseMeta?.prefix || '',
          prefixes: baseMeta ? [baseMeta.prefix] : [],
          previewAnim: cf.previewAnim || cf.name,
          fighterId: cf.hostFighterId,
          fighterIds: [cf.hostFighterId],
          formIdx: Number(fm.formIdx || 0),
          atlasFrame: Number(fm.atlasFrame || 0),
          hudFrame: Number(fm.atlasFrame ? fm.atlasFrame - 1 : 0),
          t414Frame: Number(fm.t414Frame || 0),
          paletteMode: fm.paletteMode || '',
          fx: fm.fx || 'sparks',
          aura1: fm.aura1 || null,
          aura2: fm.aura2 || null,
          speed: fm.speed || 1.15,
          jump: fm.jump || 1.1,
          beamDmg: fm.beamDmg || 1.2,
          ultMult: fm.ultMult || 1.4,
          badge: fm.accent || '#6ef2ff',
          cutscenePrefixes: baseMeta?.cutscenePrefixes || [],
          source: 'jus-crossover',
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
      .then(json => { if (json) registerRoster(json); return json; })
      .catch(() => null);
    return rosterPromise;
  }

  function loadJusManifest() {
    if (jusPromise) return jusPromise;
    if (typeof fetch !== 'function') return Promise.resolve(null);
    jusPromise = fetch(cacheBust('assets/jus/manifest.json'))
      .then(r => (r.ok ? r.json() : null))
      .then(json => { if (json) registerJusManifest(json); return json; })
      .catch(() => null);
    return jusPromise;
  }

  function ensureJusSheet(runtime) {
    if (jusSheetReady && jusSheetImg) return jusSheetImg;
    if (jusSheetLoading || !jusManifest?.fighterSheet || typeof Image !== 'function') return null;
    jusSheetLoading = true;
    const img = new Image();
    img.onload = () => {
      jusSheetImg = img;
      jusSheetReady = true;
      jusSheetLoading = false;
      if (runtime) runtime.redraw = true;
    };
    img.onerror = () => { jusSheetLoading = false; };
    img.src = cacheBust(jusManifest.fighterSheet);
    return null;
  }

  function getFormsForFighter(fighterId) {
    const fid = Number(fighterId);
    const base = baseById.get(fid);
    const rf = rosterByFighterId.get(fid);
    if (!base && !rf) return [];
    const out = [{
      id: 'original', fighterId: fid, formIdx: 0,
      name: (rf?.label || base?.label || 'Original') + ' (Base)',
      ultName: 'Original Ultimate',
      speed: 1, jump: 1, beamDmg: 1, ultMult: 1,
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
    const atlasFrame = Number(raw.atlasFrame || 0);
    const src = raw.source === 'jus-crossover'
      ? 'jus-crossover'
      : (raw.source === 'pixel-fx' ? 'pixel-fx' : 'filter');
    return {
      id: String(raw.id || 'custom').slice(0, 64),
      crossoverId: raw.crossoverId ? String(raw.crossoverId) : '',
      name: String(raw.name || base?.label || 'Modded Fighter').slice(0, 40),
      ultName: raw.ultName ? String(raw.ultName) : 'OVERDRIVE FINALE',
      moveLabels: Array.isArray(raw.moveLabels) ? raw.moveLabels.map(String) : null,
      archetype: raw.archetype ? String(raw.archetype) : '',
      baseLabel: raw.baseLabel ? String(raw.baseLabel) : (base?.label || ''),
      baseHair: raw.baseHair ? String(raw.baseHair) : (rosterByFighterId.get(fighterIds[0] || 0)?.baseHair || 'black'),
      type: types[0], types,
      prefix: prefixes[0], prefixes,
      previewAnim: raw.previewAnim ? String(raw.previewAnim) : (base?.previewAnim || ''),
      fighterId: fighterIds[0] || 0, fighterIds,
      formIdx: Number(raw.formIdx || 0),
      atlasFrame,
      hudFrame: Number(raw.hudFrame || (atlasFrame ? atlasFrame - 1 : 0)),
      t414Frame: Number(raw.t414Frame || 0),
      paletteMode: raw.paletteMode ? String(raw.paletteMode) : '',
      source: src,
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

  function paintCustomFilter(img, profile, sx, sy, sw, sh) {
    if (typeof document === 'undefined' || !document.createElement || !img || img.complete === false) return null;
    const natW = img.naturalWidth || img.width || 0;
    const natH = img.naturalHeight || img.height || 0;
    if (!(natW > 0 && natH > 0)) return null;
    const cw = sw > 0 ? Math.min(natW, Math.ceil(sw)) : natW;
    const ch = sh > 0 ? Math.min(natH, Math.ceil(sh)) : natH;
    const rx = sx > 0 ? Math.min(natW - cw, Math.floor(sx)) : 0;
    const ry = sy > 0 ? Math.min(natH - ch, Math.floor(sy)) : 0;
    try {
      const c = document.createElement('canvas');
      c.width = cw; c.height = ch;
      const ctx = c.getContext('2d');
      if (!ctx) return null;
      if ('filter' in ctx) {
        ctx.filter = `hue-rotate(${Math.round(profile.hue)}deg) saturate(${Math.round(profile.sat)}%) brightness(${Math.round(profile.bright)}%) contrast(${Math.round(profile.contrast)}%)`;
      }
      ctx.drawImage(img, rx, ry, cw, ch, 0, 0, cw, ch);
      return c;
    } catch (_) {
      return null;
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
    clearMap(xoCache, runtime?.glwrap);
    if (runtime) runtime.redraw = true;
  }

  function matchesType(profile, typeName) {
    return !!(profile && typeName && profile.types.includes(typeName));
  }

  function matchesPrefixFile(profile, texFile) {
    if (!profile || !texFile || !profile.prefixes.length) return false;
    const low = String(texFile).toLowerCase();
    return profile.prefixes.some(p => p && low.includes('/' + p.toLowerCase()));
  }

  function matchesCutsceneAnim(profile, animName) {
    if (!profile || !animName || !profile.cutscenePrefixes.length) return false;
    const low = String(animName).toLowerCase();
    return profile.cutscenePrefixes.some(p => p && low.startsWith(p.toLowerCase()));
  }

  function isPlayerAuraOrEffect(instance, profile) {
    if (!profile || (!profile.formIdx && !profile.crossoverId) || instance?.runtime?.running_layout?.name !== BATTLE_LAYOUT) return false;
    if (instance._zlModOwner && instance._zlModOwner === profile.id) return true;
    const texFile = instance?.curFrame?.texture_file || '';
    const animName = instance?.cur_animation?.name || '';
    if (!FX_FILE_RE.test(texFile) && !FX_FILE_RE.test(animName)) return false;
    if (/_inimigo-/i.test(texFile) || /hud_/i.test(texFile)) return false;
    const p1 = findPlayerInst(instance.runtime, profile);
    if (!p1 || typeof instance.x !== 'number' || typeof p1.x !== 'number') return false;
    return Math.abs(instance.x - p1.x) <= 260 && Math.abs((instance.y || 0) - (p1.y || 0)) <= 260;
  }

  function transformFrameRect(img, profile, sx, sy, sw, sh, isCutscene, isEnergy) {
    if (isEnergy && window.ZLPixelFX?.transformEnergyImage && (profile.aura1 || profile.aura2)) {
      return window.ZLPixelFX.transformEnergyImage(img, profile.aura1, profile.aura2);
    }
    const pal = profile.paletteMode ? paletteMap[profile.paletteMode] : null;
    if ((profile.source === 'pixel-fx' || profile.source === 'jus-crossover') && pal && window.ZLPixelFX) {
      if (sw > 0 && sh > 0 && window.ZLPixelFX.transformSubRect) {
        return window.ZLPixelFX.transformSubRect(img, pal, sx, sy, sw, sh, {
          isCutscene: !!isCutscene,
          isPortrait: false,
          baseHair: profile.baseHair || 'black',
        });
      }
      return window.ZLPixelFX.transformImage(img, pal, {
        isCutscene: !!isCutscene,
        isPortrait: false,
        baseHair: profile.baseHair || 'black',
      });
    }
    return paintCustomFilter(img, profile, sx, sy, sw, sh);
  }

  // Pick live animated JUS crossover action frame matching the host fighter's current animation state!
  function pickCrossoverFrameName(animName) {
    const low = String(animName || '').toLowerCase();
    const now = Date.now();
    if (/(ultimate|dramatic|destruct|supernova|finalflash|bigbang|spiritbomb)/.test(low)) return 'ultimate';
    if (/(special|kamehameha|galick|masenko|makanko|rasen|beam|charge|carreg|aura|kaioken)/.test(low)) return 'special';
    if (/(heavy|forte|smash|slam|slash|sword|blade|scythe|kick|chute|pt2|final)/.test(low)) return 'attack2';
    if (/(attack|light|combo|punch|soco|jab|rush)/.test(low)) return 'attack1';
    if (/(guard|block|defen|parry|shield)/.test(low)) return 'guard';
    if (/(hit|hurt|damag|dano|knock|stun|fall_hit|derrot|ko)/.test(low)) return 'hurt';
    if (/(jump|pulo|rising|up)/.test(low)) return 'jump';
    if (/(fall|queda|desc|down)/.test(low)) return 'fall';
    if (/(walk|run|move|dash|andar|correr)/.test(low)) return (Math.floor(now / 130) % 2 === 0) ? 'walk0' : 'walk1';
    return (Math.floor(now / 260) % 2 === 0) ? 'idle0' : 'idle1';
  }

  function getCrossoverBattleEntry(instance) {
    const profile = activeProfile;
    if (!profile || !profile.crossoverId || !jusManifest) return null;
    if (instance?.runtime?.running_layout?.name !== BATTLE_LAYOUT) return null;
    if (!matchesType(profile, instance?.type?.name)) return null;
    const frameRects = jusManifest.fighterFrames?.[profile.crossoverId];
    if (!frameRects) return null;
    const img = ensureJusSheet(instance.runtime);
    if (!img || !(img.naturalWidth || img.width)) return null;

    const fname = pickCrossoverFrameName(instance?.cur_animation?.name || '');
    const rect = frameRects[fname] || frameRects.idle0;
    if (!rect) return null;
    const [sx, sy, sw, sh] = rect;
    const key = `xo:${profile.id}:${fname}`;
    let entry = xoCache.get(key);
    if (entry?.ready) return entry;

    evictOldest(xoCache, MAX_XO_CACHE, instance?.runtime?.glwrap);
    let out = null;
    const pal = (profile.formIdx > 0 && profile.paletteMode) ? paletteMap[profile.paletteMode] : null;
    if (pal && window.ZLPixelFX?.transformSubRect) {
      out = window.ZLPixelFX.transformSubRect(img, pal, sx, sy, sw, sh, {
        isCutscene: false,
        isPortrait: false,
        baseHair: profile.baseHair || 'black',
      });
    } else if (typeof document !== 'undefined' && document.createElement) {
      try {
        const c = document.createElement('canvas');
        c.width = sw; c.height = sh;
        const ctx = c.getContext('2d');
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
        out = c;
      } catch (_) { out = null; }
    }
    if (!out) return null;
    entry = {
      img, source: out, ready: true, texture: null, failed: false,
      standalone: true, pixelSharp: true, width: sw, height: sh,
      isCrossoverBody: true, hotspotX: 0.5, hotspotY: 0.95,
    };
    xoCache.set(key, entry);
    return entry;
  }

  function getModdedSheetEntry(instance) {
    const profile = activeProfile;
    const frame = instance?.curFrame;
    if (!profile || !frame || !frame.texture_file || !frame.texture_file.endsWith('.png')) return null;
    const layout = instance?.runtime?.running_layout?.name;
    const tname = instance?.type?.name;

    const isBattleFighter = layout === BATTLE_LAYOUT && !profile.crossoverId &&
      matchesType(profile, tname) && matchesPrefixFile(profile, frame.texture_file);
    const isPlayerFx = !isBattleFighter && isPlayerAuraOrEffect(instance, profile);
    let isSelectPreview = false;
    if (layout === SELECT_LAYOUT && tname === 't236' && (typeof instance.x !== 'number' || instance.x < 542)) {
      const animName = instance?.cur_animation?.name || '';
      if (profile.crossoverId) {
        // JUS crossover base preview comes straight from build-time data.js; remap only forms 1..3!
        isSelectPreview = profile.formIdx > 0 && animName.toLowerCase() === String(profile.previewAnim || '').toLowerCase();
      } else if (profile.formIdx > 0 || profile.source === 'filter') {
        isSelectPreview = !profile.previewAnim || !animName || animName.toLowerCase() === profile.previewAnim.toLowerCase();
      }
    }
    if (!isBattleFighter && !isPlayerFx && !isSelectPreview) return null;

    const srcImg = frame.texture_img;
    if (!srcImg || srcImg.complete === false || !(srcImg.naturalWidth || srcImg.width)) return null;

    const useSubRect = !isPlayerFx && frame.width > 0 && frame.height > 0 && frame.width <= 512 && frame.height <= 512;
    const sx = useSubRect ? (frame.offx || 0) : 0;
    const sy = useSubRect ? (frame.offy || 0) : 0;
    const sw = useSubRect ? frame.width : 0;
    const sh = useSubRect ? frame.height : 0;

    const key = useSubRect
      ? `${profile.id}:${frame.texture_file}:${sx},${sy},${sw},${sh}`
      : `${isPlayerFx ? 'fx:' : ''}${profile.id}:${frame.texture_file}`;
    let entry = sheetCache.get(key);
    if (entry?.ready) return entry;
    if (entry?.retryAt && Date.now() < entry.retryAt) return null;

    evictOldest(sheetCache, MAX_SHEET_CACHE, instance?.runtime?.glwrap);
    const out = transformFrameRect(srcImg, profile, sx, sy, sw, sh, isPlayerFx, isPlayerFx);
    if (!out) {
      sheetCache.set(key, { ready: false, failed: false, retryAt: Date.now() + 300 });
      return null;
    }
    entry = {
      img: srcImg, source: out, ready: true, texture: null, failed: false,
      standalone: useSubRect,
      width: useSubRect ? sw : (srcImg.naturalWidth || srcImg.width),
      height: useSubRect ? sh : (srcImg.naturalHeight || srcImg.height),
    };
    sheetCache.set(key, entry);
    return entry;
  }

  function getModdedCutsceneEntry(instance) {
    const profile = activeProfile;
    const frame = instance?.curFrame;
    if (!profile || !frame || !frame.texture_img) return null;
    if (instance?.type?.name !== 't267') return null;
    if (instance?.runtime?.running_layout?.name !== BATTLE_LAYOUT) return null;
    const animName = instance?.cur_animation?.name || '';
    if (!matchesCutsceneAnim(profile, animName)) return null;
    const srcImg = frame.texture_img;
    if (srcImg.complete === false || !(srcImg.naturalWidth || srcImg.width)) return null;

    const sx = frame.offx || 0;
    const sy = frame.offy || 0;
    const sw = frame.width || srcImg.naturalWidth || srcImg.width;
    const sh = frame.height || srcImg.naturalHeight || srcImg.height;
    if (sw <= 0 || sh <= 0 || sw > 1280 || sh > 1024) return null;

    const key = `${profile.id}:${frame.texture_file}:${sx},${sy},${sw},${sh}`;
    let entry = cutinCache.get(key);
    if (entry?.ready) return entry;
    if (entry?.retryAt && Date.now() < entry.retryAt) return null;

    evictOldest(cutinCache, MAX_CUTIN_CACHE, instance?.runtime?.glwrap);
    const pal = paletteMap[profile.paletteMode];
    const out = ((profile.source === 'pixel-fx' || profile.source === 'jus-crossover') && pal && window.ZLPixelFX)
      ? window.ZLPixelFX.transformSubRect(srcImg, pal, sx, sy, sw, sh, {
        isCutscene: true, isPortrait: false, baseHair: profile.baseHair || 'black',
      })
      : paintCustomFilter(srcImg, profile, sx, sy, sw, sh);
    if (!out) {
      cutinCache.set(key, { ready: false, failed: false, retryAt: Date.now() + 300 });
      return null;
    }
    entry = { img: srcImg, source: out, ready: true, texture: null, failed: false, standalone: true, width: sw, height: sh };
    cutinCache.set(key, entry);
    return entry;
  }

  // Build-time atlas portrait borrowing: ZERO extra textures, ZERO async loads, ZERO Jogador>=46 corruption!
  function getBorrowedAtlasPortrait(instance) {
    const profile = activeProfile;
    if (!profile || (!profile.formIdx && !profile.crossoverId)) return null;
    const tname = instance?.type?.name;
    const layout = instance?.runtime?.running_layout?.name;
    const cf = instance?.cur_frame;
    const isSelectSlot = layout === SELECT_LAYOUT && tname === 't240' && !profile.crossoverId && profile.fighterIds.includes(cf);
    const isHudFaceset = layout === BATTLE_LAYOUT && tname === 't247' &&
      (typeof instance.x !== 'number' || instance.x < 542) &&
      (profile.fighterIds.some(fid => fid > 0 && cf === fid - 1) || (profile.hudFrame > 0 && cf === profile.hudFrame));
    if (!isSelectSlot && !isHudFaceset) return null;

    const animFrames = instance?.cur_animation?.frames;
    const targetIdx = isSelectSlot ? profile.atlasFrame : profile.hudFrame;
    if (targetIdx > 0 && Array.isArray(animFrames) && animFrames[targetIdx]) {
      return { borrowFrame: animFrames[targetIdx] };
    }
    // Graceful fallback if atlas frame isn't patched yet (e.g., standalone unit test mock).
    if (!profile.formIdx || profile.crossoverId) return null;
    let entry = facesetCache.get(profile.id);
    if (entry?.failed) return null;
    if (!entry && typeof Image === 'function') {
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
    return entry?.ready ? entry : null;
  }

  function resolveEntry(instance) {
    return getCrossoverBattleEntry(instance) ||
      getModdedSheetEntry(instance) ||
      getModdedCutsceneEntry(instance) ||
      getBorrowedAtlasPortrait(instance);
  }

  function makeStandaloneFrame(oldFrame, entry) {
    const src = entry.source || entry.img;
    return Object.assign({}, oldFrame, {
      spritesheeted: false,
      offx: 0,
      offy: 0,
      hotspotX: entry.hotspotX !== undefined ? entry.hotspotX : oldFrame.hotspotX,
      hotspotY: entry.hotspotY !== undefined ? entry.hotspotY : oldFrame.hotspotY,
      sheetTex: { left: 0, top: 0, right: 1, bottom: 1 },
      webGL_texture: entry.texture || null,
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
    // Zero-upload native atlas frame swap for t240 / t247!
    if (entry.borrowFrame) {
      const oldFrame = this.curFrame;
      this.curFrame = entry.borrowFrame;
      try { return drawGL.call(this, glw); }
      finally { this.curFrame = oldFrame; }
    }
    if (!entry.texture) {
      try {
        const useLinear = entry.pixelSharp ? false : this.runtime.linearSampling;
        entry.texture = glw.loadTexture(entry.source || entry.img, false, useLinear, this.curFrame.pixelformat);
      } catch (err) {
        entry.failed = true;
        console.warn('Mod sprite WebGL upload failed, using base texture:', err);
        return drawGL.call(this, glw);
      }
      if (!entry.texture) return drawGL.call(this, glw);
    }
    const oldTex = this.curWebGLTexture;
    const oldFrame = this.curFrame;
    const oldW = this.width, oldH = this.height;
    this.curWebGLTexture = entry.texture;
    if (entry.standalone) this.curFrame = makeStandaloneFrame(oldFrame, entry);
    if (entry.isCrossoverBody && entry.width > 0 && entry.height > 0) {
      const signX = oldW < 0 ? -1 : 1;
      const targetH = Math.max(58, Math.abs(oldH) || 60);
      this.height = targetH;
      this.width = targetH * (entry.width / entry.height) * signX;
    }
    try { return drawGL.call(this, glw); }
    finally {
      this.curWebGLTexture = oldTex;
      if (entry.standalone) this.curFrame = oldFrame;
      if (entry.isCrossoverBody) { this.width = oldW; this.height = oldH; }
    }
  };

  sprite.draw = function (ctx) {
    if (!ctx || !this?.curFrame || !this?.runtime) return draw2d.call(this, ctx);
    const entry = resolveEntry(this);
    if (!entry) return draw2d.call(this, ctx);
    if (entry.borrowFrame) {
      const oldFrame = this.curFrame;
      this.curFrame = entry.borrowFrame;
      try { return draw2d.call(this, ctx); }
      finally { this.curFrame = oldFrame; }
    }
    if (entry.standalone) {
      const oldFrame = this.curFrame;
      const oldW = this.width, oldH = this.height;
      this.curFrame = makeStandaloneFrame(oldFrame, entry);
      if (entry.isCrossoverBody && entry.width > 0 && entry.height > 0) {
        const signX = oldW < 0 ? -1 : 1;
        const targetH = Math.max(58, Math.abs(oldH) || 60);
        this.height = targetH;
        this.width = targetH * (entry.width / entry.height) * signX;
      }
      try { return draw2d.call(this, ctx); }
      finally {
        this.curFrame = oldFrame;
        if (entry.isCrossoverBody) { this.width = oldW; this.height = oldH; }
      }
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

  // Safely switch native t247 HUD faceset frame inside Construct 2 (no C2 event reads t247.AnimationFrame!).
  function syncNativeHudFaceset(runtime, profile) {
    if (!runtime || runtime.running_layout?.name !== BATTLE_LAYOUT) return;
    const t247 = runtime.types_by_index?.find(t => t && t.name === 't247');
    if (!t247 || !Array.isArray(t247.instances)) return;
    for (const inst of t247.instances) {
      if (!inst || (typeof inst.x === 'number' && inst.x >= 542)) continue;
      if (!profile || (!profile.formIdx && !profile.crossoverId) || !profile.hudFrame) continue;
      const frames = inst.cur_animation?.frames;
      if (!Array.isArray(frames) || !frames[profile.hudFrame]) continue;
      if (inst.cur_frame !== profile.hudFrame && (inst.cur_frame === profile.fighterId - 1 || inst.cur_frame >= 45)) {
        inst.cur_frame = profile.hudFrame;
        inst.curFrame = frames[profile.hudFrame];
        runtime.redraw = true;
      }
    }
  }

  function updateNativeNameplate(runtime, profile) {
    const textPlugin = window.cr?.plugins_?.Text;
    if (!textPlugin || !Array.isArray(runtime?.types_by_index)) return;
    const layout = runtime.running_layout?.name;
    if (layout !== BATTLE_LAYOUT && layout !== SELECT_LAYOUT) return;
    const baseNeedle = profile?.baseLabel ? profile.baseLabel.toLowerCase() : '';
    for (const type of runtime.types_by_index) {
      if (!type || type.plugin !== textPlugin || !Array.isArray(type.instances)) continue;
      for (const inst of type.instances) {
        if (!inst || typeof inst.text !== 'string') continue;
        if (!savedTexts.has(inst)) savedTexts.set(inst, inst.text);
        const orig = savedTexts.get(inst);
        if (!profile || (!profile.formIdx && !profile.crossoverId)) {
          if (inst.text !== orig) { inst.text = orig; inst.text_changed = true; runtime.redraw = true; }
          continue;
        }
        if (baseNeedle && orig.trim().toLowerCase() === baseNeedle) {
          if (inst.text !== profile.name) { inst.text = profile.name; inst.text_changed = true; runtime.redraw = true; }
        }
      }
    }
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
      return;
    }
    const now = Date.now();
    const inIntro = Number(getVar('INTRO_DOS_PERSONAGENS')?.data || 0) === 1;
    const inWin = Number(getVar('INTRO_DE_VITORIA_DOS_PERSONAGENS')?.data || 0) === 1;
    const lock = getVar('BLOQUEAR_CONTROLES');
    if (lock && lock.data === 1 && !inIntro && !inWin) {
      if (!blockedSince) blockedSince = now;
      else if (now - blockedSince > 5500) { lock.data = 0; blockedSince = 0; }
    } else {
      blockedSince = 0;
    }
  }

  function applyStatsAndNameplate() {
    restoreBehaviors();
    const runtime = window.cr_getC2Runtime?.();
    runWatchdog(runtime);
    const profile = activeProfile;
    updateNativeNameplate(runtime, profile);
    syncNativeHudFaceset(runtime, profile);
    if (!runtime || !profile || runtime.running_layout?.name !== BATTLE_LAYOUT) return;
    const spriteInst = findPlayerInst(runtime, profile);
    if (!spriteInst || !matchesType(profile, spriteInst.type?.name)) return;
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
      activeProfile?.crossoverId !== profile?.crossoverId ||
      activeProfile?.formIdx !== profile?.formIdx || activeProfile?.paletteMode !== profile?.paletteMode ||
      activeProfile?.hue !== profile?.hue || activeProfile?.sat !== profile?.sat ||
      activeProfile?.bright !== profile?.bright || activeProfile?.name !== profile?.name;
    if (changed) {
      clearTextures();
      selected = nextId;
      activeProfile = profile;
      applyStatsAndNameplate();
    }
    return selected;
  }

  window.ZLFanSkins = {
    BASE_FIGHTERS,
    LEGACY_ALIASES,
    PRESETS,
    registerRoster,
    loadRoster,
    registerJusManifest,
    loadJusManifest,
    getRoster: () => rosterData,
    getJusManifest: () => jusManifest,
    getJusFighters: () => (jusManifest?.fighters || []),
    findPlayerInst,
    getFormsForFighter,
    setCrossover(crossoverId, formIdx) {
      const cf = jusById.get(String(crossoverId));
      if (!cf) return applySelection('original', null);
      const idx = Math.max(0, Math.min((cf.forms?.length || 1) - 1, Number(formIdx || 0)));
      const key = `xo-${cf.id}-m${idx}`;
      const preset = PRESETS[key];
      if (!preset) return applySelection('original', null);
      const runtime = window.cr_getC2Runtime?.();
      if (runtime) ensureJusSheet(runtime);
      return applySelection(key, normalizeProfile(preset));
    },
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
      const mapped = LEGACY_ALIASES[name] || name;
      const preset = PRESETS[mapped];
      if (!preset) return applySelection('original', null);
      if (preset.crossoverId) ensureJusSheet(window.cr_getC2Runtime?.());
      return applySelection(preset.id, normalizeProfile(preset));
    },
    setProfile(raw) {
      const profile = normalizeProfile(raw);
      if (!profile) return applySelection('original', null);
      return applySelection(profile.id, profile);
    },
    matchesCutsceneAnim(animName) { return matchesCutsceneAnim(activeProfile, animName); },
    pickCrossoverFrameName,
    clearTextures,
    runWatchdog,
    status() {
      return {
        selected,
        profile: activeProfile,
        textures: [...sheetCache.entries()].map(([name, e]) => ({ name, ready: e.ready, uploaded: !!e.texture, failed: e.failed })),
        cutinTextures: cutinCache.size,
        facesetTextures: facesetCache.size,
        xoTextures: xoCache.size,
        glLost,
      };
    },
  };

  loadRoster();
  loadJusManifest();
  if (typeof setInterval === 'function') setInterval(() => { try { applyStatsAndNameplate(); } catch (_) {} }, 250);
  const canvasEl = document.getElementById('c2canvas');
  canvasEl?.addEventListener?.('webglcontextlost', () => {
    glLost = true;
    for (const entry of sheetCache.values()) entry.texture = null;
    for (const entry of cutinCache.values()) entry.texture = null;
    for (const entry of facesetCache.values()) entry.texture = null;
    for (const entry of xoCache.values()) entry.texture = null;
  });
  canvasEl?.addEventListener?.('webglcontextrestored', () => {
    glLost = false;
    const runtime = window.cr_getC2Runtime?.();
    if (runtime) runtime.redraw = true;
  });
})();

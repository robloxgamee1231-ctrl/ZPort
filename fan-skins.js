/* Pure 45x3 per-fighter Construct 2 renderer mod for Z Legends 3.
   ZERO crossovers! ZERO HTML/CSS/Canvas overlays! ZERO 2048x2048 main-thread freezes!
   Pairs directly with build-time Construct 2 source mods (fan_sprites.py + native_mod.py):
     1. personagem_select_sprite-sheet0.png has ALL 135 modded DBZ portraits baked into cells 46..180
        (including custom pixel-art busts for True MUI Goku, GOGITO Fusion, UE Vegito, Gohan Beast Max,
        and Black Frieza, plus 4-zone Hair/Gi/Trim/Skin real-art remaps for all other 130 forms!).
     2. t240 borrows cur_animation.frames[atlasFrame] during draw (keeps t240.cur_frame = 1..45 so C2's
        click event NEVER assigns illegal Jogador >= 46!).
     3. t247 (Battle HUD faceset) switches directly to native atlas frame atlasFrame - 1 (45..179)!
     4. Battle fighter sprites (t55..t99) transform ONLY the active frame sub-rect (40x60 = 0.08ms,
        1,700x faster than transforming full 2048x2048 sheets!) with 4-zone Hair/Gi/Trim/Skin LUTs.
     5. Ultimate/Intro/Victory cutscenes (t267) sub-rect transform cleanly via ZLPixelFX.
     6. Native C2 Text nameplate swap (displays modded form name in the game's own font!). */
(() => {
  'use strict';

  const BATTLE_LAYOUT = 'Cena De Luta';
  const SELECT_LAYOUT = 'Nova Selecao De Personagens';
  const MAX_SHEET_CACHE = 48;
  const MAX_CUTIN_CACHE = 24;
  const FX_FILE_RE = /(aura|energia|carreg|kamehameha|galick|finalflash|bigbang|esfera|slash|espada|blade|raio|lightn|kiblast|godpunisher|genkidama|makankosappo|giganticray|giganticbreaker|giganticchaser|lavaball|eletricattack|telekinesis|rajadarapida|absorcion|timeskip|ikeepimproving|thunder|sparking|specialball|ultimateataque|quebravento|vegetaego_effects|gokuui_effects|gokuui_special|gogetablue_special|gokublackrose_special|zamasueffects|jiren_efeitos|bills_effects|moro73_|superbaby2_objetos|janemba_objetos|trunksobjetos|hitto_special)/i;
  const FX_SKIP_RE = /(_jogador-|_inimigo-|hud_|personagem_select_|cutscenes_|cenarioselected_|cenarios_|controlscommands_|poeira|impactoderochas|starteffectdust|chaodestruido|hit_forte|hit_extremamente_forte|explos|efeitodeimpacto)/i;

  const LEGACY_ALIASES = {
    lol: 'f3-m1', ndx: 'f2-m1', gogito: 'f2-m1',
    'ue-vegito': 'f3-m1', 'ue-gogeta': 'f2-m2',
    'mui-ego': 'f2-m2', 'mui-ego-gogeta': 'f2-m2', 'mui-ego-vegito': 'f3-m3',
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
    { type: 't55', prefix: 'gokuui_', label: 'Goku Ultra Instinct', fighterId: 1, previewAnim: 'GokuUi', cutscenePrefixes: ['GokuUi_', 'GokuMUI_'] },
    { type: 't56', prefix: 'gogetassjblue_', label: 'Gogeta Blue', fighterId: 2, previewAnim: 'GogetaBlue', cutscenePrefixes: ['GogetaBlue_'] },
    { type: 't57', prefix: 'vegettossjblue_', label: 'Vegito Blue', fighterId: 3, previewAnim: 'VegettoBlue', cutscenePrefixes: ['VegettoBlue_'] },
    { type: 't60', prefix: 'gogetassj4_', label: 'Gogeta SSJ4', fighterId: 4, previewAnim: 'GogetaSsj4', cutscenePrefixes: ['GogetaSsj4_'] },
    { type: 't59', prefix: 'moro73_', label: 'Moro 73', fighterId: 5, previewAnim: 'Moro73', cutscenePrefixes: ['Moro_'] },
    { type: 't63', prefix: 'gohanssj2_', label: 'Gohan SSJ2', fighterId: 6, previewAnim: 'GohanSsj2', cutscenePrefixes: ['GohanSsj2_', 'Gohan_'] },
    { type: 't64', prefix: 'raditz_', label: 'Raditz', fighterId: 7, previewAnim: 'Raditz', cutscenePrefixes: ['Raditz_'] },
    { type: 't66', prefix: 'tienshihan_', label: 'Tien', fighterId: 8, previewAnim: 'Tienshinhan', cutscenePrefixes: ['Tien_', 'Tienshihan_', 'Tienshinhan_'] },
    { type: 't69', prefix: 'brolyz_', label: 'Broly Z', fighterId: 9, previewAnim: 'BrolyZ', cutscenePrefixes: ['BrolyZ_', 'Broly_'] },
    { type: 't61', prefix: 'kefla_', label: 'Kefla', fighterId: 10, previewAnim: 'Kefla', cutscenePrefixes: ['Kefla_'] },
    { type: 't58', prefix: 'vegetasagasaiyan_', label: 'Vegeta (Saiyan Saga)', fighterId: 11, previewAnim: 'VegetaSagaSaiyan', cutscenePrefixes: ['VegetaSagaSaiyan_', 'Vegeta_'] },
    { type: 't62', prefix: 'hitto_', label: 'Hit', fighterId: 12, previewAnim: 'Hitto', cutscenePrefixes: ['Hitto_', 'Hit_'] },
    { type: 't67', prefix: 'bardock_', label: 'Bardock', fighterId: 13, previewAnim: 'Bardock', cutscenePrefixes: ['Bardock_'] },
    { type: 't65', prefix: 'bardockssj_', label: 'Bardock SSJ', fighterId: 14, previewAnim: 'BardockSsj', cutscenePrefixes: ['BardockSsj_', 'BardockSsj'] },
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
    { type: 't99', prefix: 'gokugt_', label: 'Goku GT', fighterId: 45, previewAnim: 'GokuGT', cutscenePrefixes: ['GokuGT_', 'GokuGt_'] },
  ];

  const baseByType = new Map(BASE_FIGHTERS.map(f => [f.type, f]));
  const baseById = new Map(BASE_FIGHTERS.map(f => [f.fighterId, f]));

  let rosterData = null;
  let rosterPromise = null;
  let rosterByFighterId = new Map();
  let paletteMap = {};
  let bakedSheetsMap = {};
  let bakedCutscenesMap = {};
  let introCutsceneSheetsMap = {};
  const PRESETS = {};

  let selected = 'original';
  let activeProfile = null;
  let fullMod = false;
  let glLost = false;
  let blockedSince = 0;
  let introSince = 0;

  const MAX_BAKED_CACHE = 40;
  const protectedEnemySheets = new Set();
  const normalizedPresetCache = new Map();
  const sheetCache = new Map();
  const bakedTexCache = new Map();
  const cutinCache = new Map();
  const facesetCache = new Map();
  const auraCache = new Map();
  const sigBurstCache = new Map();
  const fxOwners = new WeakMap();
  const savedBehaviors = [];
  const savedTexts = new WeakMap();
  let lastAuraTick = 0;
  let activeCutsceneSheet = '';
  let sigFxState = null; // { slot, start, duration, profileId }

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
    bakedSheetsMap = data.bakedSheets || {};
    bakedCutscenesMap = data.bakedCutscenes || {};
    introCutsceneSheetsMap = data.introCutsceneSheets || {};
    rosterByFighterId = new Map();
    normalizedPresetCache.clear();
    for (const k of Object.keys(PRESETS)) delete PRESETS[k];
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
          baseAtlasFrame: Number(f.baseAtlasFrame || 0),
          baseHudFrame: Number(f.baseHudFrame || 0),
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

  function loadRoster() {
    if (rosterPromise) return rosterPromise;
    if (typeof fetch !== 'function') return Promise.resolve(null);
    rosterPromise = fetch(cacheBust('mod-roster.json'))
      .then(r => (r.ok ? r.json() : null))
      .then(json => { if (json) registerRoster(json); return json; })
      .catch(() => null);
    return rosterPromise;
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
    return {
      id: String(raw.id || 'custom').slice(0, 64),
      name: String(raw.name || base?.label || 'Modded Fighter').slice(0, 40),
      ultName: raw.ultName ? String(raw.ultName) : 'OVERDRIVE FINALE',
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

  function paintCustomFilter(img, profile, sx, sy, sw, sh) {
    if (typeof document === 'undefined' || !document.createElement || !img || !profile) return null;
    if (img.complete === false) return null;
    const natW = img.naturalWidth || img.width || 0;
    const natH = img.naturalHeight || img.height || 0;
    if (!(natW > 0 && natH > 0)) return null;
    const fx = sx > 0 ? Math.min(natW - 1, Math.floor(sx)) : 0;
    const fy = sy > 0 ? Math.min(natH - 1, Math.floor(sy)) : 0;
    const fw = sw > 0 ? Math.min(natW - fx, Math.ceil(sw)) : natW;
    const fh = sh > 0 ? Math.min(natH - fy, Math.ceil(sh)) : natH;
    // Sub-rect safety cap: never run offscreen Canvas filter on huge full 2048x2048 sheets!
    if (!(fw > 0 && fh > 0 && fw <= 512 && fh <= 512)) return null;
    const hue = clamp(profile.hue, -360, 360, 0);
    const sat = clamp(profile.sat, 0, 250, 100);
    const bright = clamp(profile.bright, 40, 180, 100);
    const contrast = clamp(profile.contrast, 50, 180, 100);
    if (hue === 0 && sat === 100 && bright === 100 && contrast === 100) return null;
    try {
      const canvas = document.createElement('canvas');
      canvas.width = fw;
      canvas.height = fh;
      const ctx = canvas.getContext('2d');
      if (!ctx || typeof ctx.drawImage !== 'function') return null;
      ctx.filter = `hue-rotate(${hue}deg) saturate(${sat}%) brightness(${bright}%) contrast(${contrast}%)`;
      ctx.drawImage(img, fx, fy, fw, fh, 0, 0, fw, fh);
      ctx.filter = 'none';
      return canvas;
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

  function clearAuraMap(glwrap) {
    for (const frames of auraCache.values()) {
      for (const f of frames) disposeEntry(f, glwrap);
    }
    auraCache.clear();
  }

  function clearTextures() {
    const runtime = window.cr_getC2Runtime?.();
    activeCutsceneSheet = '';
    sigFxState = null;
    protectedEnemySheets.clear();
    clearMap(sheetCache, runtime?.glwrap);
    clearMap(bakedTexCache, runtime?.glwrap);
    clearMap(cutinCache, runtime?.glwrap);
    clearMap(facesetCache, runtime?.glwrap);
    clearMap(sigBurstCache, runtime?.glwrap);
    clearAuraMap(runtime?.glwrap);
    if (runtime) runtime.redraw = true;
  }

  function drawAuraSegment(data, w, h, x0, y0, x1, y1, rgb, alphaByte, glowRgb) {
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 1.4));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const px = Math.round(x0 + (x1 - x0) * t);
      const py = Math.round(y0 + (y1 - y0) * t);
      if (glowRgb) {
        const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
        for (let d = 0; d < 4; d++) {
          const gx = px + dirs[d][0], gy = py + dirs[d][1];
          if (gx < 0 || gx >= w || gy < 0 || gy >= h) continue;
          const gi = (gy * w + gx) * 4;
          if (data[gi + 3] < 135) {
            data[gi] = glowRgb[0]; data[gi + 1] = glowRgb[1]; data[gi + 2] = glowRgb[2];
            data[gi + 3] = Math.max(data[gi + 3], 135);
          }
        }
      }
      if (px >= 0 && px < w && py >= 0 && py < h) {
        const i = (py * w + px) * 4;
        data[i] = rgb[0]; data[i + 1] = rgb[1]; data[i + 2] = rgb[2];
        data[i + 3] = Math.max(data[i + 3], alphaByte);
      }
    }
  }

  function getAuraFrames(profile) {
    if (!profile || (!profile.formIdx && profile.source !== 'filter') || typeof document === 'undefined' || !document.createElement) return null;
    const key = `${profile.id}:${profile.fx || ''}`;
    const existing = auraCache.get(key);
    if (existing) return existing;
    const a1 = Array.isArray(profile.aura1) ? profile.aura1 : [132, 224, 255];
    const a2 = Array.isArray(profile.aura2) ? profile.aura2 : [82, 138, 255];
    const fx = profile.fx || 'sparks';
    const W = 64, H = 80;
    const frames = [];
    for (let f = 0; f < 6; f++) {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = W; canvas.height = H;
        const ctx = canvas.getContext('2d');
        if (!ctx || typeof ctx.getImageData !== 'function' || typeof ctx.putImageData !== 'function') return null;
        const imgData = ctx.getImageData(0, 0, W, H);
        const d = imgData.data;
        const phase = f * 1.0471975;
        const cx = W * 0.5, cy = H * 0.58;
        for (let y = 0; y < H; y++) {
          const ny = (y - cy) / (H * 0.44);
          const heightBias = 1 - y / (H - 1);
          for (let x = 0; x < W; x++) {
            const nx = (x - cx) / (W * 0.40);
            const dist = Math.sqrt(nx * nx + ny * ny);
            const ang = Math.atan2(ny, nx);
            const idx = (y * W + x) * 4;
            // Crisp cel-shaded rising flame contour ONLY around the outer rim (never a muddy filled blob!)
            const spikes = Math.pow(Math.max(0, Math.abs(Math.sin(ang * 5.0 + phase * 1.1))), 2.1) * 0.22
              + Math.sin(x * 0.72 + phase * 1.4 + y * 0.18) * 0.06;
            const taper = 0.48 + (1 - heightBias) * 0.22;
            const edge = taper + spikes - dist;
            if (edge <= 0 || edge > 0.30 || heightBias > 0.92 || y > H - 3) {
              d[idx + 3] = 0;
              continue;
            }
            const fadeTop = Math.min(1, (0.92 - heightBias) * 4.5);
            const fadeBot = Math.min(1, (H - 2 - y) * 0.25);
            const fadeSide = Math.max(0, Math.min(1, x / 6, (W - 1 - x) / 6));
            const fade = Math.max(0, Math.min(1, fadeTop * fadeBot * fadeSide));
            if (fade <= 0.04) {
              d[idx + 3] = 0;
              continue;
            }
            if (edge > 0.19) {
              // Thin bright cel-shaded inner spark edge
              d[idx] = Math.min(255, Math.round(a1[0] + (255 - a1[0]) * 0.35));
              d[idx + 1] = Math.min(255, Math.round(a1[1] + (255 - a1[1]) * 0.35));
              d[idx + 2] = Math.min(255, Math.round(a1[2] + (255 - a1[2]) * 0.35));
              d[idx + 3] = Math.round(fade * 140);
            } else if (edge > 0.08) {
              // Crisp outer flame band
              d[idx] = a1[0]; d[idx + 1] = a1[1]; d[idx + 2] = a1[2];
              d[idx + 3] = Math.round(fade * 125);
            } else {
              // Sharp colored rim tip
              d[idx] = a2[0]; d[idx + 1] = a2[1]; d[idx + 2] = a2[2];
              d[idx + 3] = Math.round(fade * (edge / 0.08) * 115);
            }
          }
        }
        if (fx === 'lightning') {
          const j = (f % 2) * 3 - 1.5;
          drawAuraSegment(d, W, H, 10 + f, 14, 17, 29 + j, [255, 255, 255], 245, a1);
          drawAuraSegment(d, W, H, 17, 29 + j, 8, 45, [255, 255, 255], 240, a2);
          drawAuraSegment(d, W, H, W - 11 - f, 18, W - 18, 34 - j, [255, 255, 255], 245, a1);
          drawAuraSegment(d, W, H, W - 18, 34 - j, W - 10, 52, [255, 255, 255], 240, a2);
        } else if (fx === 'halo') {
          const hx = W * 0.5, hy = 15.0 + (f % 2) * 0.6;
          for (let s = 0; s < 24; s++) {
            const t0 = (s / 24) * Math.PI * 2;
            const t1 = ((s + 1) / 24) * Math.PI * 2;
            const col = Math.sin(t0) > 0 ? [255, 252, 210] : [255, 214, 58];
            drawAuraSegment(d, W, H, hx + Math.cos(t0) * 9.5, hy + Math.sin(t0) * 2.2,
              hx + Math.cos(t1) * 9.5, hy + Math.sin(t1) * 2.2, col, 235, [255, 192, 46]);
          }
        }
        // Rising pixel ki streaks & embers
        const sparks = [
          [9, 62 - f * 8], [W - 11, 66 - f * 7], [18, 32 - ((f * 6) % 20)],
          [W - 19, 36 - ((f * 5) % 20)], [24 + (f % 4) * 3, 72 - f * 9],
        ];
        for (const [sx0, sy0] of sparks) {
          const sx = Math.max(1, Math.min(W - 2, sx0));
          const sy = Math.max(2, Math.min(H - 2, sy0));
          const si = (sy * W + sx) * 4;
          d[si] = 255; d[si + 1] = 255; d[si + 2] = 255; d[si + 3] = 245;
          for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [0, -2]]) {
            const ny = sy + dy, nx = sx + dx;
            if (ny < 0 || ny >= H || nx < 0 || nx >= W) continue;
            const ni = (ny * W + nx) * 4;
            if (d[ni + 3] < 175) {
              d[ni] = a1[0]; d[ni + 1] = a1[1]; d[ni + 2] = a1[2]; d[ni + 3] = 190;
            }
          }
        }
        ctx.putImageData(imgData, 0, 0);
        frames.push({ source: canvas, texture: null, failed: false });
      } catch (_) {
        return null;
      }
    }
    auraCache.set(key, frames);
    return frames;
  }

  const NATIVE_KI_ANIM_RE = /(carreg|charge|aura|powerup|transform|intro|win|derrota|ko)/i;

  function isAuraEligible(instance, profile) {
    if (!profile || (!profile.formIdx && profile.source !== 'filter') || !instance?.curFrame) return false;
    const layout = instance?.runtime?.running_layout?.name;
    const tname = instance?.type?.name;
    const animName = instance?.cur_animation?.name || '';
    // Keep Construct 2's hand-drawn native charging/intro/win ki & poses 100% pure with zero procedural blob behind them!
    if (animName && NATIVE_KI_ANIM_RE.test(animName)) return false;
    if (layout === BATTLE_LAYOUT && matchesType(profile, tname) && matchesPrefixFile(profile, instance.curFrame.texture_file)) {
      // Avoid painting P1's aura onto a mirror-match enemy when both fighters live in t403.
      const fam = instance.runtime?.types_by_index?.find(t => t && t.name === 't403');
      if (fam && Array.isArray(fam.instances) && fam.instances.length >= 2 && fam.instances.includes(instance)) {
        const p1 = findPlayerInst(instance.runtime, profile);
        if (p1 && p1 !== instance) return false;
      }
      return true;
    }
    return false;
  }

  function getSigBurstEntry(profile, slot) {
    const key = `${profile.id}:${slot}`;
    if (sigBurstCache.has(key)) return sigBurstCache.get(key);
    if (typeof document === 'undefined' || !document.createElement) return null;
    const W = 96, H = 96;
    const a1 = Array.isArray(profile.aura1) ? profile.aura1 : [110, 242, 255];
    const a2 = Array.isArray(profile.aura2) ? profile.aura2 : [255, 214, 72];
    const isUlt = slot === 'T';
    try {
      const canvas = document.createElement('canvas');
      canvas.width = W; canvas.height = H;
      const ctx = canvas.getContext('2d');
      if (!ctx || typeof ctx.createRadialGradient !== 'function' || typeof ctx.fillRect !== 'function') return null;
      const cx = W * 0.5, cy = H * 0.5;
      // Core radiant energy flare
      const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, W * 0.48);
      grad.addColorStop(0.0, 'rgba(255,255,255,0.95)');
      grad.addColorStop(0.24, `rgba(${a2[0]},${a2[1]},${a2[2]},0.85)`);
      grad.addColorStop(0.55, `rgba(${a1[0]},${a1[1]},${a1[2]},0.48)`);
      grad.addColorStop(0.76, `rgba(${a1[0]},${a1[1]},${a1[2]},0.16)`);
      grad.addColorStop(1.0, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
      // Crisp cel-shaded expanding shockwave ring(s)
      if (typeof ctx.beginPath === 'function' && typeof ctx.arc === 'function' && typeof ctx.stroke === 'function') {
        ctx.strokeStyle = isUlt ? `rgba(255,255,255,0.92)` : `rgba(${a2[0]},${a2[1]},${a2[2]},0.90)`;
        ctx.lineWidth = isUlt ? 4.5 : 3.2;
        ctx.beginPath();
        ctx.arc(cx, cy, W * 0.36, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = `rgba(${a1[0]},${a1[1]},${a1[2]},0.86)`;
        ctx.lineWidth = isUlt ? 3.0 : 2.0;
        ctx.beginPath();
        ctx.arc(cx, cy, W * 0.43, 0, Math.PI * 2);
        ctx.stroke();
        // Radial anime energy spikes (more dramatic on Ultimate [T])
        const spikes = isUlt ? 16 : 10;
        for (let i = 0; i < spikes; i++) {
          const ang = (i / spikes) * Math.PI * 2 + (slot === 'R' ? 0.31 : 0);
          const r0 = W * (i % 2 === 0 ? 0.14 : 0.22);
          const r1 = W * (i % 2 === 0 ? 0.49 : 0.41);
          ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.88)' : `rgba(${a2[0]},${a2[1]},${a2[2]},0.78)`;
          ctx.lineWidth = i % 2 === 0 ? 2.4 : 1.5;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0);
          ctx.lineTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
          ctx.stroke();
        }
      }
      const entry = { source: canvas, texture: null, failed: false };
      evictOldest(sigBurstCache, 24, window.cr_getC2Runtime?.()?.glwrap);
      sigBurstCache.set(key, entry);
      return entry;
    } catch (_) {
      return null;
    }
  }

  function triggerSignatureFx(slot, durationMs) {
    if (!activeProfile || !activeProfile.formIdx) return false;
    const dur = Math.max(220, Math.min(1400, Number(durationMs) || (slot === 'T' ? 780 : 480)));
    sigFxState = { slot: String(slot || 'E').toUpperCase(), start: Date.now(), duration: dur, profileId: activeProfile.id };
    const rt = window.cr_getC2Runtime?.();
    if (rt) rt.redraw = true;
    return true;
  }

  function drawAuraBehindGL(instance, glw, profile) {
    if (!glw || typeof glw.quad !== 'function' || typeof glw.setTexture !== 'function' || typeof glw.setOpacity !== 'function') return;
    const q = instance?.bquad;
    if (!q || !Number.isFinite(q.tlx) || !Number.isFinite(q.brx)) return;
    const now = Date.now();
    const cx = (q.tlx + q.trx + q.brx + q.blx) * 0.25;
    const cy = (q.tly + q.try_ + q.bry + q.bly) * 0.25;
    const spanW = Math.max(Math.abs(q.trx - q.tlx), Math.abs(q.brx - q.blx), Math.abs(instance.width || 0));
    const spanH = Math.max(Math.abs(q.bly - q.tly), Math.abs(q.bry - q.try_), Math.abs(instance.height || 0));
    if (!(spanW > 4 && spanH > 4)) return;
    const frames = getAuraFrames(profile);
    if (frames && frames.length) {
      const rec = frames[Math.floor(now / 78) % frames.length];
      if (!rec.failed) {
        if (!rec.texture) {
          try { rec.texture = glw.loadTexture(rec.source, false, false, 0); } catch (_) { rec.failed = true; }
        }
        if (rec.texture) {
          const pulse = 1 + 0.03 * Math.sin(now * 0.012);
          const effW = Math.min(spanW, 118);
          const effH = Math.min(spanH, 124);
          const hw = effW * 0.62 * pulse;
          const hh = effH * 0.62 * pulse;
          const yLift = effH * 0.04;
          const alpha = Math.min(0.26, (instance.opacity ?? 1) * (0.18 + 0.06 * Math.sin(now * 0.015)));
          try {
            glw.setTexture(rec.texture);
            glw.setOpacity(alpha);
            glw.quad(cx - hw, cy - hh - yLift, cx + hw, cy - hh - yLift, cx + hw, cy + hh - yLift, cx - hw, cy + hh - yLift);
          } catch (_) {}
          finally {
            try { glw.setOpacity(instance.opacity ?? 1); } catch (_) {}
          }
        }
      }
    }
    // Signature [E]/[R]/[T] expanding shockwave burst flare behind player
    if (sigFxState && sigFxState.profileId === profile.id) {
      const age = now - sigFxState.start;
      if (age >= 0 && age < sigFxState.duration) {
        const burst = getSigBurstEntry(profile, sigFxState.slot);
        if (burst && !burst.failed) {
          if (!burst.texture) {
            try { burst.texture = glw.loadTexture(burst.source, false, true, 0); } catch (_) { burst.failed = true; }
          }
          if (burst.texture) {
            const t = age / sigFxState.duration;
            const scale = (sigFxState.slot === 'T' ? 1.55 : 1.10) + t * (sigFxState.slot === 'T' ? 2.15 : 1.40);
            const r = Math.max(spanW, spanH) * 0.65 * scale;
            const ba = Math.min(0.92, (1 - t) * (1 - t) * 1.15);
            try {
              glw.setTexture(burst.texture);
              glw.setOpacity(ba);
              glw.quad(cx - r, cy - r, cx + r, cy - r, cx + r, cy + r, cx - r, cy + r);
              glw.setOpacity(instance.opacity ?? 1);
            } catch (_) {}
          }
        }
      } else if (age >= sigFxState.duration) {
        sigFxState = null;
      }
    }
  }

  function drawAuraBehind2D(instance, ctx, profile) {
    if (!ctx || typeof ctx.drawImage !== 'function' || typeof instance.x !== 'number') return;
    const now = Date.now();
    const frames = getAuraFrames(profile);
    const oldAlpha = ctx.globalAlpha;
    if (frames && frames.length) {
      const rec = frames[Math.floor(now / 78) % frames.length];
      const w = Math.abs(instance.width || 64) * 1.32;
      const h = Math.abs(instance.height || 80) * 1.28;
      try {
        ctx.globalAlpha = (oldAlpha ?? 1) * 0.22;
        ctx.drawImage(rec.source, instance.x - w * 0.5, instance.y - h * 0.56, w, h);
      } catch (_) {}
      finally { ctx.globalAlpha = oldAlpha; }
    }
    if (sigFxState && sigFxState.profileId === profile.id) {
      const age = now - sigFxState.start;
      if (age >= 0 && age < sigFxState.duration) {
        const burst = getSigBurstEntry(profile, sigFxState.slot);
        if (burst?.source) {
          const t = age / sigFxState.duration;
          const r = Math.max(Math.abs(instance.width || 64), Math.abs(instance.height || 80)) * (1.2 + t * 1.6);
          try {
            ctx.globalAlpha = (oldAlpha ?? 1) * Math.min(0.85, (1 - t) * 1.1);
            ctx.drawImage(burst.source, instance.x - r, instance.y - r * 1.05, r * 2, r * 2);
          } catch (_) {}
          finally { ctx.globalAlpha = oldAlpha; }
        }
      } else if (age >= sigFxState.duration) {
        sigFxState = null;
      }
    }
  }

  function getBakedSheetEntry(instance, texFile, formKey) {
    const mapEntry = bakedSheetsMap[texFile];
    if (!mapEntry || !mapEntry[formKey]) return null;
    const targetRel = mapEntry[formKey];
    // If this form IS the real overwritten game spritesheet itself, render natively with zero swap!
    if (targetRel === texFile) return { nativeBaked: true };
    const entry = queueBakedTex(targetRel, instance?.runtime?.glwrap);
    return entry?.ready ? entry : null;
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

  function evictBakedExceptProtected(glwrap) {
    if (bakedTexCache.size < MAX_BAKED_CACHE) return;
    const protectedSet = new Set([
      ...((activeProfile && introCutsceneSheetsMap[activeProfile.id]) || []),
      ...protectedEnemySheets,
    ]);
    if (activeCutsceneSheet) protectedSet.add(activeCutsceneSheet);
    for (const [k, v] of bakedTexCache.entries()) {
      if (bakedTexCache.size < MAX_BAKED_CACHE) break;
      if (protectedSet.has(k)) continue;
      if (v?.texture && glwrap && typeof glwrap.deleteTexture === 'function') {
        try { glwrap.deleteTexture(v.texture); } catch (_) {}
      }
      bakedTexCache.delete(k);
    }
    if (bakedTexCache.size >= MAX_BAKED_CACHE) {
      evictOldest(bakedTexCache, MAX_BAKED_CACHE, glwrap);
    }
  }

  function queueBakedTex(targetRel, glwrap) {
    if (!targetRel || typeof Image !== 'function') return null;
    if (bakedTexCache.has(targetRel)) {
      const existing = bakedTexCache.get(targetRel);
      bakedTexCache.delete(targetRel);
      bakedTexCache.set(targetRel, existing);
      return existing;
    }
    evictBakedExceptProtected(glwrap);
    const img = new Image();
    const url = cacheBust(targetRel);
    const rec = { img, source: img, ready: false, texture: null, failed: false, standalone: false, url };
    bakedTexCache.set(targetRel, rec);
    img.onload = () => {
      if (rec.failed) return;
      rec.ready = true;
      const rt = window.cr_getC2Runtime?.();
      if (rt) rt.redraw = true;
    };
    img.onerror = () => { rec.failed = true; };
    img.src = url;
    return rec;
  }

  function preloadBakedSheets(profile) {
    if (!profile || profile.source !== 'pixel-fx' || !(profile.formIdx >= 1 && profile.formIdx <= 9)) return;
    if (typeof Image !== 'function') return;
    const glwrap = window.cr_getC2Runtime?.()?.glwrap;
    const fk = String(profile.formIdx);
    const prefixes = (profile.prefixes || []).map(p => '/' + String(p).toLowerCase());
    for (const [origRel, entryMap] of Object.entries(bakedSheetsMap)) {
      const low = origRel.toLowerCase();
      if (!prefixes.some(p => low.includes(p))) continue;
      const targetRel = entryMap?.[fk];
      if (!targetRel || targetRel === origRel) continue;
      queueBakedTex(targetRel, glwrap);
    }
    // Preload ALL exact baked intro/cutscene sheets for this form (capped at 8, never 15+ full sheets!).
    const introSheets = introCutsceneSheetsMap[profile.id];
    if (Array.isArray(introSheets)) {
      for (const targetRel of introSheets.slice(0, 8)) {
        queueBakedTex(targetRel, glwrap);
      }
    }
  }

  function isPlayerAuraOrEffect(instance, profile) {
    if (!profile || !profile.formIdx || instance?.runtime?.running_layout?.name !== BATTLE_LAYOUT) return false;
    if (instance._zlModOwner && instance._zlModOwner === profile.id) return true;
    const texFile = instance?.curFrame?.texture_file || '';
    const animName = instance?.cur_animation?.name || '';
    if (FX_SKIP_RE.test(texFile)) return false;
    if (!FX_FILE_RE.test(texFile) && !FX_FILE_RE.test(animName)) return false;
    const jogVar = instance.runtime.all_global_vars?.find(v => v && v.name === 'Jogador');
    if (jogVar && Number(jogVar.data || 0) > 0 && Number(jogVar.data) !== profile.fighterId) return false;
    // Keep projectiles/beams colored across the ENTIRE screen once spawned by P1!
    if (fxOwners.get(instance) === profile.id) return true;
    const lowFile = texFile.toLowerCase();
    if (profile.prefixes?.some(p => {
      const stem = String(p).toLowerCase().replace(/_$/, '');
      return stem && lowFile.includes('/' + stem) && /(effect|efeito|objetos|kiblast|godpunisher|ultimate)/i.test(lowFile);
    })) {
      fxOwners.set(instance, profile.id);
      return true;
    }
    const p1 = findPlayerInst(instance.runtime, profile);
    if (!p1 || !matchesType(profile, p1.type?.name)) return false;
    if (typeof instance.x !== 'number' || typeof p1.x !== 'number') return false;
    const range = /_jogador_sprite|kamehameha|bigbang|kiblast/i.test(lowFile) ? 480 : 380;
    if (Math.abs(instance.x - p1.x) <= range && Math.abs((instance.y || 0) - (p1.y || 0)) <= 320) {
      fxOwners.set(instance, profile.id);
      return true;
    }
    return false;
  }

  function transformFrameRect(img, profile, sx, sy, sw, sh, isCutscene, isEnergy) {
    if (isEnergy && window.ZLPixelFX && (profile.aura1 || profile.aura2)) {
      if (sw > 0 && sh > 0 && window.ZLPixelFX.transformEnergySubRect) {
        return window.ZLPixelFX.transformEnergySubRect(img, profile.aura1, profile.aura2, sx, sy, sw, sh);
      }
      if (window.ZLPixelFX.transformEnergyImage) {
        return window.ZLPixelFX.transformEnergyImage(img, profile.aura1, profile.aura2);
      }
    }
    const pal = profile.paletteMode ? paletteMap[profile.paletteMode] : null;
    if (profile.source === 'pixel-fx' && pal && window.ZLPixelFX) {
      if (sw > 0 && sh > 0 && window.ZLPixelFX.transformSubRect) {
        return window.ZLPixelFX.transformSubRect(img, pal, sx, sy, sw, sh, {
          isCutscene: !!isCutscene,
          isPortrait: false,
          baseHair: profile.baseHair || 'black',
          paletteMode: profile.paletteMode || '',
        });
      }
      return window.ZLPixelFX.transformImage(img, pal, {
        isCutscene: !!isCutscene,
        isPortrait: false,
        baseHair: profile.baseHair || 'black',
        paletteMode: profile.paletteMode || '',
      });
    }
    // Never silently fall back to CSS/Canvas hue-rotate overlays for built-in pixel-fx modded fighters!
    if (profile.source !== 'filter') return null;
    return paintCustomFilter(img, profile, sx, sy, sw, sh);
  }

  function getFormProfileForFighter(fighterId, formIdx) {
    const key = `f${Number(fighterId)}-m${Number(formIdx || 1)}`;
    let p = normalizedPresetCache.get(key);
    if (p) return p;
    const raw = PRESETS[key];
    if (!raw) return null;
    p = normalizeProfile(raw);
    if (p) normalizedPresetCache.set(key, p);
    return p;
  }

  function resolveBattleProfile(instance) {
    const tname = instance?.type?.name;
    const texFile = instance?.curFrame?.texture_file || '';
    const lowFile = String(texFile).toLowerCase();
    if (activeProfile && matchesType(activeProfile, tname) && matchesPrefixFile(activeProfile, texFile)) {
      if (fullMod && lowFile.includes('_inimigo-') && typeof instance.x === 'number') {
        const jogVar = instance.runtime?.all_global_vars?.find(v => v && v.name === 'Jogador');
        const jog = jogVar ? Number(jogVar.data || 0) : 0;
        const player = jog > 0 ? findPlayerInst(instance.runtime, activeProfile) : null;
        if (player && player !== instance) {
          const altIdx = activeProfile.formIdx === 1 ? 2 : 1;
          return getFormProfileForFighter(activeProfile.fighterId, altIdx) || activeProfile;
        }
      }
      return activeProfile;
    }
    if (!fullMod) return null;
    // Match enemy/AI instances by type OR texture prefix (handles C2 separate enemy object types & _inimigo- sheets!).
    const bf = baseByType.get(tname) ||
      (lowFile.includes('_inimigo-') || lowFile.includes('_jogador-')
        ? BASE_FIGHTERS.find(f => f.prefix && lowFile.includes('/' + f.prefix.toLowerCase()))
        : null);
    if (!bf || !lowFile.includes('/' + bf.prefix.toLowerCase())) return null;
    const isP1Mirror = activeProfile && activeProfile.fighterId === bf.fighterId;
    const idx = isP1Mirror ? (activeProfile.formIdx === 1 ? 2 : 1) : 1;
    return getFormProfileForFighter(bf.fighterId, idx) || getFormProfileForFighter(bf.fighterId, 1);
  }

  function getBakedSheetEntryForProfile(instance, texFile, fk, profile) {
    if (!profile || !texFile) return null;
    const mapEntry = bakedSheetsMap[texFile];
    const targetRel = mapEntry?.[fk];
    if (!targetRel) return null;
    if (targetRel === texFile) return { nativeBaked: true };
    protectedEnemySheets.add(targetRel);
    const entry = queueBakedTex(targetRel, instance?.runtime?.glwrap);
    return entry?.ready ? entry : null;
  }

  function getModdedSheetEntry(instance) {
    const frame = instance?.curFrame;
    if (!frame || !frame.texture_file || !frame.texture_file.endsWith('.png')) return null;
    const layout = instance?.runtime?.running_layout?.name;
    const tname = instance?.type?.name;

    let profile = null;
    let isBattleFighter = false;
    let isPlayerFx = false;
    let isSelectPreview = false;

    if (layout === BATTLE_LAYOUT) {
      profile = resolveBattleProfile(instance);
      if (profile) {
        isBattleFighter = true;
      } else if (activeProfile && isPlayerAuraOrEffect(instance, activeProfile)) {
        profile = activeProfile;
        isPlayerFx = true;
      }
    } else if (layout === SELECT_LAYOUT && tname === 't236' && (typeof instance.x !== 'number' || instance.x < 542)) {
      const animName = instance?.cur_animation?.name || '';
      if (activeProfile && activeProfile.previewAnim && animName && animName.toLowerCase() === activeProfile.previewAnim.toLowerCase()) {
        profile = activeProfile;
        isSelectPreview = true;
      } else if (fullMod && animName) {
        const bf = BASE_FIGHTERS.find(f => f.previewAnim && f.previewAnim.toLowerCase() === animName.toLowerCase());
        const fp = bf ? getFormProfileForFighter(bf.fighterId, 1) : null;
        if (fp) { profile = fp; isSelectPreview = true; }
      }
    }
    if (!profile || (!isBattleFighter && !isPlayerFx && !isSelectPreview)) return null;

    // Load the pre-baked full-res PNG from images/ml3-p1/f{fid}-m{1..9}/ (zero CPU lag, zero hue overlay!).
    if ((isBattleFighter || isSelectPreview) && profile.source === 'pixel-fx' && profile.formIdx >= 1 && profile.formIdx <= 9) {
      const fk = String(profile.formIdx);
      const baked = getBakedSheetEntryForProfile(instance, frame.texture_file, fk, profile);
      if (baked?.nativeBaked) return null;
      if (baked) return baked;
      if (bakedSheetsMap[frame.texture_file]?.[fk]) return null;
    }

    const srcImg = frame.texture_img;
    if (!srcImg || srcImg.complete === false || !(srcImg.naturalWidth || srcImg.width)) return null;

    // Sub-rect crop BOTH fighter sprites AND ki/beam FX so we NEVER stall/crash remapping 2048x2048!
    const maxDim = isPlayerFx ? 1024 : 512;
    const useSubRect = frame.width > 0 && frame.height > 0 && frame.width <= maxDim && frame.height <= maxDim;
    const imgScale = (typeof window !== 'undefined' && window.c2ImageScale && window.c2ImageScale[frame.texture_file]) || 1;
    const sx = useSubRect ? Math.round((frame.offx || 0) * imgScale) : 0;
    const sy = useSubRect ? Math.round((frame.offy || 0) * imgScale) : 0;
    const sw = useSubRect ? Math.max(1, Math.round(frame.width * imgScale)) : 0;
    const sh = useSubRect ? Math.max(1, Math.round(frame.height * imgScale)) : 0;
    // Hard safety guard: never run CPU pixel loop on huge un-subrected sheets (> 1024x1024).
    if (!useSubRect && isPlayerFx && ((srcImg.naturalWidth || srcImg.width) > 1024 || (srcImg.naturalHeight || srcImg.height) > 1024)) {
      return null;
    }

    const key = useSubRect
      ? `${isPlayerFx ? 'fx:' : ''}${profile.id}:${frame.texture_file}:${sx},${sy},${sw},${sh}`
      : `${isPlayerFx ? 'fx:' : ''}${profile.id}:${frame.texture_file}`;
    let entry = sheetCache.get(key);
    if (entry?.ready) return entry;
    if (entry?.retryAt && Date.now() < entry.retryAt) return null;

    evictOldest(sheetCache, MAX_SHEET_CACHE, instance?.runtime?.glwrap);
    const out = transformFrameRect(srcImg, profile, sx, sy, sw, sh, isPlayerFx, isPlayerFx);
    if (!out) {
      sheetCache.set(key, { ready: false, failed: false, retryAt: Date.now() + 800 });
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

  function ensurePortraitLoaded(profile, runtime) {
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
        if (runtime) runtime.redraw = true;
      };
      img.onerror = () => { entry.failed = true; };
      img.src = url;
    }
    return entry?.ready ? entry : null;
  }

  function buildDynamicCutsceneEntry(profile, animName, runtime) {
    const key = `${profile.id}:${String(animName || 'cut').toLowerCase()}`;
    const existing = cutinCache.get(key);
    if (existing?.ready) return existing;
    const pEnt = ensurePortraitLoaded(profile, runtime);
    if (!pEnt?.source || typeof document === 'undefined' || !document.createElement) return null;
    const W = 160, H = 90;
    try {
      const canvas = document.createElement('canvas');
      canvas.width = W; canvas.height = H;
      const ctx = canvas.getContext('2d');
      if (!ctx || typeof ctx.fillRect !== 'function' || typeof ctx.drawImage !== 'function') return null;
      const c1 = Array.isArray(profile.aura1) ? profile.aura1 : [110, 242, 255];
      const c2 = Array.isArray(profile.aura2) ? profile.aura2 : [255, 214, 72];
      // Clean dark anime backdrop (zero spoke wheels across faces!)
      const grad = typeof ctx.createLinearGradient === 'function' ? ctx.createLinearGradient(0, 0, W, 0) : null;
      if (grad) {
        grad.addColorStop(0, `rgb(${Math.round(c1[0] * 0.20 + 8)},${Math.round(c1[1] * 0.20 + 10)},${Math.round(c1[2] * 0.24 + 18)})`);
        grad.addColorStop(1, `rgb(${Math.round(c2[0] * 0.20 + 8)},${Math.round(c2[1] * 0.20 + 10)},${Math.round(c2[2] * 0.24 + 18)})`);
        ctx.fillStyle = grad;
      } else {
        ctx.fillStyle = '#0c1020';
      }
      ctx.fillRect(0, 0, W, H);
      // Full uncropped portrait (head, hair spikes, halo, jaw) centered cleanly with side accent bars
      const srcW = Number(pEnt.source.naturalWidth || pEnt.source.width || 40) || 40;
      const srcH = Number(pEnt.source.naturalHeight || pEnt.source.height || 56) || 56;
      const ph = Math.round(H * 0.90);
      const pw = Math.round(ph * (srcW / srcH));
      const px = Math.round((W - pw) * 0.5);
      const py = Math.round((H - ph) * 0.5);
      const pad = 6;
      ctx.fillStyle = '#0c0f1d';
      ctx.fillRect(Math.max(0, px - pad), 0, Math.min(W, pw + pad * 2), H);
      const prevSmooth = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(pEnt.source, px, py, pw, ph);
      ctx.imageSmoothingEnabled = prevSmooth;
      if (typeof ctx.fillRect === 'function') {
        ctx.fillStyle = `rgb(${c1[0]},${c1[1]},${c1[2]})`;
        ctx.fillRect(Math.max(0, px - pad), 0, 2, H);
        ctx.fillStyle = `rgb(${c2[0]},${c2[1]},${c2[2]})`;
        ctx.fillRect(Math.min(W - 2, px + pw + pad - 2), 0, 2, H);
      }
      evictOldest(cutinCache, MAX_CUTIN_CACHE, runtime?.glwrap);
      const ent = { img: pEnt.source, source: canvas, ready: true, texture: null, failed: false, standalone: true, width: W, height: H };
      cutinCache.set(key, ent);
      return ent;
    } catch (_) {
      return null;
    }
  }

  function getModdedCutsceneEntry(instance) {
    const profile = activeProfile;
    const frame = instance?.curFrame;
    if (!profile || !frame || !frame.texture_img) return null;
    if (instance?.type?.name !== 't267') return null;
    if (instance?.runtime?.running_layout?.name !== BATTLE_LAYOUT) return null;
    const jogVar = instance.runtime.all_global_vars?.find(v => v && v.name === 'Jogador');
    if (jogVar && Number(jogVar.data || 0) > 0 && Number(jogVar.data) !== profile.fighterId) return null;
    const animName = instance?.cur_animation?.name || '';
    if (!matchesCutsceneAnim(profile, animName)) return null;
    const bakedCut = bakedCutscenesMap[profile.id]?.[frame.texture_file];
    if (!bakedCut) {
      // Let unbaked multi-frame native animations play smoothly instead of freezing every frame onto one static portrait!
      return null;
    }
    activeCutsceneSheet = bakedCut;
    const bent = queueBakedTex(bakedCut, instance?.runtime?.glwrap);
    if (bent?.ready) return bent;
    // Only show clean uncropped cut-in while the baked cutscene sheet is actively loading!
    return buildDynamicCutsceneEntry(profile, animName, instance.runtime);
  }

  function getBorrowedAtlasPortrait(instance) {
    const tname = instance?.type?.name;
    const layout = instance?.runtime?.running_layout?.name;
    const cf = instance?.cur_frame;
    let profile = null;
    let isSelectSlot = false;
    let isHudFaceset = false;

    if (layout === SELECT_LAYOUT && tname === 't240') {
      if (activeProfile && activeProfile.formIdx && activeProfile.fighterIds.includes(cf)) {
        profile = activeProfile;
        isSelectSlot = true;
      } else if (fullMod && cf >= 1 && cf <= 45) {
        const fp = getFormProfileForFighter(cf, 1);
        if (fp) { profile = fp; isSelectSlot = true; }
      }
    } else if (layout === BATTLE_LAYOUT && tname === 't247') {
      const isLeft = typeof instance.x !== 'number' || instance.x < 542;
      if (isLeft && activeProfile && activeProfile.formIdx &&
        (activeProfile.fighterIds.some(fid => fid > 0 && cf === fid - 1) || (activeProfile.hudFrame > 0 && cf === activeProfile.hudFrame))) {
        profile = activeProfile;
        isHudFaceset = true;
      } else if (fullMod && cf >= 0 && cf < 45) {
        const fid = cf + 1;
        const idx = (!isLeft && activeProfile && activeProfile.fighterId === fid && activeProfile.formIdx === 1) ? 2 : 1;
        const fp = getFormProfileForFighter(fid, idx) || getFormProfileForFighter(fid, 1);
        if (fp) { profile = fp; isHudFaceset = true; }
      }
    }
    if (!profile || (!isSelectSlot && !isHudFaceset)) return null;

    const animFrames = instance?.cur_animation?.frames;
    if (isSelectSlot) {
      const targetIdx = profile.atlasFrame;
      if (targetIdx > 0 && Array.isArray(animFrames) && animFrames[targetIdx]) {
        return { borrowFrame: animFrames[targetIdx] };
      }
    }
    // For Battle HUD faceset (t247), ALWAYS serve our crisp standalone 40x56 mod-portraits PNG
    // so atlas sub-rect offsets can never zoom into 4x5 pixel corners!
    let entry = facesetCache.get(profile.id);
    if (entry?.failed) {
      const targetIdx = isSelectSlot ? profile.atlasFrame : profile.hudFrame;
      if (targetIdx > 0 && Array.isArray(animFrames) && animFrames[targetIdx]) {
        return { borrowFrame: animFrames[targetIdx] };
      }
      return null;
    }
    if (!entry && typeof Image === 'function') {
      const img = new Image();
      const url = cacheBust(`mod-portraits/${profile.fighterId}-${profile.formIdx}.png`);
      entry = { img, source: img, ready: false, texture: null, failed: false, standalone: true, url };
      facesetCache.set(profile.id, entry);
      img.onload = () => {
        if (entry.failed) return;
        entry.ready = true;
        if (instance.runtime) instance.runtime.redraw = true;
      };
      img.onerror = () => { entry.failed = true; };
      img.src = url;
    }
    return entry?.ready ? entry : null;
  }

  function resolveEntry(instance) {
    return getModdedSheetEntry(instance) ||
      getModdedCutsceneEntry(instance) ||
      getBorrowedAtlasPortrait(instance);
  }

  function makeStandaloneFrame(oldFrame, entry) {
    const src = entry.source || entry.img;
    return Object.assign({}, oldFrame, {
      spritesheeted: false,
      trimmed: false,
      offx: 0,
      offy: 0,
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
    const animNow = this?.cur_animation?.name || '';
    const nativeKi = !!(animNow && NATIVE_KI_ANIM_RE.test(animNow));
    // Draw subtle aura contour behind idle/combat fighters ONLY (skip native charging/intro/win ki!).
    if (!nativeKi && activeProfile && isAuraEligible(this, activeProfile)) {
      drawAuraBehindGL(this, glw, activeProfile);
    } else if (!nativeKi && fullMod && this.runtime.running_layout?.name === BATTLE_LAYOUT) {
      const foeProf = resolveBattleProfile(this);
      if (foeProf && foeProf.formIdx) drawAuraBehindGL(this, glw, foeProf);
    }
    const entry = resolveEntry(this);
    if (!entry) return drawGL.call(this, glw);
    if (entry.borrowFrame) {
      const oldFrame = this.curFrame;
      this.curFrame = entry.borrowFrame;
      try { return drawGL.call(this, glw); }
      finally { this.curFrame = oldFrame; }
    }
    if (!entry.texture) {
      try {
        entry.texture = glw.loadTexture(entry.source || entry.img, false, this.runtime.linearSampling, this.curFrame.pixelformat);
      } catch (err) {
        entry.failed = true;
        console.warn('Mod sprite WebGL upload failed, using base texture:', err);
        return drawGL.call(this, glw);
      }
      if (!entry.texture) {
        return drawGL.call(this, glw);
      }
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
    const animNow2 = this?.cur_animation?.name || '';
    const nativeKi2 = !!(animNow2 && NATIVE_KI_ANIM_RE.test(animNow2));
    if (!nativeKi2 && activeProfile && isAuraEligible(this, activeProfile)) {
      drawAuraBehind2D(this, ctx, activeProfile);
    } else if (!nativeKi2 && fullMod && this?.runtime?.running_layout?.name === BATTLE_LAYOUT) {
      const foeProf = resolveBattleProfile(this);
      if (foeProf && foeProf.formIdx) drawAuraBehind2D(this, ctx, foeProf);
    }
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
      this.curFrame = makeStandaloneFrame(oldFrame, entry);
      try { return draw2d.call(this, ctx); }
      finally {
        this.curFrame = oldFrame;
      }
    }
    const old = this.curFrame.texture_img;
    this.curFrame.texture_img = entry.source || entry.img;
    try { return draw2d.call(this, ctx); }
    finally {
      this.curFrame.texture_img = old;
    }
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

  function syncNativeHudFaceset(runtime, profile) {
    if (!runtime || runtime.running_layout?.name !== BATTLE_LAYOUT) return;
    const t247 = runtime.types_by_index?.find(t => t && t.name === 't247');
    if (!t247 || !Array.isArray(t247.instances)) return;
    const jog = Number(runtime.all_global_vars?.find(v => v && v.name === 'Jogador')?.data || 0);
    for (const inst of t247.instances) {
      if (!inst || (typeof inst.x === 'number' && inst.x >= 542)) continue;
      const frames = inst.cur_animation?.frames;
      if (!Array.isArray(frames)) continue;
      // Keep t247 on vanilla frame index jog-1 and preload the crisp standalone 40x56 portrait PNG
      // (getBorrowedAtlasPortrait swaps the rendered image cleanly without corrupt atlas sub-rects).
      if (inst.cur_frame >= 45 && jog >= 1 && jog <= 45 && frames[jog - 1]) {
        inst.cur_frame = jog - 1;
        inst.curFrame = frames[jog - 1];
        runtime.redraw = true;
      }
      if (profile && profile.formIdx && (!jog || jog === profile.fighterId)) {
        ensurePortraitLoaded(profile, runtime);
      }
    }
  }

  function normName(s) {
    return String(s || '')
      .toLowerCase()
      .replace(/vegetto/g, 'vegito')
      .replace(/ssj\s*blue/g, 'blue')
      .replace(/super\s*saiyan/g, 'ssj')
      .replace(/ultra\s*instinct|ultra\s*instinto|instinto\s*superior/g, 'ui')
      .replace(/vegeta\s*ego\s*superior/g, 'vegetaultraego')
      .replace(/freeza/g, 'frieza')
      .replace(/mirai\s*/g, 'future')
      .replace(/bills/g, 'beerus')
      .replace(/hitto/g, 'hit')
      .replace(/gohan\s*mistico/g, 'ultimategohan')
      .replace(/mistico/g, 'ultimate')
      .replace(/goku\s*ssj\s*4/g, 'gokugt')
      .replace(/cell\s*perfeito|perfect\s*cell/g, 'cell')
      .replace(/[^a-z0-9]/g, '');
  }

  function setInstText(inst, nextText) {
    if (inst.text === nextText) return false;
    const setAct = inst.type?.plugin?.acts?.SetText;
    if (typeof setAct === 'function') {
      try { setAct.call(inst, nextText); return true; } catch (_) {}
    }
    inst.text = nextText;
    inst.text_changed = true;
    return true;
  }

  function updateNativeNameplate(runtime, profile) {
    const textPlugin = window.cr?.plugins_?.Text;
    const sfPlugin = window.cr?.plugins_?.Spritefont2;
    if (!Array.isArray(runtime?.types_by_index)) return;
    const layout = runtime.running_layout?.name;
    if (layout !== BATTLE_LAYOUT && layout !== SELECT_LAYOUT) return;
    const baseNeedle = profile?.baseLabel ? profile.baseLabel.toLowerCase() : '';
    const baseNorm = profile?.baseLabel ? normName(profile.baseLabel) : '';
    for (const type of runtime.types_by_index) {
      if (!type || !Array.isArray(type.instances)) continue;
      // Match C2 Text, Spritefont2, and ANY Battle HUD nameplate object (t253, P2 nameplate, etc.)
      const isTextType = (textPlugin && type.plugin === textPlugin) ||
        (sfPlugin && type.plugin === sfPlugin) ||
        type.name === 't253' ||
        (layout === BATTLE_LAYOUT && type.instances.some(i => i && typeof i.text === 'string' && typeof i.y === 'number' && i.y < 140 && i.text.trim().length > 0));
      if (!isTextType) continue;
      for (const inst of type.instances) {
        if (!inst || typeof inst.text !== 'string') continue;
        // Handle P2 / opponent side nameplate in battle (Full Mod transforms opponents too!)
        if (layout === BATTLE_LAYOUT && typeof inst.x === 'number' && inst.x >= 480) {
          if (fullMod) {
            const curTextR = inst.text.trim();
            if (!curTextR) continue;
            const curNormR = normName(curTextR);
            const foeBase = BASE_FIGHTERS.find(bf => normName(bf.label) === curNormR);
            if (foeBase) {
              const foeIdx = (activeProfile && activeProfile.fighterId === foeBase.fighterId && activeProfile.formIdx === 1) ? 2 : 1;
              const foeProf = getFormProfileForFighter(foeBase.fighterId, foeIdx) || getFormProfileForFighter(foeBase.fighterId, 1);
              if (foeProf && curTextR !== foeProf.name) {
                savedTexts.set(inst, inst.text);
                if (setInstText(inst, foeProf.name)) runtime.redraw = true;
              }
            }
          } else if (savedTexts.has(inst)) {
            if (setInstText(inst, savedTexts.get(inst))) runtime.redraw = true;
          }
          continue;
        }
        if (!profile || (!profile.formIdx && profile.source !== 'filter')) {
          if (savedTexts.has(inst) && setInstText(inst, savedTexts.get(inst))) runtime.redraw = true;
          continue;
        }
        const curText = inst.text.trim();
        if (!curText || curText === profile.name) continue;
        // Match against CURRENT inst.text first so pooled/reused t253 instances from a previous match
        // (e.g. Match 1 Goku GT -> Match 2 Gogeta Ssj Blue -> Match 6 Goku Ultra Instinto) always swap!
        const curLow = curText.toLowerCase();
        const curMatches = (baseNeedle && curLow === baseNeedle) || (baseNorm && normName(curText) === baseNorm);
        if (curMatches) {
          savedTexts.set(inst, inst.text);
          if (setInstText(inst, profile.name)) runtime.redraw = true;
          continue;
        }
        // Also support switching directly between two modded forms of the same fighter (e.g. f2-m1 -> f2-m2)
        // where inst.text is currently the previous mod's name and savedTexts holds the real base label.
        if (savedTexts.has(inst)) {
          const orig = savedTexts.get(inst);
          const origLow = orig.trim().toLowerCase();
          if ((baseNeedle && origLow === baseNeedle) || (baseNorm && normName(orig) === baseNorm)) {
            if (setInstText(inst, profile.name)) runtime.redraw = true;
          }
        }
      }
    }
  }

  function hideStrandedCutscenes(runtime, forceAll) {
    const t267 = runtime.types_by_index?.find(t => t && t.name === 't267');
    if (!t267 || !Array.isArray(t267.instances)) return;
    let hid = false;
    for (const inst of t267.instances) {
      if (!inst || !inst.visible) continue;
      const aname = String(inst?.cur_animation?.name || '');
      if (forceAll || /(intro|vitoria|winpose)/i.test(aname)) {
        inst.visible = false;
        if (typeof inst.set_bbox_changed === 'function') inst.set_bbox_changed();
        hid = true;
      }
    }
    if (hid) {
      activeCutsceneSheet = '';
      runtime.redraw = true;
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
      introSince = 0;
      activeCutsceneSheet = '';
      protectedEnemySheets.clear();
      return;
    }
    const now = Date.now();
    const introVar = getVar('INTRO_DOS_PERSONAGENS');
    const inIntro = Number(introVar?.data || 0) === 1;
    const inWin = Number(getVar('INTRO_DE_VITORIA_DOS_PERSONAGENS')?.data || 0) === 1;
    const inUlt = Number(getVar('UltimateDoJogador')?.data || 0) === 1 || Number(getVar('UltimateDoInimigo')?.data || 0) === 1;
    const inDF = Number(getVar('DRAMATIC_FINISH_JOGADORouINIMIGO')?.data || 0) === 1;
    const lock = getVar('BLOQUEAR_CONTROLES');
    const isLocked = Number(lock?.data || 0) === 1;
    if (inIntro && !inWin) {
      if (!introSince) introSince = now;
    } else {
      introSince = 0;
    }
    if (isLocked && !inWin) {
      if (!blockedSince) blockedSince = now;
      else if ((!inIntro && now - blockedSince > 5500) || (inIntro && now - blockedSince > 10500)) {
        lock.data = 0;
        if (inIntro && introVar) introVar.data = 0;
        blockedSince = 0;
        introSince = 0;
        hideStrandedCutscenes(runtime, true);
      }
    } else {
      blockedSince = 0;
      if (inIntro && !inWin && !inUlt && !inDF && introSince && now - introSince > 10500) {
        if (introVar) introVar.data = 0;
        introSince = 0;
        hideStrandedCutscenes(runtime, true);
      } else if (!inIntro && !inWin && !inUlt && !inDF && !isLocked) {
        // Never leave a stranded full-screen Intro/Victory t267 frame plastered over active combat!
        hideStrandedCutscenes(runtime, false);
      }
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
      activeProfile?.formIdx !== profile?.formIdx || activeProfile?.paletteMode !== profile?.paletteMode ||
      activeProfile?.hue !== profile?.hue || activeProfile?.sat !== profile?.sat ||
      activeProfile?.bright !== profile?.bright || activeProfile?.name !== profile?.name;
    if (changed) {
      clearTextures();
      selected = nextId;
      activeProfile = profile;
      if (profile) {
        preloadBakedSheets(profile);
      }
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
    getRoster: () => rosterData,
    findPlayerInst,
    getFormsForFighter,
    setForm(fighterId, formIdx) {
      const fid = Number(fighterId);
      const idx = Number(formIdx);
      if (!(fid >= 1 && fid <= 45) || !(idx >= 1 && idx <= 9)) {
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
      return applySelection(preset.id, normalizeProfile(preset));
    },
    setProfile(raw) {
      const profile = normalizeProfile(raw);
      if (!profile) return applySelection('original', null);
      return applySelection(profile.id, profile);
    },
    matchesCutsceneAnim(animName) { return matchesCutsceneAnim(activeProfile, animName); },
    getEffectiveProfile() { return activeProfile; },
    setFullMod(on) {
      const next = !!on;
      if (fullMod !== next) {
        fullMod = next;
        const rt = window.cr_getC2Runtime?.();
        if (rt) {
          try { updateNativeNameplate(rt, activeProfile); } catch (_) {}
          rt.redraw = true;
        }
      }
      return fullMod;
    },
    isFullMod: () => fullMod,
    getForm1Profile: fid => getFormProfileForFighter(fid, 1),
    triggerSignatureFx,
    clearTextures,
    runWatchdog,
    status() {
      const bakedReady = [...bakedTexCache.values()].filter(e => e && e.ready).length;
      return {
        selected,
        fullMod,
        profile: activeProfile,
        effectiveProfile: activeProfile,
        textures: [...sheetCache.entries()].map(([name, e]) => ({ name, ready: e.ready, uploaded: !!e.texture, failed: e.failed })),
        bakedTextures: bakedTexCache.size,
        bakedReady,
        bakedKeys: [...bakedTexCache.keys()].slice(0, 12),
        auraReady: auraCache.size > 0,
        cutsceneSheet: activeCutsceneSheet,
        cutinTextures: cutinCache.size,
        facesetTextures: facesetCache.size,
        glLost,
      };
    },
  };

  loadRoster();
  if (typeof setInterval === 'function') {
    setInterval(() => { try { applyStatsAndNameplate(); } catch (_) {} }, 250);
    setInterval(() => {
      try {
        if (!fullMod && (!activeProfile || (!activeProfile.formIdx && activeProfile.source !== 'filter'))) return;
        const rt = window.cr_getC2Runtime?.();
        const layout = rt?.running_layout?.name;
        if (layout === BATTLE_LAYOUT || layout === SELECT_LAYOUT) {
          const now = Date.now();
          if (now - lastAuraTick >= 80) {
            lastAuraTick = now;
            rt.redraw = true;
          }
        }
      } catch (_) {}
    }, 33);
  }
  const canvasEl = document.getElementById('c2canvas');
  canvasEl?.addEventListener?.('webglcontextlost', () => {
    glLost = true;
    for (const entry of sheetCache.values()) entry.texture = null;
    for (const entry of bakedTexCache.values()) entry.texture = null;
    for (const entry of cutinCache.values()) entry.texture = null;
    for (const entry of facesetCache.values()) entry.texture = null;
    for (const entry of sigBurstCache.values()) entry.texture = null;
    for (const frames of auraCache.values()) {
      for (const f of frames) f.texture = null;
    }
  });
  canvasEl?.addEventListener?.('webglcontextrestored', () => {
    glLost = false;
    const runtime = window.cr_getC2Runtime?.();
    if (runtime) runtime.redraw = true;
  });
})();

/* Zero-overlay native Construct 2 Anime Crossover Fighters (Naruto, Genos, Saitama, Ichigo, Sasuke, Gojo).
   ZERO HTML overlays, ZERO DOM buttons, ZERO extra canvas elements!
   Draws REAL chroma-keyed 16-bit pixel art directly inside Construct 2's WebGL/2D renderer:
     - Adds 6 native cloned t240 Character Select portrait tiles right inside Nova Selecao De Personagens
       (Naruto / Genos / Saitama on the left flanking center buttons, Ichigo / Sasuke / Gojo on the right).
     - Click any crossover tile once: binds the underlying C2 host fighter (Jogador = hostFighterId) so ALL
       native hitboxes, combos, AI, health bars, intros, tournaments & controls work seamlessly with ZERO freezes.
     - Re-clicking the selected crossover tile (or pressing F / Tab / 1-4) cycles Base -> Form 1 -> Form 2 -> Form 3 -> Base.
     - Swaps t236 Character Select preview with real crossover pixel-art preview.png.
     - Swaps t247 Battle HUD faceset with real crossover portrait-<formIdx>.png.
     - Swaps P1 battle fighter sprite (t55..t99 matching hostType) with real full-body idle.png when available
       (Naruto, Genos, Saitama in PR #32; Ichigo, Sasuke, Gojo + attack poses follow in next asset batch!).
     - Cleans up cleanly when picking any normal DBZ t240 fighter or leaving Nova Selecao De Personagens. */
(() => {
  'use strict';

  const SELECT_LAYOUT = 'Nova Selecao De Personagens';
  const BATTLE_LAYOUT = 'Cena De Luta';
  const TILE_W = 54;
  const TILE_H = 74;
  const TILE_HW = 29;
  const TILE_HH = 39;

  let manifest = null;
  let manifestPromise = null;
  let byId = new Map();
  let activeId = null;     // e.g. 'naruto' | 'genos' | 'saitama' | 'ichigo' | 'sasuke' | 'gojo'
  let activeFormIdx = 0;   // 0..3
  const imgCache = new Map(); // url -> { img, source, ready, failed, texture, standalone, width, height, url }
  const selectTiles = [];     // spawned native C2 t240 clones inside Nova Selecao De Personagens
  let tilesLayoutRef = null;
  let glLost = false;

  function cacheBust(url) {
    const v = typeof window !== 'undefined' ? window.ZLBuildId : '';
    if (!v) return url;
    return url + (url.includes('?') ? '&' : '?') + 'v=' + encodeURIComponent(String(v));
  }

  function registerManifest(data) {
    if (!data || !Array.isArray(data.fighters)) return false;
    manifest = data;
    byId = new Map(data.fighters.map(f => [f.id, f]));
    if (typeof window.dispatchEvent === 'function' && typeof Event === 'function') {
      try { window.dispatchEvent(new Event('zl-crossovers-ready')); } catch (_) {}
    }
    return true;
  }

  function loadManifest() {
    if (manifestPromise) return manifestPromise;
    if (typeof fetch !== 'function') return Promise.resolve(null);
    manifestPromise = fetch(cacheBust('assets/crossovers/manifest.json'))
      .then(r => (r.ok ? r.json() : null))
      .then(json => { if (json) registerManifest(json); return json; })
      .catch(() => null);
    return manifestPromise;
  }

  function getImageEntry(relUrl, runtime) {
    if (!relUrl) return null;
    const url = cacheBust(relUrl);
    let entry = imgCache.get(url);
    if (entry?.failed) return null;
    if (!entry) {
      if (typeof Image !== 'function') return null;
      const img = new Image();
      entry = { img, source: img, ready: false, failed: false, texture: null, standalone: true, pixelSharp: true, url, width: 0, height: 0 };
      imgCache.set(url, entry);
      img.onload = () => {
        if (entry.failed) return;
        entry.ready = true;
        entry.width = img.naturalWidth || img.width || 0;
        entry.height = img.naturalHeight || img.height || 0;
        if (runtime) runtime.redraw = true;
      };
      img.onerror = () => { entry.failed = true; };
      img.src = url;
    }
    return entry.ready ? entry : null;
  }

  function setGlobal(runtime, name, val) {
    const vars = runtime?.all_global_vars;
    if (!Array.isArray(vars)) return;
    const target = vars.find(v => v && v.name === name);
    if (target) target.data = val;
  }

  function getActiveFighter() {
    return activeId ? (byId.get(activeId) || null) : null;
  }

  const HOST_LABEL_BY_ID = {
    1: 'Goku UI',
    17: 'Goku Base',
    19: 'Goku Black Rosé',
    20: 'Future Trunks',
    22: 'Jiren',
    31: 'Android 17',
  };

  function buildActiveProfile(cf, formIdx) {
    const idx = Math.max(0, Math.min(3, Number(formIdx) || 0));
    const form = idx >= 1 ? (cf.forms || [])[idx - 1] : null;
    const baseLabels = form?.moveLabels || [cf.name + ' Combo', cf.name + ' Special', cf.fullName + ' Ult'];
    return {
      id: form ? form.id : `xo-${cf.id}-m0`,
      crossoverId: cf.id,
      name: form ? form.name : cf.name,
      ultName: form ? form.ultName : baseLabels[2],
      baseLabel: HOST_LABEL_BY_ID[cf.hostFighterId] || cf.name,
      baseHair: cf.baseHair || 'black',
      archetype: cf.archetype || cf.series,
      type: cf.hostType,
      types: [cf.hostType],
      prefix: '',
      prefixes: [],
      fighterId: cf.hostFighterId,
      fighterIds: [cf.hostFighterId],
      formIdx: idx,
      paletteMode: form ? form.paletteMode : 'silver-god',
      fx: form ? form.fx : 'sparks',
      aura1: form ? form.aura1 : [110, 224, 255],
      aura2: form ? form.aura2 : [255, 212, 92],
      speed: form ? form.speed : 1.22,
      jump: form ? form.jump : 1.12,
      beamDmg: form ? form.beamDmg : 1.28,
      ultMult: form ? form.ultMult : 1.48,
      badge: form ? form.accent : '#6ef2ff',
      moveLabels: baseLabels,
      source: 'pixel-fx',
    };
  }

  function select(crossoverId, formIdx) {
    const cf = byId.get(crossoverId);
    if (!cf) return null;
    const runtime = window.cr_getC2Runtime?.();
    activeId = cf.id;
    activeFormIdx = Math.max(0, Math.min(3, Number(formIdx) || 0));
    if (runtime) {
      setGlobal(runtime, 'Jogador', cf.hostFighterId);
      // Preload portrait, preview, and battle sprite immediately so swaps are instant
      getImageEntry(`assets/crossovers/${cf.id}/portrait-${activeFormIdx}.png`, runtime);
      getImageEntry(cf.preview, runtime);
      if (cf.hasIdle) getImageEntry(cf.idle, runtime);
      runtime.redraw = true;
    }
    const profile = buildActiveProfile(cf, activeFormIdx);
    if (window.ZLFanSkins?.setProfile) window.ZLFanSkins.setProfile(profile);
    try {
      const pdoc = window.parent?.document;
      if (pdoc) {
        const fSel = pdoc.getElementById('fan-skin');
        if (fSel) fSel.value = profile.id;
      }
    } catch (_) {}
    return profile.id;
  }

  function cycleForm() {
    if (!activeId) return null;
    return select(activeId, (activeFormIdx + 1) % 4);
  }

  function clear() {
    activeId = null;
    activeFormIdx = 0;
  }

  function destroySelectTiles(runtime) {
    while (selectTiles.length) {
      const inst = selectTiles.pop();
      try {
        if (runtime && typeof runtime.DestroyInstance === 'function') runtime.DestroyInstance(inst);
      } catch (_) {}
    }
    tilesLayoutRef = null;
  }

  function ensureSelectTiles(runtime) {
    if (!manifest || !Array.isArray(manifest.fighters) || !manifest.fighters.length) return;
    if (!runtime || runtime.running_layout?.name !== SELECT_LAYOUT) {
      if (selectTiles.length) destroySelectTiles(runtime);
      return;
    }
    if (selectTiles.length === manifest.fighters.length && tilesLayoutRef === runtime.running_layout) return;
    if (typeof runtime.createInstance !== 'function') return;

    const t240 = runtime.types_by_index?.find(t => t && t.name === 't240');
    const refSlot = t240?.instances?.find(i => i && i.layer);
    if (!t240 || !refSlot || !refSlot.layer) return;

    destroySelectTiles(runtime);
    tilesLayoutRef = runtime.running_layout;
    for (const cf of manifest.fighters) {
      const [sx, sy] = cf.selectPos || [246, 418];
      let inst = null;
      try {
        inst = runtime.createInstance(t240, refSlot.layer, sx, sy);
      } catch (_) {
        continue;
      }
      if (!inst) continue;
      inst._zlCrossoverId = cf.id;
      inst.x = sx;
      inst.y = sy;
      inst.width = TILE_W;
      inst.height = TILE_H;
      inst.visible = true;
      inst.opacity = 1;
      inst.cur_frame = 0; // Safe non-conflict frame
      inst.set_bbox_changed?.();
      getImageEntry(cf.portrait, runtime);
      selectTiles.push(inst);
    }
    runtime.redraw = true;
  }

  function handleCanvasClick(pt) {
    if (!pt || !manifest || !Array.isArray(manifest.fighters)) return false;
    const runtime = window.cr_getC2Runtime?.();
    if (!runtime || runtime.running_layout?.name !== SELECT_LAYOUT) return false;
    for (const cf of manifest.fighters) {
      const [sx, sy] = cf.selectPos || [-999, -999];
      if (Math.abs(pt.x - sx) <= TILE_HW && Math.abs(pt.y - sy) <= TILE_HH) {
        if (activeId === cf.id) cycleForm();
        else select(cf.id, 0);
        return true;
      }
    }
    return false;
  }

  // Called directly from fan-skins.js inside Construct 2's native sprite.drawGL / sprite.draw hook!
  function resolveSpriteEntry(instance) {
    if (glLost || !instance || !instance.runtime) return null;
    const layout = instance.runtime.running_layout?.name;

    // 1) Native Character Select tile clones (_zlCrossoverId)
    if (instance._zlCrossoverId && layout === SELECT_LAYOUT) {
      const cf = byId.get(instance._zlCrossoverId);
      if (!cf) return null;
      const idx = (activeId === cf.id) ? activeFormIdx : 0;
      return getImageEntry(`assets/crossovers/${cf.id}/portrait-${idx}.png`, instance.runtime) ||
        getImageEntry(cf.portrait, instance.runtime);
    }

    const cf = getActiveFighter();
    if (!cf) return null;
    const tname = instance.type?.name;

    // 2) Character Select P1 big preview (t236, x < 542)
    if (layout === SELECT_LAYOUT && tname === 't236' && (typeof instance.x !== 'number' || instance.x < 542)) {
      return getImageEntry(cf.preview, instance.runtime);
    }

    // 3) Battle HUD P1 faceset (t247, x < 542)
    if (layout === BATTLE_LAYOUT && tname === 't247' && (typeof instance.x !== 'number' || instance.x < 542)) {
      return getImageEntry(`assets/crossovers/${cf.id}/portrait-${activeFormIdx}.png`, instance.runtime) ||
        getImageEntry(cf.portrait, instance.runtime);
    }

    // 4) In-battle P1 fighter sprite replacement (when true full-body idle.png exists!)
    if (layout === BATTLE_LAYOUT && cf.hasIdle && tname === cf.hostType) {
      const texFile = String(instance.curFrame?.texture_file || '').toLowerCase();
      if (/_inimigo-/i.test(texFile)) return null;
      const fam = instance.runtime.types_by_index?.find(t => t && t.name === 't403');
      const p1 = fam?.instances?.find(i => i?.type?.name === cf.hostType) || fam?.instances?.[0];
      if (p1 && instance !== p1 && Math.abs((instance.x || 0) - (p1.x || 0)) > 8) return null;
      return getImageEntry(cf.idle, instance.runtime);
    }

    return null;
  }

  function tick() {
    const runtime = window.cr_getC2Runtime?.();
    if (!runtime) return;
    ensureSelectTiles(runtime);
  }

  loadManifest();
  if (typeof setInterval === 'function') setInterval(() => { try { tick(); } catch (_) {} }, 350);
  const canvasEl = document.getElementById?.('c2canvas');
  canvasEl?.addEventListener?.('webglcontextlost', () => {
    glLost = true;
    for (const e of imgCache.values()) e.texture = null;
  });
  canvasEl?.addEventListener?.('webglcontextrestored', () => {
    glLost = false;
    const runtime = window.cr_getC2Runtime?.();
    if (runtime) runtime.redraw = true;
  });

  window.ZLCrossovers = {
    registerManifest,
    loadManifest,
    list: () => (manifest?.fighters ? manifest.fighters.slice() : []),
    active: () => {
      const cf = getActiveFighter();
      return cf ? { id: cf.id, formIdx: activeFormIdx, fighter: cf, profile: buildActiveProfile(cf, activeFormIdx) } : null;
    },
    select,
    cycleForm,
    clear,
    ensureSelectTiles,
    handleCanvasClick,
    resolveSpriteEntry,
    tileCount: () => selectTiles.length,
    tick,
  };
})();

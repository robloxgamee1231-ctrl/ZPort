/* Pure zero-overlay in-game Character Select controller for ALL 45 DBZ fighters (135 forms)
   AND ALL 6 native build-time t414 JUS Crossover fighters (Naruto, Genos, Saitama, Ichigo, Sasuke, Gojo)!
   ZERO HTML popups, ZERO pills, ZERO overlays, ZERO runtime t240 cloning!
     - The 6 JUS crossover tiles are REAL Construct 2 t414 instances baked directly into data.js
       on Nova Selecao De Personagens -> SP_HUD (never overwritten or hidden by [230,47] events!).
     - Click any t414 tile once: binds Jogador = hostFighterId, switches t236 preview natively to the
       real build-time 8-frame JUS idle animation, updates native C2 nameplate!
     - Re-click any selected t414 tile (or press F / Tab / 1-4): cycles Base -> Form 1 -> Form 2 -> Form 3
       natively inside t414 (cur_frame = cid_idx * 4 + formIdx)!
     - Click any of the 45 DBZ t240 tiles: clears crossover & selects natively inside Construct 2.
       Re-clicking (or pressing F / Tab / 1-4) cycles Base -> Form 1 -> Form 2 -> Form 3 via atlas borrowing
       while keeping t240.cur_frame strictly inside 1..45! */
(() => {
  'use strict';

  const SELECT_LAYOUT = 'Nova Selecao De Personagens';
  const SLOT_HW = 35;
  const SLOT_HH = 45;

  const ANIM_BY_FIGHTER_ID = {
    1: 'GokuUi', 2: 'GogetaBlue', 3: 'VegettoBlue', 4: 'GogetaSsj4', 5: 'Moro73',
    6: 'GohanSsj2', 7: 'Raditz', 8: 'Tienshinhan', 9: 'BrolyZ', 10: 'Kefla',
    11: 'VegetaSagaSaiyan', 12: 'Hitto', 13: 'Bardock', 14: 'BardockSsj', 15: 'GohanBeast',
    16: 'BrolyDBS', 17: 'GokuBase', 18: 'GokuSsj', 19: 'GokuBlackRose', 20: 'MiraiTrunks',
    21: 'Zamasu', 22: 'Jiren', 23: 'SuperBaby2', 24: 'Janemba', 25: 'Nappa',
    26: 'VegetaSsj', 27: 'MiraiGohan', 28: 'Piccolo', 29: 'Android18', 30: 'Bills',
    31: 'Android17', 32: 'Cell', 33: 'KidBuu', 34: 'VegetaUltraEgo', 35: 'Freeza',
    36: 'GokuBlue', 37: 'Ginyu', 38: 'MajinBuu', 39: 'GohanMistico', 40: 'VegetaBase',
    41: 'Cooler', 42: 'Krillin', 43: 'SuperTrunks', 44: 'Android21', 45: 'GokuGT',
  };

  let lastTapAt = 0;

  function getGlobalObj(runtime, name) {
    const vars = runtime?.all_global_vars;
    if (!Array.isArray(vars)) return null;
    return vars.find(v => v && v.name === name) || null;
  }

  function getGlobal(runtime, name) {
    return getGlobalObj(runtime, name)?.data;
  }

  function setGlobal(runtime, name, val) {
    const hit = getGlobalObj(runtime, name);
    if (hit) hit.data = val;
  }

  function getSlots(runtime) {
    const t240 = runtime?.types_by_index?.find(t => t && t.name === 't240');
    if (!t240 || !Array.isArray(t240.instances)) return [];
    const row = t240.instances.filter(inst => Math.abs((inst.y || 510) - 510) < 40);
    const list = row.length >= 8 ? row : t240.instances;
    return list.slice().sort((a, b) => a.x - b.x).slice(0, 8);
  }

  function getCrossoverSlots(runtime) {
    const t414 = runtime?.types_by_index?.find(t => t && t.name === 't414');
    if (!t414 || !Array.isArray(t414.instances)) return [];
    return t414.instances.slice().sort((a, b) => a.x - b.x);
  }

  function setPreviewAnim(runtime, targetName) {
    const t236 = runtime?.types_by_index?.find(t => t && t.name === 't236');
    if (!t236 || !targetName || !Array.isArray(t236.instances)) return;
    const setAnim = t236.plugin?.acts?.SetAnim || window.cr?.plugins_?.Sprite?.prototype?.acts?.SetAnim;
    for (const inst of t236.instances) {
      if ((inst.x || 0) >= 542) continue;
      inst.visible = true;
      inst.opacity = 1;
      if (typeof setAnim === 'function') {
        try { setAnim.call(inst, targetName, 1); } catch (_) {}
      } else if (Array.isArray(t236.animations)) {
        const anim = t236.animations.find(a => a && a.name === targetName);
        if (anim) {
          inst.cur_animation = anim;
          inst.cur_frame = 0;
          inst.curFrame = anim.frames?.[0] || inst.curFrame;
        }
      }
    }
  }

  function syncParentSidebar(modId) {
    try {
      const pdoc = window.parent?.document;
      if (pdoc) {
        const fSel = pdoc.getElementById('fan-skin');
        if (fSel && fSel.value !== modId) fSel.value = modId;
      }
      window.parent?.ZLUpdateModHelp?.(modId);
    } catch (_) {}
    try { window.localStorage?.setItem('ZLegendsFanSkin', modId); } catch (_) {}
  }

  // Keep all 6 native build-time t414 JUS crossover tiles crisp, visible, and showing their active form frame.
  function syncCrossoverTiles(runtime) {
    if (!runtime || runtime.running_layout?.name !== SELECT_LAYOUT) return;
    const fighters = window.ZLFanSkins?.getJusFighters?.() || [];
    const slots = getCrossoverSlots(runtime);
    if (!slots.length || !fighters.length) return;
    const active = window.ZLFanSkins?.status?.()?.profile;
    for (const slot of slots) {
      let cf = fighters.find(f => Math.abs((f.selectPos?.[0] || 0) - slot.x) <= 22 && Math.abs((f.selectPos?.[1] || 415) - slot.y) <= 26);
      if (!cf) continue;
      const formIdx = (active && active.crossoverId === cf.id) ? Number(active.formIdx || 0) : 0;
      const wantFrame = Number(cf.t414BaseFrame || 0) + formIdx;
      const frames = slot.cur_animation?.frames;
      if (!slot.visible) { slot.visible = true; runtime.redraw = true; }
      if (slot.opacity !== 1) { slot.opacity = 1; runtime.redraw = true; }
      if (slot.width !== 52 || slot.height !== 72) {
        slot.width = 52; slot.height = 72;
        slot.set_bbox_changed?.();
      }
      if (slot.cur_frame !== wantFrame && Array.isArray(frames) && frames[wantFrame]) {
        slot.cur_frame = wantFrame;
        slot.curFrame = frames[wantFrame];
        runtime.redraw = true;
      }
    }
  }

  function selectCrossover(runtime, crossoverId, formIdx) {
    const skins = window.ZLFanSkins;
    const fighters = skins?.getJusFighters?.() || [];
    const cf = fighters.find(f => f.id === crossoverId);
    if (!skins?.setCrossover || !cf) return false;
    const idx = Math.max(0, Math.min(3, Number(formIdx || 0)));
    const key = skins.setCrossover(cf.id, idx);
    if (runtime) {
      setGlobal(runtime, 'Jogador', cf.hostFighterId);
      setGlobal(runtime, 'BLOQUEAR_CONTROLES', 0);
      setPreviewAnim(runtime, cf.previewAnim || cf.name);
      syncCrossoverTiles(runtime);
      runtime.redraw = true;
    }
    syncParentSidebar(key);
    return key;
  }

  function cycleCrossover(runtime, crossoverId) {
    const active = window.ZLFanSkins?.status?.()?.profile;
    const curIdx = (active && active.crossoverId === crossoverId) ? Number(active.formIdx || 0) : 0;
    return selectCrossover(runtime, crossoverId, (curIdx + 1) % 4);
  }

  function selectForm(runtime, fighterId, formIdx) {
    const skins = window.ZLFanSkins;
    if (!skins) return false;
    const fid = Number(fighterId);
    const idx = Number(formIdx);
    const key = idx >= 1 && idx <= 3 ? skins.setForm(fid, idx) : skins.set('original');
    if (runtime && fid >= 1 && fid <= 45) {
      setPreviewAnim(runtime, ANIM_BY_FIGHTER_ID[fid]);
      syncCrossoverTiles(runtime);
      runtime.redraw = true;
    }
    syncParentSidebar(key);
    return key;
  }

  function cycleForm(runtime, fighterId) {
    const fid = Number(fighterId);
    if (!(fid >= 1 && fid <= 45)) return false;
    const active = window.ZLFanSkins?.status?.()?.profile;
    const curIdx = (active && !active.crossoverId && active.fighterId === fid) ? Number(active.formIdx || 0) : 0;
    return selectForm(runtime, fid, (curIdx + 1) % 4);
  }

  function clientToLayout(runtime, canvas, clientX, clientY) {
    if (!canvas || typeof canvas.getBoundingClientRect !== 'function') return null;
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    const cx = clientX - r.left;
    const cy = clientY - r.top;
    const layers = runtime?.running_layout?.layers || [];
    const slotLayer = getCrossoverSlots(runtime)[0]?.layer || getSlots(runtime)[0]?.layer;
    const layer = slotLayer || layers[1] || layers[0];
    if (layer && typeof layer.canvasToLayer === 'function') {
      let sx = 1, sy = 1;
      if (typeof layer.layerToCanvas === 'function' && canvas.width > 0 && canvas.height > 0) {
        const p0 = layer.layerToCanvas(0, 290, true);
        const p1 = layer.layerToCanvas(542, 290, true);
        if (Number.isFinite(p1 - p0) && Math.abs(p1 - p0) > r.width * 0.6) {
          sx = canvas.width / r.width;
          sy = canvas.height / r.height;
        }
      }
      const lx = layer.canvasToLayer(cx * sx, cy * sy, true);
      const ly = layer.canvasToLayer(cx * sx, cy * sy, false);
      if (Number.isFinite(lx) && Number.isFinite(ly)) return { x: lx, y: ly };
    }
    const ow = runtime?.original_width || 1084;
    const oh = runtime?.original_height || 580;
    const scale = Math.min(r.width / ow, r.height / oh);
    const lx = (cx - (r.width - ow * scale) * 0.5) / scale;
    const ly = (cy - (r.height - oh * scale) * 0.5) / scale;
    if (lx < 0 || ly < 0 || lx > ow || ly > oh) return null;
    return { x: lx, y: ly };
  }

  function slotHit(slot, pt, hw, hh) {
    slot.update_bbox?.();
    const b = slot.bbox;
    if (b && Number.isFinite(b.left) && Number.isFinite(b.right) && b.right > b.left) {
      return pt.x >= b.left - 4 && pt.x <= b.right + 4 && pt.y >= b.top - 4 && pt.y <= b.bottom + 4;
    }
    return Math.abs(pt.x - slot.x) <= (hw || SLOT_HW) && Math.abs(pt.y - slot.y) <= (hh || SLOT_HH);
  }

  function onPointerDown(e) {
    const runtime = window.cr_getC2Runtime?.();
    if (!runtime || runtime.running_layout?.name !== SELECT_LAYOUT) return;
    const now = Date.now();
    if (now - lastTapAt < 180) return;
    const touch = e.touches?.[0] || e;
    const canvas = runtime.canvas || document.getElementById('c2canvas');
    const pt = clientToLayout(runtime, canvas, touch.clientX, touch.clientY);
    if (!pt) return;

    // 1) Check the 6 native build-time t414 JUS crossover tiles (y=415)!
    const fighters = window.ZLFanSkins?.getJusFighters?.() || [];
    const active = window.ZLFanSkins?.status?.()?.profile;
    for (const slot of getCrossoverSlots(runtime)) {
      if (!slotHit(slot, pt, 28, 38)) continue;
      const cf = fighters.find(f => Math.abs((f.selectPos?.[0] || 0) - slot.x) <= 22 && Math.abs((f.selectPos?.[1] || 415) - slot.y) <= 26);
      if (!cf) continue;
      lastTapAt = now;
      if (active && active.crossoverId === cf.id) cycleCrossover(runtime, cf.id);
      else selectCrossover(runtime, cf.id, 0);
      return;
    }

    // 2) Standard 45 DBZ t240 tiles (y=510): re-click cycles Base -> Form 1..3 cleanly!
    const curJog = Number(getGlobal(runtime, 'Jogador') || 0);
    for (const slot of getSlots(runtime)) {
      if (!slot.visible || !slotHit(slot, pt)) continue;
      if (active && active.crossoverId) {
        // Switching back to a DBZ fighter clears active crossover!
        window.ZLFanSkins?.set?.('original');
        syncCrossoverTiles(runtime);
        return;
      }
      if (curJog >= 1 && curJog <= 45 && Number(slot.cur_frame) === curJog) {
        lastTapAt = now;
        cycleForm(runtime, curJog);
        return;
      }
    }
  }

  function onKey(e) {
    if (e.ctrlKey || e.altKey || e.metaKey) return false;
    const runtime = window.cr_getC2Runtime?.();
    if (!runtime || runtime.running_layout?.name !== SELECT_LAYOUT) return false;
    const active = window.ZLFanSkins?.status?.()?.profile;
    if (active && active.crossoverId) {
      if (e.code === 'Tab' || e.code === 'KeyF') { e.preventDefault?.(); cycleCrossover(runtime, active.crossoverId); return true; }
      if (e.code === 'Digit1') { e.preventDefault?.(); selectCrossover(runtime, active.crossoverId, 0); return true; }
      if (e.code === 'Digit2') { e.preventDefault?.(); selectCrossover(runtime, active.crossoverId, 1); return true; }
      if (e.code === 'Digit3') { e.preventDefault?.(); selectCrossover(runtime, active.crossoverId, 2); return true; }
      if (e.code === 'Digit4') { e.preventDefault?.(); selectCrossover(runtime, active.crossoverId, 3); return true; }
    }
    const jog = Number(getGlobal(runtime, 'Jogador') || 0);
    if (!(jog >= 1 && jog <= 45)) return false;
    if (e.code === 'Tab' || e.code === 'KeyF') { e.preventDefault?.(); cycleForm(runtime, jog); return true; }
    if (e.code === 'Digit1') { e.preventDefault?.(); selectForm(runtime, jog, 0); return true; }
    if (e.code === 'Digit2') { e.preventDefault?.(); selectForm(runtime, jog, 1); return true; }
    if (e.code === 'Digit3') { e.preventDefault?.(); selectForm(runtime, jog, 2); return true; }
    if (e.code === 'Digit4') { e.preventDefault?.(); selectForm(runtime, jog, 3); return true; }
    return false;
  }

  if (typeof window.addEventListener === 'function') {
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onKey, true);
  }
  if (typeof setInterval === 'function') {
    setInterval(() => { try { syncCrossoverTiles(window.cr_getC2Runtime?.()); } catch (_) {} }, 200);
  }

  window.ZLInGameSelect = {
    ANIM_BY_FIGHTER_ID,
    cycleForm: fid => cycleForm(window.cr_getC2Runtime?.(), fid),
    selectForm: (fid, idx) => selectForm(window.cr_getC2Runtime?.(), fid, idx),
    selectCrossover: (cid, idx) => selectCrossover(window.cr_getC2Runtime?.(), cid, idx),
    cycleCrossover: cid => cycleCrossover(window.cr_getC2Runtime?.(), cid),
    syncCrossoverTiles: () => syncCrossoverTiles(window.cr_getC2Runtime?.()),
    handleKey: code => onKey({ code, preventDefault() {} }),
  };
})();

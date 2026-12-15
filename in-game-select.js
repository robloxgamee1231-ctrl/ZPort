/* Native Character Select integration for Gogito & all 14 modded fighters inside Construct 2's t240 roster bar (frames 46..60). No DOM tile bar or overlay buttons. */
(() => {
  'use strict';
  const SELECT_LAYOUT = 'Nova Selecao De Personagens';
  const FIRST_MOD_FRAME = 46;
  const MOD_ORDER = [
    'gogito',
    'lol',
    'ndx',
    'ue-vegito',
    'ue-gogeta',
    'black-frieza',
    'golden-cooler',
    'shadow-ui-goku',
    'ssj5-goku',
    'broly-ssj4-berserk',
    'xeno-goku-black',
    'gohan-beast-max',
    'kaioken-100',
    'void-jiren',
    'shadow-trunks'
  ];
  // Verified from select-layout.json: exact native frame lists for pages 0 and 5 + slot 0 key for pages 0..5.
  const PAGE_SLOT0_FRAME = { 0: 0, 28: 1, 3: 2, 43: 3, 32: 4, 34: 5 };
  const NATIVE_PAGE_FRAMES = {
    0: [0, 6, 7, 36, 1, 45, 5, 40],
    5: [34, 33, 39, 37, 35, 41, -1, -1]
  };
  const LEFT_ARROW = { x: 215, y: 513, hw: 34, hh: 40 };
  const RIGHT_ARROW = { x: 871, y: 513, hw: 34, hh: 40 };
  const SLOT_HW = 34.5;
  const SLOT_HH = 42;

  let modPage = null;        // null = native pages 0..5 | 6 = MODS 1/2 (46..53) | 7 = MODS 2/2 (54..60)
  let gogitoBase = 2;        // Toggle between Gogeta Blue (2) and Vegito Blue (3) on repeat click
  let activeModSlot = -1;    // Track highlighted slot index on pages 5/6/7
  let lastNativePage = 0;
  let lastTapAt = 0;
  let pill = null;

  function setGlobal(runtime, name, val) {
    const vars = runtime?.all_global_vars;
    if (!Array.isArray(vars)) return false;
    const target = vars.find(v => v && v.name === name);
    if (!target) return false;
    target.data = val;
    return true;
  }

  function getSlots(runtime) {
    const t240 = runtime?.types_by_index?.find(t => t && t.name === 't240');
    if (!t240 || !Array.isArray(t240.instances)) return [];
    return t240.instances.slice().sort((a, b) => a.x - b.x);
  }

  function getSelectorBox(runtime) {
    const t231 = runtime?.types_by_index?.find(t => t && t.name === 't231');
    if (!t231 || !Array.isArray(t231.instances)) return null;
    // The slot highlight box sits on row y ~= 510 with width ~= 62.4 (select-layout.json).
    return t231.instances.find(inst => Math.abs((inst.y || 0) - 509.6) < 12 && (inst.width || 0) < 95) || null;
  }

  function getPageController(runtime) {
    const t230 = runtime?.types_by_index?.find(t => t && t.name === 't230');
    if (!t230 || !Array.isArray(t230.instances)) return null;
    return t230.instances.find(inst => (inst.width || 0) > 300) || t230.instances[0] || null;
  }

  function getNativePage(slots, runtime) {
    if (slots.length) {
      const f0 = slots[0]?.cur_frame;
      if (Object.prototype.hasOwnProperty.call(PAGE_SLOT0_FRAME, f0)) {
        lastNativePage = PAGE_SLOT0_FRAME[f0];
        return lastNativePage;
      }
    }
    const ctrl = getPageController(runtime);
    const v = ctrl?.instance_vars?.[1];
    if (typeof v === 'number' && v >= 0 && v <= 5) {
      lastNativePage = v;
      return v;
    }
    return lastNativePage;
  }

  function overrideFrameForSlot(slotIdx, nativePage) {
    if (modPage === 6) return FIRST_MOD_FRAME + slotIdx;            // 46..53 (all 8 slots)
    if (modPage === 7) return slotIdx < 7 ? FIRST_MOD_FRAME + 8 + slotIdx : -1; // 54..60 (slot 7 empty)
    if (nativePage === 5 && (slotIdx === 6 || slotIdx === 7)) {
      return slotIdx === 6 ? FIRST_MOD_FRAME : FIRST_MOD_FRAME + 1; // Gogito & Lol fill Page 5's 2 empty slots
    }
    return null;
  }

  function modIdForFrame(frameIdx) {
    const idx = frameIdx - FIRST_MOD_FRAME;
    return (idx >= 0 && idx < MOD_ORDER.length) ? MOD_ORDER[idx] : null;
  }

  function setFrameOnInstance(inst, frameIdx) {
    const frames = inst?.cur_animation?.frames;
    if (!frames || frameIdx < 0 || frameIdx >= frames.length) return false;
    inst.cur_frame = frameIdx;
    inst.curFrame = frames[frameIdx];
    inst.set_bbox_changed?.();
    return true;
  }

  function setPreviewFighterAnim(runtime, fighterId) {
    const t236 = runtime?.types_by_index?.find(t => t && t.name === 't236');
    const animByFighterId = {
      1: 'GokuUi', 2: 'GogetaBlue', 3: 'VegettoBlue', 9: 'BrolyZ',
      15: 'GohanBeast', 18: 'GokuSsj', 19: 'GokuBlackRose', 20: 'MiraiTrunks',
      22: 'Jiren', 35: 'Freeza', 41: 'Cooler', 45: 'GokuGT'
    };
    const targetName = animByFighterId[fighterId];
    if (!t236 || !targetName || !Array.isArray(t236.instances)) return;
    const setAnim = t236.plugin?.acts?.SetAnim || window.cr?.plugins_?.Sprite?.prototype?.acts?.SetAnim;
    for (const inst of t236.instances) {
      // Only update the Player 1 left podium preview (x < 542).
      if ((inst.x || 0) >= 542) continue;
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

  function updateStatusPill(text, borderColor) {
    if (typeof document === 'undefined' || !document.createElement || !document.body) return;
    if (!text) {
      if (pill) pill.hidden = true;
      return;
    }
    if (!pill) {
      pill = document.createElement('div');
      pill.id = 'zl-select-pill';
      pill.setAttribute?.('aria-live', 'polite');
      pill.style.cssText = 'position:fixed;top:6px;left:50%;transform:translateX(-50%);z-index:6;pointer-events:none;background:rgba(10,18,32,0.88);border:1px solid #ffd24d;border-radius:999px;padding:3px 12px;font:700 11px system-ui,sans-serif;letter-spacing:.04em;color:#eef4ff;white-space:nowrap;box-shadow:0 4px 16px rgba(0,0,0,0.45)';
      document.body.appendChild(pill);
    }
    pill.textContent = text;
    pill.style.borderColor = borderColor || '#ffd24d';
    pill.hidden = false;
  }

  function selectModById(runtime, modId, slot) {
    const skins = window.ZLFanSkins;
    const preset = skins?.PRESETS?.[modId];
    if (!skins || !preset) return false;
    let fighterId = preset.fighterId;
    if (modId === 'gogito') {
      if (skins.status?.()?.selected === 'gogito') gogitoBase = gogitoBase === 2 ? 3 : 2;
      else gogitoBase = 2;
      fighterId = gogitoBase;
    }
    skins.set(modId);
    if (runtime && typeof fighterId === 'number' && fighterId >= 1 && fighterId <= 45) {
      setGlobal(runtime, 'Jogador', fighterId);
      setPreviewFighterAnim(runtime, fighterId);
    }
    try { window.localStorage?.setItem('ZLegendsFanSkin', modId); } catch (_) {}
    if (slot) {
      const box = getSelectorBox(runtime);
      if (box) {
        box.x = slot.x;
        box.y = slot.y;
        box.set_bbox_changed?.();
      }
    }
    if (runtime) runtime.redraw = true;
    refreshPill(runtime);
    return true;
  }

  function refreshPill(runtime) {
    if (!runtime || runtime.running_layout?.name !== SELECT_LAYOUT) {
      updateStatusPill('');
      return;
    }
    const skins = window.ZLFanSkins;
    const sel = skins?.status?.()?.selected || 'original';
    const preset = skins?.PRESETS?.[sel];
    const pageLabel = modPage === 6 ? 'MODS 1/2' : (modPage === 7 ? 'MODS 2/2' : '');
    if (!pageLabel && !preset) {
      updateStatusPill('');
      return;
    }
    const parts = [];
    if (pageLabel) parts.push(pageLabel);
    if (preset) {
      const moveHint = sel === 'gogito' ? ` (${gogitoBase === 2 ? 'Gogeta' : 'Vegito'} moveset · click again to swap)` : '';
      parts.push(`${preset.name}${moveHint}`);
      if (preset.speed && preset.speed !== 1) parts.push(`${preset.speed.toFixed(2)}× SPD`);
      if (preset.jump && preset.jump !== 1) parts.push(`${preset.jump.toFixed(2)}× JMP`);
    } else {
      parts.push('Click any fighter · < > arrows for more');
    }
    updateStatusPill(parts.join(' · '), preset?.badge || '#6ef2ff');
  }

  function restoreNativePage(slots, pageNum) {
    const list = NATIVE_PAGE_FRAMES[pageNum];
    if (!list) return;
    for (let i = 0; i < slots.length && i < list.length; i++) {
      const f = list[i];
      if (f >= 0) {
        slots[i].visible = true;
        setFrameOnInstance(slots[i], f);
      } else {
        slots[i].visible = false;
      }
    }
  }

  function setNativePageVar(runtime, targetPage) {
    const ctrl = getPageController(runtime);
    if (ctrl && Array.isArray(ctrl.instance_vars) && ctrl.instance_vars.length > 1) {
      ctrl.instance_vars[1] = targetPage;
    }
    lastNativePage = targetPage;
  }

  function clampModJogador(runtime) {
    const vars = runtime?.all_global_vars;
    if (!Array.isArray(vars)) return;
    const target = vars.find(v => v && v.name === 'Jogador');
    if (!target || typeof target.data !== 'number') return;
    const modId = modIdForFrame(target.data);
    if (!modId) return;
    const preset = window.ZLFanSkins?.PRESETS?.[modId];
    if (preset?.fighterId) {
      target.data = modId === 'gogito' ? gogitoBase : preset.fighterId;
    }
  }

  function syncSlots() {
    const runtime = window.cr_getC2Runtime?.();
    if (!runtime) return;
    // Ensure Jogador never enters battle stuck on a mod frame index (46..60).
    clampModJogador(runtime);
    if (runtime.running_layout?.name !== SELECT_LAYOUT) {
      if (modPage !== null) {
        modPage = null;
        activeModSlot = -1;
      }
      updateStatusPill('');
      return;
    }
    const slots = getSlots(runtime);
    if (slots.length < 8) return;
    const nativePage = modPage === null ? getNativePage(slots, runtime) : lastNativePage;
    for (let i = 0; i < 8; i++) {
      const ov = overrideFrameForSlot(i, nativePage);
      if (ov === null) continue;
      const slot = slots[i];
      if (ov === -1) {
        if (slot.visible) { slot.visible = false; runtime.redraw = true; }
      } else {
        const frames = slot.cur_animation?.frames;
        if (frames && ov < frames.length) {
          if (!slot.visible || slot.cur_frame !== ov) {
            slot.visible = true;
            setFrameOnInstance(slot, ov);
            runtime.redraw = true;
          }
        }
      }
    }
    if (modPage !== null && activeModSlot >= 0 && activeModSlot < slots.length) {
      const box = getSelectorBox(runtime);
      const target = slots[activeModSlot];
      if (box && target && target.visible) {
        box.x = target.x;
        box.y = target.y;
        box.set_bbox_changed?.();
      }
    }
    refreshPill(runtime);
  }

  function clientToLayout(runtime, canvas, clientX, clientY) {
    if (!canvas || typeof canvas.getBoundingClientRect !== 'function') return null;
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    const layer = runtime?.running_layout?.layers?.[1] || runtime?.running_layout?.layers?.[0];
    if (layer && Number.isFinite(layer.viewLeft) && Number.isFinite(layer.viewRight) &&
        Number.isFinite(layer.viewTop) && Number.isFinite(layer.viewBottom) &&
        layer.viewRight > layer.viewLeft && layer.viewBottom > layer.viewTop) {
      const nx = (clientX - r.left) / r.width;
      const ny = (clientY - r.top) / r.height;
      return {
        x: layer.viewLeft + nx * (layer.viewRight - layer.viewLeft),
        y: layer.viewTop + ny * (layer.viewBottom - layer.viewTop)
      };
    }
    const ow = runtime?.original_width || 1084;
    const oh = runtime?.original_height || 580;
    const scale = Math.min(r.width / ow, r.height / oh);
    const drawW = ow * scale;
    const drawH = oh * scale;
    const offX = (r.width - drawW) * 0.5;
    const offY = (r.height - drawH) * 0.5;
    const lx = (clientX - r.left - offX) / scale;
    const ly = (clientY - r.top - offY) / scale;
    if (lx < 0 || ly < 0 || lx > ow || ly > oh) return null;
    return { x: lx, y: ly };
  }

  function inBox(pt, box) {
    return Math.abs(pt.x - box.x) <= box.hw && Math.abs(pt.y - box.y) <= box.hh;
  }

  function handleLayoutPoint(runtime, pt) {
    if (!runtime || runtime.running_layout?.name !== SELECT_LAYOUT || !pt) return false;
    const slots = getSlots(runtime);
    if (slots.length < 8) return false;
    const nativePage = modPage === null ? getNativePage(slots, runtime) : lastNativePage;

    // 1) Left '<' arrow: Page 0 -> MODS 1/2 (6), MODS 1/2 -> Page 5, MODS 2/2 -> MODS 1/2.
    if (inBox(pt, LEFT_ARROW)) {
      if (modPage === null && nativePage === 0) {
        modPage = 6;
        activeModSlot = -1;
        syncSlots();
        return true;
      }
      if (modPage === 6) {
        modPage = null;
        activeModSlot = -1;
        setNativePageVar(runtime, 5);
        restoreNativePage(slots, 5);
        syncSlots();
        runtime.redraw = true;
        return true;
      }
      if (modPage === 7) {
        modPage = 6;
        activeModSlot = -1;
        syncSlots();
        return true;
      }
      return false;
    }

    // 2) Right '>' arrow: Page 5 -> MODS 1/2 (6), MODS 1/2 -> MODS 2/2 (7), MODS 2/2 -> Page 0.
    if (inBox(pt, RIGHT_ARROW)) {
      if (modPage === null && nativePage === 5) {
        modPage = 6;
        activeModSlot = -1;
        syncSlots();
        return true;
      }
      if (modPage === 6) {
        modPage = 7;
        activeModSlot = -1;
        syncSlots();
        return true;
      }
      if (modPage === 7) {
        modPage = null;
        activeModSlot = -1;
        setNativePageVar(runtime, 0);
        restoreNativePage(slots, 0);
        syncSlots();
        runtime.redraw = true;
        return true;
      }
      return false;
    }

    // 3) Clicking one of the 8 native t240 portrait slots.
    for (let i = 0; i < 8; i++) {
      const slot = slots[i];
      if (!inBox(pt, { x: slot.x, y: slot.y, hw: SLOT_HW, hh: SLOT_HH })) continue;
      const ov = overrideFrameForSlot(i, nativePage);
      if (ov !== null && ov >= FIRST_MOD_FRAME) {
        const modId = modIdForFrame(ov);
        if (modId) {
          activeModSlot = i;
          selectModById(runtime, modId, slot);
          return true;
        }
      }
      if (modPage !== null) return true; // Ignore empty slot 7 on MODS 2/2.
      // Normal roster pick: revert preset mods (keep user custom-* fighters intact).
      const sel = window.ZLFanSkins?.status?.()?.selected || 'original';
      if (sel !== 'original' && !sel.startsWith('custom-')) {
        window.ZLFanSkins.set('original');
        try { window.localStorage?.setItem('ZLegendsFanSkin', 'original'); } catch (_) {}
        refreshPill(runtime);
      }
      return false;
    }
    return false;
  }

  function onPointer(e) {
    const runtime = window.cr_getC2Runtime?.();
    if (!runtime || runtime.running_layout?.name !== SELECT_LAYOUT) return;
    const now = Date.now();
    if (e.type === 'mousedown' && now - lastTapAt < 250) return;
    if (e.type === 'touchstart') lastTapAt = now;
    const touch = e.touches?.[0] || e.changedTouches?.[0] || e;
    const canvas = runtime.canvas || document.getElementById('c2canvas');
    const pt = clientToLayout(runtime, canvas, touch.clientX, touch.clientY);
    if (handleLayoutPoint(runtime, pt)) {
      e.preventDefault?.();
      e.stopImmediatePropagation?.();
      e.stopPropagation?.();
    }
  }

  // Chain cleanly onto Construct 2 Sprite drawGL/draw so t240 renders frames 46..60 natively with zero flicker.
  const spriteProto = window.cr?.plugins_?.Sprite?.prototype?.Instance?.prototype ||
    (typeof cr !== 'undefined' ? cr?.plugins_?.Sprite?.prototype?.Instance?.prototype : null);
  if (spriteProto) {
    const origDrawGL = spriteProto.drawGL;
    const origDraw = spriteProto.draw;
    function withNativeModFrame(inst, fn, arg) {
      if (inst?.type?.name !== 't240' || inst.runtime?.running_layout?.name !== SELECT_LAYOUT) {
        return fn.call(inst, arg);
      }
      const slots = getSlots(inst.runtime);
      const idx = slots.indexOf(inst);
      if (idx < 0) return fn.call(inst, arg);
      const nativePage = modPage === null ? getNativePage(slots, inst.runtime) : lastNativePage;
      const ov = overrideFrameForSlot(idx, nativePage);
      if (ov === null || ov < 0) return fn.call(inst, arg);
      const frames = inst.cur_animation?.frames;
      if (!frames || ov >= frames.length) return fn.call(inst, arg);
      const oldFrame = inst.curFrame;
      const oldIdx = inst.cur_frame;
      inst.cur_frame = ov;
      inst.curFrame = frames[ov];
      try { return fn.call(inst, arg); }
      finally { inst.cur_frame = oldIdx; inst.curFrame = oldFrame; }
    }
    if (typeof origDrawGL === 'function') {
      spriteProto.drawGL = function (glw) { return withNativeModFrame(this, origDrawGL, glw); };
    }
    if (typeof origDraw === 'function') {
      spriteProto.draw = function (ctx) { return withNativeModFrame(this, origDraw, ctx); };
    }
  }

  if (typeof window.addEventListener === 'function') {
    window.addEventListener('pointerdown', onPointer, true);
    window.addEventListener('mousedown', onPointer, true);
    window.addEventListener('touchstart', onPointer, { capture: true, passive: false });
  }

  function loop() {
    syncSlots();
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(loop);
  }
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(loop);
  else if (typeof setInterval === 'function') setInterval(syncSlots, 100);

  window.ZLInGameSelect = {
    MOD_ORDER,
    FIRST_MOD_FRAME,
    refresh: syncSlots,
    getPage: () => modPage,
    setModPage: p => { modPage = (p === 6 || p === 7) ? p : null; activeModSlot = -1; syncSlots(); return modPage; },
    handlePoint: (x, y) => handleLayoutPoint(window.cr_getC2Runtime?.(), { x, y })
  };
})();

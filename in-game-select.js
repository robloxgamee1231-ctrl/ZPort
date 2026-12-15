/* Native Character Select integration for all 24 modded fighters inside Construct 2's t240 roster bar (frames 46..69 across 3 full 8-slot pages). Fixes click/tap lifecycle swallowing, exact layer.canvasToLayer hit-testing, JogadorSelecionado highlight, t239 ready button, and keyboard paging. */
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
    'shadow-trunks',
    'golden-frieza',
    'ego-vegeta-ultra',
    'orange-piccolo',
    'cell-max',
    'masked-goku-black',
    'true-mui-goku',
    'ssj3-bardock',
    'janemba-black',
    'god-kid-buu'
  ];
  // Verified from select-layout.json: exact native frame lists for pages 0 and 5 + slot 0 key for pages 0..5.
  const PAGE_SLOT0_FRAME = { 0: 0, 28: 1, 3: 2, 43: 3, 32: 4, 34: 5 };
  const NATIVE_PAGE_FRAMES = {
    0: [0, 6, 7, 36, 1, 45, 5, 40],
    5: [34, 33, 39, 37, 35, 41, -1, -1]
  };
  const LEFT_ARROW = { x: 215, y: 513, hw: 38, hh: 44 };
  const RIGHT_ARROW = { x: 871, y: 513, hw: 38, hh: 44 };
  const SLOT_HW = 35;
  const SLOT_HH = 45;

  let modPage = null;        // null = native pages 0..5 | 6 = MODS 1/3 (46..53) | 7 = MODS 2/3 (54..61) | 8 = MODS 3/3 (62..69)
  let gogitoBase = 2;        // Toggle between Gogeta Blue (2) and Vegito Blue (3) on repeat click
  let activeModSlot = -1;    // Track highlighted slot index on pages 5/6/7
  let pickedModId = '';      // Last modded fighter explicitly picked in Character Select
  let pickedFighterId = 0;   // Its base Jogador ID (re-asserted if C2 t230 briefly zeros Jogador)
  let lastNativePage = 0;
  let lastTapAt = 0;
  let swallowUpUntil = 0;    // Suppress matching pointerup/mouseup/touchend/click after intercepting a tap
  let swallowPt = null;      // Only swallow events near the intercepted button so fast Start clicks work!
  let pill = null;

  function getGlobal(runtime, name) {
    const vars = runtime?.all_global_vars;
    if (!Array.isArray(vars)) return undefined;
    return vars.find(v => v && v.name === name)?.data;
  }

  function modMatchesFighterFrame(modId, frameIdx) {
    const preset = window.ZLFanSkins?.PRESETS?.[modId];
    if (!preset) return false;
    if (modId === 'gogito') return frameIdx === 2 || frameIdx === 3;
    return preset.fighterId === frameIdx;
  }

  function syncParentDropdown(modId) {
    try {
      const selEl = window.parent?.document?.getElementById?.('fan-skin');
      if (selEl && selEl.value !== modId) selEl.value = modId;
      window.parent?.ZLUpdateModHelp?.(modId);
    } catch (_) {}
    try { window.localStorage?.setItem('ZLegendsFanSkin', modId); } catch (_) {}
  }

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
    // Filter to the 8 bottom row roster slots around y ~= 510 (guards against stray/offscreen clones).
    const row = t240.instances.filter(inst => Math.abs((inst.y || 510) - 510) < 40);
    const list = row.length >= 8 ? row : t240.instances;
    return list.slice().sort((a, b) => a.x - b.x).slice(0, 8);
  }

  function getArrowBox(runtime, fallback) {
    const t229 = runtime?.types_by_index?.find(t => t && t.name === 't229');
    if (t229 && Array.isArray(t229.instances)) {
      const hit = t229.instances.find(inst => Math.abs((inst.x || 0) - fallback.x) < 45 && Math.abs((inst.y || 0) - fallback.y) < 35);
      if (hit) {
        hit.update_bbox?.();
        const b = hit.bbox;
        if (b && Number.isFinite(b.left) && Number.isFinite(b.right) && b.right > b.left) {
          return { x: (b.left + b.right) * 0.5, y: (b.top + b.bottom) * 0.5, hw: Math.max(30, (b.right - b.left) * 0.5 + 8), hh: Math.max(34, (b.bottom - b.top) * 0.5 + 8), inst: hit };
        }
      }
    }
    return fallback;
  }

  function getSelectorBox(runtime) {
    const t231 = runtime?.types_by_index?.find(t => t && t.name === 't231');
    if (!t231 || !Array.isArray(t231.instances)) return null;
    return t231.instances.find(inst => Math.abs((inst.y || 0) - 509.6) < 18 && (inst.width || 0) < 105) || null;
  }

  function getPageController(runtime) {
    const t230 = runtime?.types_by_index?.find(t => t && t.name === 't230');
    if (!t230 || !Array.isArray(t230.instances)) return null;
    return t230.instances.find(inst => (inst.width || 0) > 300) || t230.instances[0] || null;
  }

  function showReadyButton(runtime) {
    const t239 = runtime?.types_by_index?.find(t => t && t.name === 't239');
    if (t239 && Array.isArray(t239.instances)) {
      for (const inst of t239.instances) {
        inst.visible = true;
        inst.opacity = 1;
      }
    }
    setGlobal(runtime, 'BLOQUEAR_CONTROLES', 0);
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
    if (modPage === 6) return FIRST_MOD_FRAME + slotIdx;
    if (modPage === 7) return FIRST_MOD_FRAME + 8 + slotIdx;
    if (modPage === 8) return FIRST_MOD_FRAME + 16 + slotIdx;
    if (nativePage === 5 && (slotIdx === 6 || slotIdx === 7)) {
      return slotIdx === 6 ? FIRST_MOD_FRAME : FIRST_MOD_FRAME + 1;
    }
    return null;
  }

  function modIdForFrame(frameIdx) {
    const idx = frameIdx - FIRST_MOD_FRAME;
    return (idx >= 0 && idx < MOD_ORDER.length) ? MOD_ORDER[idx] : null;
  }

  function setFrameOnInstance(inst, frameIdx, animName) {
    if (animName && inst?.type && Array.isArray(inst.type.animations)) {
      const targetAnim = inst.type.animations.find(a => a && a.name === animName);
      if (targetAnim && Array.isArray(targetAnim.frames) && frameIdx < targetAnim.frames.length) {
        inst.cur_animation = targetAnim;
      }
    }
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
      14: 'BardockSSJ', 15: 'GohanBeast', 18: 'GokuSsj', 19: 'GokuBlackRose',
      20: 'MiraiTrunks', 22: 'Jiren', 24: 'Janemba', 28: 'Piccolo',
      32: 'Cell', 33: 'KidBuu', 34: 'VegetaEgo', 35: 'Freeza',
      41: 'Cooler', 45: 'GokuGT'
    };
    const targetName = animByFighterId[fighterId];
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
      pill.style.cssText = 'position:fixed;top:6px;left:50%;transform:translateX(-50%);z-index:6;pointer-events:none;background:rgba(10,18,32,0.90);border:2px solid #ffd24d;border-radius:999px;padding:4px 14px;font:700 11px system-ui,sans-serif;letter-spacing:.03em;color:#eef4ff;white-space:nowrap;box-shadow:0 4px 16px rgba(0,0,0,0.55)';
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
      if (pickedModId === 'gogito') gogitoBase = gogitoBase === 2 ? 3 : 2;
      else gogitoBase = 2;
      fighterId = gogitoBase;
    }
    pickedModId = modId;
    pickedFighterId = (typeof fighterId === 'number' && fighterId >= 1 && fighterId <= 45) ? fighterId : 0;
    skins.set(modId);
    if (runtime && pickedFighterId > 0) {
      setGlobal(runtime, 'Jogador', pickedFighterId);
      setPreviewFighterAnim(runtime, pickedFighterId);
      showReadyButton(runtime);
    }
    syncParentDropdown(modId);
    if (slot) {
      const slots = getSlots(runtime);
      for (const s of slots) {
        const frameIdx = s === slot ? (overrideFrameForSlot(slots.indexOf(s), lastNativePage) ?? s.cur_frame) : s.cur_frame;
        if (s === slot) setFrameOnInstance(s, frameIdx >= 0 ? frameIdx : s.cur_frame, 'JogadorSelecionado');
        else if (s.cur_animation?.name === 'JogadorSelecionado') setFrameOnInstance(s, s.cur_frame, 'Default');
      }
      const box = getSelectorBox(runtime);
      if (box) {
        box.visible = true;
        box.opacity = 1;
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
    const ms = window.ZLModMovesets?.MOVESETS?.[sel];
    const pageLabel = modPage === 6 ? 'MODS 1/3' : (modPage === 7 ? 'MODS 2/3' : (modPage === 8 ? 'MODS 3/3' : ''));
    if (!pageLabel && !preset) {
      updateStatusPill('');
      return;
    }
    const parts = [];
    if (pageLabel) parts.push(pageLabel);
    if (preset) {
      const moveHint = sel === 'gogito' ? ` (${gogitoBase === 2 ? 'Gogeta' : 'Vegito'} form)` : '';
      parts.push(`SELECTED: ${preset.name}${moveHint}`);
      if (ms?.title) parts.push(ms.title);
      if (preset.speed && preset.speed !== 1) parts.push(`${preset.speed.toFixed(2)}× SPD`);
      parts.push('Made & ported by ndx');
      parts.push('Press Start!');
    } else {
      parts.push('Click any fighter portrait · < > arrows · [Enter] pick · Made & ported by ndx');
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
        slots[i].opacity = 1;
        setFrameOnInstance(slots[i], f, 'Default');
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
    const sel = window.ZLFanSkins?.status?.()?.selected || 'original';
    // If the user explicitly switched the sidebar dropdown back to Original, release our lock cleanly.
    if (sel === 'original' && pickedModId) {
      pickedModId = '';
      pickedFighterId = 0;
    }
    clampModJogador(runtime);
    // Re-assert picked modded fighter's base Jogador ID if Construct 2's t230 reset event cleared it to 0.
    if (pickedModId && pickedFighterId > 0 && sel === pickedModId) {
      const curJog = getGlobal(runtime, 'Jogador');
      if (curJog === 0) setGlobal(runtime, 'Jogador', pickedFighterId);
    }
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
        const modId = modIdForFrame(ov);
        const wantAnim = (modId && modId === sel && (activeModSlot === i || modPage !== null)) ? 'JogadorSelecionado' : 'Default';
        const frames = slot.cur_animation?.frames;
        if (frames && ov < frames.length) {
          if (!slot.visible || slot.opacity !== 1 || slot.cur_frame !== ov || (wantAnim === 'JogadorSelecionado' && slot.cur_animation?.name !== wantAnim)) {
            slot.visible = true;
            slot.opacity = 1;
            setFrameOnInstance(slot, ov, wantAnim);
            runtime.redraw = true;
          }
        }
      }
    }
    if (modPage !== null && activeModSlot >= 0 && activeModSlot < slots.length) {
      const box = getSelectorBox(runtime);
      const target = slots[activeModSlot];
      if (box && target && target.visible) {
        box.visible = true;
        box.opacity = 1;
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
    const cx = clientX - r.left;
    const cy = clientY - r.top;
    // Prefer the actual t240 slot layer and self-detect CSS vs backing-store pixels across HD/UHD DPR modes.
    const layers = runtime?.running_layout?.layers || [];
    const slotLayer = getSlots(runtime)[0]?.layer;
    const layer = slotLayer || layers[1] || layers[0];
    if (layer && typeof layer.canvasToLayer === 'function') {
      let sx = 1;
      let sy = 1;
      if (typeof layer.layerToCanvas === 'function' && canvas.width > 0 && canvas.height > 0) {
        const probe0 = layer.layerToCanvas(0, 290, true);
        const probe1 = layer.layerToCanvas(542, 290, true);
        const span = Math.abs(probe1 - probe0);
        if (Number.isFinite(span) && span > r.width * 0.6) {
          sx = canvas.width / r.width;
          sy = canvas.height / r.height;
        }
      }
      const lx = layer.canvasToLayer(cx * sx, cy * sy, true);
      const ly = layer.canvasToLayer(cx * sx, cy * sy, false);
      if (Number.isFinite(lx) && Number.isFinite(ly)) return { x: lx, y: ly };
    }
    if (layer && Number.isFinite(layer.viewLeft) && Number.isFinite(layer.viewRight) &&
        Number.isFinite(layer.viewTop) && Number.isFinite(layer.viewBottom) &&
        layer.viewRight > layer.viewLeft && layer.viewBottom > layer.viewTop) {
      return {
        x: layer.viewLeft + (cx / r.width) * (layer.viewRight - layer.viewLeft),
        y: layer.viewTop + (cy / r.height) * (layer.viewBottom - layer.viewTop)
      };
    }
    const ow = runtime?.original_width || 1084;
    const oh = runtime?.original_height || 580;
    const scale = Math.min(r.width / ow, r.height / oh);
    const drawW = ow * scale;
    const drawH = oh * scale;
    const offX = (r.width - drawW) * 0.5;
    const offY = (r.height - drawH) * 0.5;
    const lx = (cx - offX) / scale;
    const ly = (cy - offY) / scale;
    if (lx < 0 || ly < 0 || lx > ow || ly > oh) return null;
    return { x: lx, y: ly };
  }

  function inBox(pt, box) {
    if (box.inst?.contains_pt) {
      try { if (box.inst.contains_pt(pt.x, pt.y)) return true; } catch (_) {}
    }
    return Math.abs(pt.x - box.x) <= box.hw && Math.abs(pt.y - box.y) <= box.hh;
  }

  function slotHit(slot, pt) {
    if (slot.contains_pt) {
      try {
        slot.update_bbox?.();
        if (slot.contains_pt(pt.x, pt.y)) return true;
      } catch (_) {}
    }
    if (slot.bbox && Number.isFinite(slot.bbox.left) && Number.isFinite(slot.bbox.right) && slot.bbox.right > slot.bbox.left) {
      return pt.x >= slot.bbox.left - 4 && pt.x <= slot.bbox.right + 4 && pt.y >= slot.bbox.top - 4 && pt.y <= slot.bbox.bottom + 4;
    }
    return Math.abs(pt.x - slot.x) <= SLOT_HW && Math.abs(pt.y - slot.y) <= SLOT_HH;
  }

  function handleLayoutPoint(runtime, pt) {
    if (!runtime || runtime.running_layout?.name !== SELECT_LAYOUT || !pt) return false;
    const slots = getSlots(runtime);
    if (slots.length < 8) return false;
    const nativePage = modPage === null ? getNativePage(slots, runtime) : lastNativePage;

    const leftBox = getArrowBox(runtime, LEFT_ARROW);
    const rightBox = getArrowBox(runtime, RIGHT_ARROW);

    if (inBox(pt, leftBox)) {
      if (modPage === null && nativePage === 0) {
        modPage = 8;
        activeModSlot = 0;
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
        activeModSlot = 0;
        syncSlots();
        return true;
      }
      if (modPage === 8) {
        modPage = 7;
        activeModSlot = 0;
        syncSlots();
        return true;
      }
      return false;
    }

    if (inBox(pt, rightBox)) {
      if (modPage === null && nativePage === 5) {
        modPage = 6;
        activeModSlot = 0;
        syncSlots();
        return true;
      }
      if (modPage === 6) {
        modPage = 7;
        activeModSlot = 0;
        syncSlots();
        return true;
      }
      if (modPage === 7) {
        modPage = 8;
        activeModSlot = 0;
        syncSlots();
        return true;
      }
      if (modPage === 8) {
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

    for (let i = 0; i < 8; i++) {
      const slot = slots[i];
      if (!slotHit(slot, pt)) continue;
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
      // NEVER wipe the active modded fighter when:
      //  1) clicking the matching base fighter tile (e.g. Frieza while Black Frieza is equipped, or Gogeta/Vegito for Gogito),
      //  2) picking an opponent/P2/P3 after P1 is already locked (Jogador > 0), or
      //  3) using a custom fighter profile.
      const sel = window.ZLFanSkins?.status?.()?.selected || 'original';
      const curJog = Number(getGlobal(runtime, 'Jogador') || 0);
      const clickedFrame = Number(slot.cur_frame ?? -1);
      if (sel !== 'original' && !sel.startsWith('custom-')) {
        const keepMod = pickedModId === sel || curJog > 0 || modMatchesFighterFrame(sel, clickedFrame);
        if (!keepMod) {
          pickedModId = '';
          pickedFighterId = 0;
          window.ZLFanSkins.set('original');
          syncParentDropdown('original');
          refreshPill(runtime);
        }
      }
      return false;
    }
    return false;
  }

  function blockEvent(e) {
    e.preventDefault?.();
    e.stopImmediatePropagation?.();
    e.stopPropagation?.();
  }

  function nearSwallowPt(pt) {
    if (!swallowPt || !pt) return true;
    return Math.abs(pt.x - swallowPt.x) <= 64 && Math.abs(pt.y - swallowPt.y) <= 64;
  }

  function onPointer(e) {
    const runtime = window.cr_getC2Runtime?.();
    if (!runtime || runtime.running_layout?.name !== SELECT_LAYOUT) return;
    const t = Date.now();
    const touch = e.touches?.[0] || e.changedTouches?.[0] || e;
    const canvas = runtime.canvas || document.getElementById('c2canvas');
    const pt = clientToLayout(runtime, canvas, touch.clientX, touch.clientY);
    // Swallow matching pointerup/mouseup/touchend/click near the intercepted slot/arrow
    // so C2's Touch "On Tap" never reverts our pick, while fast clicks on START still work!
    if (e.type === 'pointerup' || e.type === 'mouseup' || e.type === 'touchend' || e.type === 'click') {
      if (t <= swallowUpUntil && nearSwallowPt(pt)) blockEvent(e);
      return;
    }
    if (e.type === 'mousedown' && t - lastTapAt < 300) {
      if (t <= swallowUpUntil && nearSwallowPt(pt)) blockEvent(e);
      return;
    }
    if (e.type === 'touchstart' || e.type === 'pointerdown') lastTapAt = t;
    if (handleLayoutPoint(runtime, pt)) {
      swallowUpUntil = t + 380;
      swallowPt = pt;
      blockEvent(e);
    }
  }

  function onKey(e) {
    if (e.ctrlKey || e.altKey || e.metaKey) return false;
    const runtime = window.cr_getC2Runtime?.();
    if (!runtime || runtime.running_layout?.name !== SELECT_LAYOUT) return false;
    if (e.code === 'Tab') {
      e.preventDefault?.();
      modPage = modPage === null ? 6 : (modPage === 6 ? 7 : (modPage === 7 ? 8 : null));
      if (modPage === null) {
        activeModSlot = -1;
        setNativePageVar(runtime, 0);
        restoreNativePage(getSlots(runtime), 0);
      } else {
        activeModSlot = 0;
      }
      syncSlots();
      return true;
    }
    if (modPage === null) return false;
    const slots = getSlots(runtime);
    const maxSlot = 7;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      e.preventDefault?.();
      if (activeModSlot < maxSlot) activeModSlot = Math.max(0, activeModSlot + 1);
      else if (modPage === 6) { modPage = 7; activeModSlot = 0; }
      else if (modPage === 7) { modPage = 8; activeModSlot = 0; }
      else { modPage = null; activeModSlot = -1; setNativePageVar(runtime, 0); restoreNativePage(slots, 0); }
      syncSlots();
      return true;
    } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      e.preventDefault?.();
      if (activeModSlot > 0) activeModSlot -= 1;
      else if (modPage === 8) { modPage = 7; activeModSlot = 7; }
      else if (modPage === 7) { modPage = 6; activeModSlot = 7; }
      else { modPage = null; activeModSlot = -1; setNativePageVar(runtime, 5); restoreNativePage(slots, 5); }
      syncSlots();
      return true;
    } else if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyZ' || e.code === 'KeyJ') {
      e.preventDefault?.();
      const idx = Math.max(0, Math.min(maxSlot, activeModSlot));
      const ov = overrideFrameForSlot(idx, lastNativePage);
      const modId = ov !== null ? modIdForFrame(ov) : null;
      if (modId) selectModById(runtime, modId, slots[idx]);
      return true;
    }
    return false;
  }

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
    for (const evt of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click']) {
      window.addEventListener(evt, onPointer, true);
    }
    window.addEventListener('touchstart', onPointer, { capture: true, passive: false });
    window.addEventListener('touchend', onPointer, { capture: true, passive: false });
    window.addEventListener('keydown', onKey, true);
  }

  function loop() {
    try { syncSlots(); } catch (_) {}
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(loop);
  }
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(loop);
  else if (typeof setInterval === 'function') setInterval(() => { try { syncSlots(); } catch (_) {} }, 100);

  window.ZLInGameSelect = {
    MOD_ORDER,
    FIRST_MOD_FRAME,
    refresh: syncSlots,
    getPage: () => modPage,
    setModPage: p => { modPage = (p === 6 || p === 7 || p === 8) ? p : null; activeModSlot = modPage ? 0 : -1; syncSlots(); return modPage; },
    handlePoint: (x, y) => handleLayoutPoint(window.cr_getC2Runtime?.(), { x, y }),
    handleKey: code => onKey({ code, preventDefault() {} }),
    onPointerEvent: onPointer
  };
})();

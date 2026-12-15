/* Resolve the actual Construct 2 HUD instances instead of fixed screen positions.
   IDs and type below were measured in the SHA-256-verified base.apk build. */
(() => {
  'use strict';
  const BATTLE_LAYOUT = 'Cena De Luta';
  const HUD_TYPE = 't242';
  const HUD_TEXTURE = 'images/hud_control_sprite-sheet0.png';
  const keys = {
    ArrowLeft: 0, KeyA: 0, ArrowRight: 1, KeyD: 1,
    ArrowUp: 2, KeyW: 2, ArrowDown: 3, KeyS: 3,
    KeyZ: 4, KeyC: 5, Space: 6, KeyQ: 7,
    KeyI: 8, KeyJ: 9, KeyK: 10, KeyL: 11, KeyP: 12, KeyO: 13, KeyU: 20
  };
  // These game actions listen for tap gestures, which time out on long holds.
  const tapOnPress = new Set([2, 4, 5, 9, 10, 11, 12, 13, 20]);
  // These control IDs change during character transformations in this build.
  const equivalentIds = {9: [9, 21], 10: [10, 17], 11: [11, 18], 12: [12, 19], 13: [13, 22]};
  let reverseHorizontal = false;
  let reverseVertical = false;
  const active = new Map();
  const heldCodes = new Map();
  let nextPointer = 1000;
  let animationFrame = 0;
  let releasingKeyboardTap = false;
  // Construct converts the second rapid tap to double-tap only. For keyboard
  // action keys, each press must remain a single tap; native touch is unchanged.
  const originalTrigger = cr.runtime.prototype.trigger;
  cr.runtime.prototype.trigger = function (condition, instance, value) {
    if (releasingKeyboardTap) {
      const touch = cr.plugins_?.Touch?.prototype?.cnds;
      if (touch) {
        if (condition === touch.OnDoubleTapGesture) condition = touch.OnTapGesture;
        else if (condition === touch.OnDoubleTapGestureObject) condition = touch.OnTapGestureObject;
      }
    }
    return originalTrigger.call(this, condition, instance, value);
  };

  function runtimeAndHud() {
    const runtime = window.cr_getC2Runtime?.();
    if (!runtime || runtime.running_layout?.name !== BATTLE_LAYOUT) return null;
    const type = runtime.types_by_index.find(t => t.name === HUD_TYPE);
    if (!type) return null;
    const instances = type.instances.filter(i => i.layer && i.curFrame?.texture_file === HUD_TEXTURE &&
      Number.isInteger(i.instance_vars?.[0]));
    return { runtime, instances };
  }

  function targetPoint(id) {
    const hud = runtimeAndHud();
    if (!hud) return null;
    const ids = equivalentIds[id] || [id];
    const inst = hud.instances.find(i => ids.includes(i.instance_vars[0]) && i.visible && i.layer.visible);
    if (!inst || !inst.contains_pt || !inst.update_bbox) return null;
    inst.update_bbox();
    const b = inst.bbox;
    if (![b.left, b.top, b.right, b.bottom].every(Number.isFinite) || b.right <= b.left || b.bottom <= b.top) return null;
    // Search interior points; directional-pad images use edge hotspots and may be rotated.
    const samples = [0.5, 0.375, 0.625, 0.25, 0.75, 0.125, 0.875];
    let candidate = null;
    findPoint: for (const fy of samples) for (const fx of samples) {
      const x = b.left + (b.right - b.left) * fx;
      const y = b.top + (b.bottom - b.top) * fy;
      if (!inst.contains_pt(x, y)) continue;
      const overlaps = hud.instances.some(other => {
        if (other === inst || !other.visible || other.layer !== inst.layer) return false;
        other.update_bbox();
        return other.contains_pt(x, y);
      });
      if (!overlaps) { candidate = {x, y}; break findPoint; }
    }
    if (!candidate) return null;
    let cx = inst.layer.layerToCanvas(candidate.x, candidate.y, true);
    let cy = inst.layer.layerToCanvas(candidate.x, candidate.y, false);
    const canvas = hud.runtime.canvas;
    const rect = canvas.getBoundingClientRect();
    // Convert backing-store pixels back to CSS pixels when HD/UHD/Retina DPR scaling is active.
    if (rect.width > 0 && rect.height > 0 && canvas.width > 0 && canvas.height > 0) {
      const probe0 = inst.layer.layerToCanvas(0, 290, true);
      const probe1 = inst.layer.layerToCanvas(542, 290, true);
      if (Number.isFinite(probe1 - probe0) && Math.abs(probe1 - probe0) > rect.width * 0.6) {
        cx *= rect.width / canvas.width;
        cy *= rect.height / canvas.height;
      }
    }
    if (![cx, cy, rect.left, rect.top, rect.width, rect.height].every(Number.isFinite) ||
        cx < 0 || cy < 0 || cx >= rect.width || cy >= rect.height) return null;
    return {canvas, x: rect.left + cx, y: rect.top + cy};
  }

  function dispatch(type, pointer, point, keyboardTap = false) {
    const previousTap = releasingKeyboardTap;
    releasingKeyboardTap = keyboardTap;
    try { point.canvas.dispatchEvent(new PointerEvent(type, {
      bubbles: true, cancelable: true, pointerType: 'touch', pointerId: pointer,
      clientX: point.x, clientY: point.y, width: 1, height: 1,
      pressure: (type === 'pointerup' || type === 'pointercancel') ? 0 : 0.5,
      buttons: (type === 'pointerup' || type === 'pointercancel') ? 0 : 1
    })); } finally { releasingKeyboardTap = previousTap; }
  }

  function releaseId(id, cancel = false) {
    const input = active.get(id);
    if (!input) return;
    if (input.timer) clearTimeout(input.timer);
    if (input.isDown) dispatch(cancel ? 'pointercancel' : 'pointerup', input.pointer, input.point, !cancel && tapOnPress.has(id));
    active.delete(id);
    for (const [code, codeId] of heldCodes) if (codeId === id) heldCodes.delete(code);
  }
  function releaseAll() {
    for (const id of [...active.keys()]) releaseId(id, true);
    if (animationFrame) cancelAnimationFrame(animationFrame);
    animationFrame = 0;
  }
  function update() {
    animationFrame = 0;
    for (const [id, input] of active) {
      if (!input.isDown) continue;
      const point = targetPoint(id);
      if (!point) { releaseId(id, true); continue; }
      if (Math.abs(point.x - input.point.x) > 0.5 || Math.abs(point.y - input.point.y) > 0.5) {
        dispatch('pointermove', input.pointer, point);
        input.point = point;
      }
    }
    if (active.size) animationFrame = requestAnimationFrame(update);
  }
  function mappedId(code) {
    let id = keys[code];
    if (reverseHorizontal) { if (id === 0) id = 1; else if (id === 1) id = 0; else if (id === 4) id = 5; else if (id === 5) id = 4; }
    if (reverseVertical) { if (id === 2) id = 3; else if (id === 3) id = 2; }
    return id;
  }
  function keyDown(code) {
    const id = mappedId(code);
    if (id === undefined || heldCodes.has(code)) return id !== undefined && heldCodes.has(code);
    if (active.has(id)) { heldCodes.set(code, id); return true; }
    const point = targetPoint(id);
    if (!point) return false;
    const input = {pointer: nextPointer++, point, isDown: true, timer: null};
    active.set(id, input);
    heldCodes.set(code, id);
    dispatch('pointerdown', input.pointer, point);
    if (tapOnPress.has(id)) {
      input.timer = setTimeout(() => {
        input.timer = null;
        if (active.get(id) === input && input.isDown) {
          dispatch('pointerup', input.pointer, input.point, true);
          input.isDown = false;
        }
      }, 90);
    }
    if (!animationFrame) animationFrame = requestAnimationFrame(update);
    return true;
  }
  function keyUp(code) {
    const id = heldCodes.get(code);
    if (id === undefined) return false;
    heldCodes.delete(code);
    if (![...heldCodes.values()].includes(id)) releaseId(id);
    return true;
  }
  function editable(target) {
    return !!(target?.closest && target.closest('button,input,select,textarea,[contenteditable="true"]'));
  }
  function setInversion(horizontal, vertical) {
    releaseAll();
    reverseHorizontal = !!horizontal;
    reverseVertical = !!vertical;
  }
  window.ZLControls = {keyDown, keyUp, releaseAll, setInversion};
  window.addEventListener('keydown', e => {
    if (e.ctrlKey || e.altKey || e.metaKey || editable(e.target)) return;
    if (keyDown(e.code)) e.preventDefault();
  }, true);
  window.addEventListener('keyup', e => { if (keyUp(e.code)) e.preventDefault(); }, true);
  window.addEventListener('blur', releaseAll);
  document.addEventListener('visibilitychange', () => { if (document.hidden) releaseAll(); });
})();

/* In-game Form Picker for ALL 45 Z Legends 3 fighters (135 modded forms, 3 per fighter).
   Click ANY of the 45 native fighter portraits on Character Select (Nova Selecao De Personagens)
   to open an arcade Form Picker overlay featuring the real fighter's modded pixel-art portraits,
   custom Ultimate move name, and SPD/DMG/ULT stats. Zero broken extra roster pages! */
(() => {
  'use strict';

  const SELECT_LAYOUT = 'Nova Selecao De Personagens';
  const SLOT_HW = 35;
  const SLOT_HH = 45;

  let pickerOpen = false;
  let pickerFighterId = 0;
  let pickerFocusIdx = 1;
  let pickedFighterId = 0;
  let pickedFormIdx = 0;
  let swallowUpUntil = 0;
  let swallowPt = null;
  let pill = null;
  let pickerEl = null;

  function cacheBust(url) {
    const v = typeof window !== 'undefined' ? window.ZLBuildId : '';
    if (!v) return url;
    return url + (url.includes('?') ? '&' : '?') + 'v=' + encodeURIComponent(String(v));
  }

  function getGlobal(runtime, name) {
    const vars = runtime?.all_global_vars;
    if (!Array.isArray(vars)) return undefined;
    return vars.find(v => v && v.name === name)?.data;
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
    const row = t240.instances.filter(inst => Math.abs((inst.y || 510) - 510) < 40);
    const list = row.length >= 8 ? row : t240.instances;
    return list.slice().sort((a, b) => a.x - b.x).slice(0, 8);
  }

  function showReadyButton(runtime) {
    const t239 = runtime?.types_by_index?.find(t => t && t.name === 't239');
    if (t239 && Array.isArray(t239.instances)) {
      for (const inst of t239.instances) {
        inst.visible = true;
        inst.opacity = 1;
      }
    }
  }

  function setPreviewFighterAnim(runtime, fighterId) {
    const t236 = runtime?.types_by_index?.find(t => t && t.name === 't236');
    const animByFighterId = {
      1: 'GokuUi', 2: 'GogetaBlue', 3: 'VegettoBlue', 4: 'GogetaSsj4', 5: 'Moro73',
      6: 'GohanSsj2', 7: 'Raditz', 8: 'Tienshihan', 9: 'BrolyZ', 10: 'Kefla',
      11: 'VegetaSagaSaiyan', 12: 'Hitto', 13: 'Bardock', 14: 'BardockSSJ', 15: 'GohanBeast',
      16: 'BrolyIkari', 17: 'GokuBase', 18: 'GokuSsj', 19: 'GokuBlackRose', 20: 'MiraiTrunks',
      21: 'ZamasuFusion', 22: 'Jiren', 23: 'SuperBaby2', 24: 'Janemba', 25: 'Nappa',
      26: 'VegetaSsj', 27: 'MiraiGohan', 28: 'Piccolo', 29: 'Android18', 30: 'Bills',
      31: 'Android17', 32: 'Cell', 33: 'KidBuu', 34: 'VegetaEgo', 35: 'Freeza',
      36: 'GokuBlue', 37: 'Ginyu', 38: 'MajinBuu', 39: 'GohanUltimate', 40: 'VegetaBase',
      41: 'Cooler', 42: 'Krillin', 43: 'SuperTrunks', 44: 'Android21', 45: 'GokuGT',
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

  function ensureStyles() {
    if (typeof document === 'undefined' || !document.head || document.getElementById('zl-picker-styles')) return;
    const st = document.createElement('style');
    st.id = 'zl-picker-styles';
    st.textContent = `
      #zl-form-picker {
        position: fixed; inset: 0; z-index: 20; display: flex; align-items: center; justify-content: center;
        background: rgba(6, 10, 20, 0.72); backdrop-filter: blur(5px); font-family: system-ui, sans-serif; color: #f2f7ff;
      }
      #zl-form-picker[hidden] { display: none; }
      .zl-fp-box {
        width: min(760px, 94vw); background: linear-gradient(180deg, #121c30, #0a1120);
        border: 2px solid #6ef2ff; border-radius: 14px; padding: 16px 18px 14px;
        box-shadow: 0 22px 64px rgba(0,0,0,0.78), 0 0 32px rgba(110,242,255,0.22);
      }
      .zl-fp-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 12px; }
      .zl-fp-title { font-size: 16px; font-weight: 900; letter-spacing: .05em; text-transform: uppercase; color: #fff; }
      .zl-fp-credit { font-size: 10px; font-weight: 700; color: #6ef2ff; letter-spacing: .06em; }
      .zl-fp-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
      @media(max-width:640px){ .zl-fp-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
      .zl-fp-card {
        display: flex; flex-direction: column; align-items: center; text-align: center; gap: 6px;
        padding: 10px 8px; border-radius: 10px; background: rgba(18, 28, 48, 0.92);
        border: 2px solid rgba(141, 208, 250, 0.28); color: #f2f7ff; cursor: pointer;
        transition: transform .12s ease, border-color .12s ease, box-shadow .12s ease;
      }
      .zl-fp-card:hover, .zl-fp-card.focused {
        transform: translateY(-2px); border-color: var(--accent, #6ef2ff);
        box-shadow: 0 6px 20px rgba(0,0,0,0.5), 0 0 16px rgba(110,242,255,0.28);
      }
      .zl-fp-card img {
        width: 60px; height: 84px; image-rendering: pixelated; border-radius: 6px;
        border: 2px solid var(--accent, #8dd0fa); background: #0a101d;
      }
      .zl-fp-tier { font-size: 9px; font-weight: 800; letter-spacing: .12em; color: var(--accent, #8dd0fa); text-transform: uppercase; }
      .zl-fp-name { font-size: 12px; font-weight: 800; line-height: 1.15; }
      .zl-fp-ult { font-size: 10px; color: #b8cde6; line-height: 1.2; min-height: 24px; }
      .zl-fp-stats { display: flex; flex-wrap: wrap; justify-content: center; gap: 3px; }
      .zl-fp-stats span { font-size: 9px; font-weight: 700; padding: 1px 5px; border-radius: 999px; background: rgba(255,255,255,0.09); color: #e2eeff; }
      .zl-fp-foot { display: flex; align-items: center; justify-content: space-between; margin-top: 12px; gap: 8px; }
      .zl-fp-hint { font-size: 10px; color: #9db6d2; }
      .zl-fp-close {
        padding: 5px 12px; border-radius: 7px; border: 1px solid rgba(180,217,242,0.45);
        background: #1f334f; color: #eef4ff; font-size: 11px; font-weight: 700; cursor: pointer;
      }
      #zl-select-pill {
        position: fixed; top: 6px; left: 50%; transform: translateX(-50%); z-index: 8;
        display: inline-flex; align-items: center; gap: 8px;
        background: rgba(10,18,32,0.92); border: 2px solid #6ef2ff; border-radius: 999px;
        padding: 4px 12px; font: 700 11px system-ui, sans-serif; color: #eef4ff;
        white-space: nowrap; box-shadow: 0 4px 18px rgba(0,0,0,0.58);
      }
      #zl-select-pill[hidden] { display: none; }
      #zl-select-pill button {
        border: 1px solid rgba(110,242,255,0.65); background: #193250; color: #6ef2ff;
        border-radius: 999px; padding: 2px 8px; font: 700 10px system-ui, sans-serif; cursor: pointer;
      }
      #zl-select-pill button:hover { background: #26486e; }
    `;
    document.head.appendChild(st);
  }

  function closePicker() {
    pickerOpen = false;
    if (pickerEl) pickerEl.hidden = true;
  }

  function selectForm(runtime, fighterId, formIdx) {
    const skins = window.ZLFanSkins;
    if (!skins) return false;
    const fid = Number(fighterId);
    const idx = Number(formIdx);
    pickedFighterId = fid;
    pickedFormIdx = idx;
    const key = idx >= 1 && idx <= 3 ? skins.setForm(fid, idx) : skins.set('original');
    if (runtime && fid >= 1 && fid <= 45) {
      setGlobal(runtime, 'Jogador', fid);
      setPreviewFighterAnim(runtime, fid);
      showReadyButton(runtime);
      runtime.redraw = true;
    }
    syncParentSidebar(key);
    closePicker();
    refreshPill(runtime);
    return true;
  }

  function openPicker(runtime, fighterId) {
    const fid = Number(fighterId);
    if (!(fid >= 1 && fid <= 45)) return false;
    const skins = window.ZLFanSkins;
    const forms = skins?.getFormsForFighter?.(fid) || [];
    if (!forms.length) return false;
    pickerFighterId = fid;
    pickerFocusIdx = Math.min(forms.length - 1, pickedFighterId === fid ? pickedFormIdx : 1);
    pickerOpen = true;
    if (runtime) {
      setGlobal(runtime, 'Jogador', fid);
      setPreviewFighterAnim(runtime, fid);
      runtime.redraw = true;
    }
    if (typeof document === 'undefined' || !document.createElement || !document.body) return true;
    ensureStyles();
    if (!pickerEl) {
      pickerEl = document.createElement('div');
      pickerEl.id = 'zl-form-picker';
      document.body.appendChild(pickerEl);
    }
    while (pickerEl.firstChild) pickerEl.removeChild(pickerEl.firstChild);

    const box = document.createElement('div');
    box.className = 'zl-fp-box';
    const baseName = forms[0]?.name?.replace(/\s*\(Base\)$/i, '') || `Fighter #${fid}`;

    const head = document.createElement('div');
    head.className = 'zl-fp-head';
    const title = document.createElement('div');
    title.className = 'zl-fp-title';
    title.textContent = `${baseName} · Choose Form`;
    const credit = document.createElement('div');
    credit.className = 'zl-fp-credit';
    credit.textContent = 'Made and ported by ndx';
    head.appendChild(title);
    head.appendChild(credit);
    box.appendChild(head);

    const grid = document.createElement('div');
    grid.className = 'zl-fp-grid';
    forms.forEach((fm, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'zl-fp-card' + (idx === pickerFocusIdx ? ' focused' : '');
      btn.style.setProperty('--accent', fm.accent || '#6ef2ff');
      const tier = document.createElement('div');
      tier.className = 'zl-fp-tier';
      tier.textContent = idx === 0 ? 'BASE [1]' : `FORM ${idx} [${idx + 1}]`;
      const img = document.createElement('img');
      img.src = fm.portrait || cacheBust(`mod-portraits/${fid}-${idx}.png`);
      img.alt = fm.name;
      const name = document.createElement('div');
      name.className = 'zl-fp-name';
      name.textContent = fm.name;
      const ult = document.createElement('div');
      ult.className = 'zl-fp-ult';
      ult.textContent = fm.ultName ? `ULT: ${fm.ultName}` : '';
      const stats = document.createElement('div');
      stats.className = 'zl-fp-stats';
      if (idx === 0) {
        const s = document.createElement('span'); s.textContent = 'Original Moves'; stats.appendChild(s);
      } else {
        for (const label of [
          `${Number(fm.speed || 1).toFixed(2)}× SPD`,
          `${Math.round((Number(fm.beamDmg || 1) - 1) * 100)}% DMG`,
          `${Number(fm.ultMult || 1).toFixed(2)}× ULT`,
        ]) {
          const s = document.createElement('span'); s.textContent = label; stats.appendChild(s);
        }
      }
      btn.appendChild(tier);
      btn.appendChild(img);
      btn.appendChild(name);
      btn.appendChild(ult);
      btn.appendChild(stats);
      btn.addEventListener('click', e => {
        e.stopPropagation();
        selectForm(window.cr_getC2Runtime?.(), fid, idx);
      });
      grid.appendChild(btn);
    });
    box.appendChild(grid);

    const foot = document.createElement('div');
    foot.className = 'zl-fp-foot';
    const hint = document.createElement('div');
    hint.className = 'zl-fp-hint';
    hint.textContent = 'Click a form card or press 1–4 · [Esc] cancel · Every form uses real Z Legends 3 sprites + custom Ultimate!';
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'zl-fp-close';
    closeBtn.textContent = 'Keep Current';
    closeBtn.addEventListener('click', e => { e.stopPropagation(); closePicker(); });
    foot.appendChild(hint);
    foot.appendChild(closeBtn);
    box.appendChild(foot);

    pickerEl.appendChild(box);
    pickerEl.hidden = false;
    return true;
  }

  function refreshPill(runtime) {
    if (typeof document === 'undefined' || !document.createElement || !document.body) return;
    if (!runtime || runtime.running_layout?.name !== SELECT_LAYOUT) {
      if (pill) pill.hidden = true;
      closePicker();
      return;
    }
    ensureStyles();
    if (!pill) {
      pill = document.createElement('div');
      pill.id = 'zl-select-pill';
      document.body.appendChild(pill);
    }
    const status = window.ZLFanSkins?.status?.();
    const profile = status?.profile;
    const jog = Number(getGlobal(runtime, 'Jogador') || 0) || pickedFighterId;
    while (pill.firstChild) pill.removeChild(pill.firstChild);

    const txt = document.createElement('span');
    if (profile && profile.formIdx > 0) {
      txt.textContent = `${profile.name} · ${profile.ultName || 'Overdrive'} · Made & ported by ndx`;
      pill.style.borderColor = profile.badge || '#6ef2ff';
    } else {
      txt.textContent = 'Click any character for 3 modded forms · Made & ported by ndx';
      pill.style.borderColor = '#6ef2ff';
    }
    pill.appendChild(txt);

    if (jog >= 1 && jog <= 45) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = 'Change Form';
      btn.addEventListener('click', e => {
        e.stopPropagation();
        openPicker(window.cr_getC2Runtime?.(), jog);
      });
      pill.appendChild(btn);
    }
    pill.hidden = false;
  }

  function clientToLayout(runtime, canvas, clientX, clientY) {
    if (!canvas || typeof canvas.getBoundingClientRect !== 'function') return null;
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    const cx = clientX - r.left;
    const cy = clientY - r.top;
    const layers = runtime?.running_layout?.layers || [];
    const slotLayer = getSlots(runtime)[0]?.layer;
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

  function slotHit(slot, pt) {
    slot.update_bbox?.();
    const b = slot.bbox;
    if (b && Number.isFinite(b.left) && Number.isFinite(b.right) && b.right > b.left) {
      return pt.x >= b.left - 4 && pt.x <= b.right + 4 && pt.y >= b.top - 4 && pt.y <= b.bottom + 4;
    }
    return Math.abs(pt.x - slot.x) <= SLOT_HW && Math.abs(pt.y - slot.y) <= SLOT_HH;
  }

  function handleLayoutPoint(runtime, pt) {
    if (!runtime || !pt || runtime.running_layout?.name !== SELECT_LAYOUT) return false;
    if (pickerOpen) return true;
    const slots = getSlots(runtime);
    const curJog = Number(getGlobal(runtime, 'Jogador') || 0);
    for (const slot of slots) {
      if (!slot.visible) continue;
      if (!slotHit(slot, pt)) continue;
      const fid = Number(slot.cur_frame ?? -1);
      if (fid >= 1 && fid <= 45) {
        // Open Form Picker whenever picking P1 (Jogador == 0), OR clicking the currently selected P1 fighter!
        if (curJog === 0 || curJog === fid) {
          openPicker(runtime, fid);
          return true;
        }
        // Otherwise let C2 pick P2/CPU without disturbing P1's active modded form.
        return false;
      }
    }
    return false;
  }

  function blockEvent(e) {
    e.preventDefault?.();
    e.stopImmediatePropagation?.();
    e.stopPropagation?.();
  }

  function onPointer(e) {
    if (pickerOpen) return; // Let real DOM form cards receive clicks!
    const runtime = window.cr_getC2Runtime?.();
    if (!runtime || runtime.running_layout?.name !== SELECT_LAYOUT) return;
    if (e.target && e.target.closest?.('#zl-form-picker, #zl-select-pill')) return;
    const t = Date.now();
    const touch = e.touches?.[0] || e.changedTouches?.[0] || e;
    const canvas = runtime.canvas || document.getElementById('c2canvas');
    const pt = clientToLayout(runtime, canvas, touch.clientX, touch.clientY);
    if (e.type === 'pointerup' || e.type === 'mouseup' || e.type === 'touchend' || e.type === 'click') {
      if (t <= swallowUpUntil && swallowPt && pt && Math.abs(pt.x - swallowPt.x) <= 64 && Math.abs(pt.y - swallowPt.y) <= 64) {
        blockEvent(e);
      }
      return;
    }
    if (handleLayoutPoint(runtime, pt)) {
      swallowUpUntil = t + 360;
      swallowPt = pt;
      blockEvent(e);
    }
  }

  function onKey(e) {
    if (e.ctrlKey || e.altKey || e.metaKey) return false;
    const runtime = window.cr_getC2Runtime?.();
    if (!runtime || runtime.running_layout?.name !== SELECT_LAYOUT) return false;
    if (e.code === 'Tab' || e.code === 'KeyF') {
      const jog = Number(getGlobal(runtime, 'Jogador') || 0) || pickedFighterId;
      if (jog >= 1 && jog <= 45) {
        e.preventDefault?.();
        openPicker(runtime, jog);
        return true;
      }
      return false;
    }
    if (!pickerOpen) return false;
    if (e.code === 'Escape') {
      e.preventDefault?.();
      closePicker();
      return true;
    }
    if (e.code === 'Digit1') { e.preventDefault?.(); selectForm(runtime, pickerFighterId, 0); return true; }
    if (e.code === 'Digit2') { e.preventDefault?.(); selectForm(runtime, pickerFighterId, 1); return true; }
    if (e.code === 'Digit3') { e.preventDefault?.(); selectForm(runtime, pickerFighterId, 2); return true; }
    if (e.code === 'Digit4') { e.preventDefault?.(); selectForm(runtime, pickerFighterId, 3); return true; }
    if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      e.preventDefault?.();
      pickerFocusIdx = (pickerFocusIdx + 1) % 4;
      openPicker(runtime, pickerFighterId);
      return true;
    }
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      e.preventDefault?.();
      pickerFocusIdx = (pickerFocusIdx + 3) % 4;
      openPicker(runtime, pickerFighterId);
      return true;
    }
    if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyZ' || e.code === 'KeyJ') {
      e.preventDefault?.();
      selectForm(runtime, pickerFighterId, pickerFocusIdx);
      return true;
    }
    return false;
  }

  if (typeof window.addEventListener === 'function') {
    for (const evt of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click']) {
      window.addEventListener(evt, onPointer, true);
    }
    window.addEventListener('touchstart', onPointer, { capture: true, passive: false });
    window.addEventListener('touchend', onPointer, { capture: true, passive: false });
    window.addEventListener('keydown', onKey, true);
  }

  function syncTick() {
    const runtime = window.cr_getC2Runtime?.();
    if (!runtime) return;
    if (pickedFighterId > 0 && pickedFormIdx > 0) {
      const curJog = getGlobal(runtime, 'Jogador');
      if (curJog === 0) setGlobal(runtime, 'Jogador', pickedFighterId);
    }
    refreshPill(runtime);
  }

  if (typeof setInterval === 'function') setInterval(() => { try { syncTick(); } catch (_) {} }, 180);

  window.ZLInGameSelect = {
    refresh: syncTick,
    openPicker: fid => openPicker(window.cr_getC2Runtime?.(), fid),
    closePicker,
    isPickerOpen: () => pickerOpen,
    selectForm: (fid, idx) => selectForm(window.cr_getC2Runtime?.(), fid, idx),
    handlePoint: (x, y) => handleLayoutPoint(window.cr_getC2Runtime?.(), { x, y }),
    handleKey: code => onKey({ code, preventDefault() {} }),
    onPointerEvent: onPointer,
  };
})();

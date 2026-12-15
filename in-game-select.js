/* Non-blocking native Character Select Form Picker for ALL 45 Z Legends 3 fighters (135 modded forms).
   CRITICAL FIX: Normal clicks on t240 fighter slots are NOT swallowed — Construct 2 runs its REAL
   selection event sheet natively (setting Jogador/Inimigo/2v2/3v3/Tournament cursor, announcer audio,
   t236 preview, and t239 Start button). Watching Jogador change automatically opens the 4-card
   Form Picker right above the roster bar! Also fixes all 6 t236 preview animation names to match data.js. */
(() => {
  'use strict';

  const SELECT_LAYOUT = 'Nova Selecao De Personagens';
  const SLOT_HW = 35;
  const SLOT_HH = 45;

  // Exact verified t236 animation names from data.js (select-info.json).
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

  let pickerOpen = false;
  let pickerFighterId = 0;
  let pickerFocusIdx = 1;
  let lastSeenJog = 0;
  let dismissedJog = 0;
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

  function setPreviewFighterAnim(runtime, fighterId) {
    const t236 = runtime?.types_by_index?.find(t => t && t.name === 't236');
    const targetName = ANIM_BY_FIGHTER_ID[fighterId];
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
        position: fixed; left: 50%; top: 44%; transform: translate(-50%, -50%); z-index: 20;
        font-family: system-ui, sans-serif; color: #f2f7ff; pointer-events: auto;
      }
      #zl-form-picker[hidden] { display: none; }
      .zl-fp-box {
        width: min(740px, 94vw); background: linear-gradient(180deg, rgba(16,26,46,0.96), rgba(9,15,28,0.97));
        border: 2px solid #6ef2ff; border-radius: 14px; padding: 13px 15px 11px;
        box-shadow: 0 22px 64px rgba(0,0,0,0.82), 0 0 32px rgba(110,242,255,0.24);
      }
      .zl-fp-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 10px; }
      .zl-fp-title { font-size: 15px; font-weight: 900; letter-spacing: .05em; text-transform: uppercase; color: #fff; }
      .zl-fp-credit { font-size: 10px; font-weight: 700; color: #6ef2ff; letter-spacing: .06em; }
      .zl-fp-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 9px; }
      @media(max-width:640px){ .zl-fp-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
      .zl-fp-card {
        display: flex; flex-direction: column; align-items: center; text-align: center; gap: 5px;
        padding: 9px 7px; border-radius: 10px; background: rgba(18, 28, 48, 0.94);
        border: 2px solid rgba(141, 208, 250, 0.28); color: #f2f7ff; cursor: pointer;
        transition: transform .12s ease, border-color .12s ease, box-shadow .12s ease;
      }
      .zl-fp-card:hover, .zl-fp-card.focused {
        transform: translateY(-2px); border-color: var(--accent, #6ef2ff);
        box-shadow: 0 6px 20px rgba(0,0,0,0.5), 0 0 16px rgba(110,242,255,0.28);
      }
      .zl-fp-card img {
        width: 56px; height: 78px; image-rendering: pixelated; border-radius: 6px;
        border: 2px solid var(--accent, #8dd0fa); background: #0a101d;
      }
      .zl-fp-tier { font-size: 9px; font-weight: 800; letter-spacing: .12em; color: var(--accent, #8dd0fa); text-transform: uppercase; }
      .zl-fp-name { font-size: 12px; font-weight: 800; line-height: 1.15; }
      .zl-fp-ult { font-size: 10px; color: #b8cde6; line-height: 1.2; min-height: 22px; }
      .zl-fp-stats { display: flex; flex-wrap: wrap; justify-content: center; gap: 3px; }
      .zl-fp-stats span { font-size: 9px; font-weight: 700; padding: 1px 5px; border-radius: 999px; background: rgba(255,255,255,0.09); color: #e2eeff; }
      .zl-fp-foot { display: flex; align-items: center; justify-content: space-between; margin-top: 10px; gap: 8px; }
      .zl-fp-hint { font-size: 10px; color: #9db6d2; }
      .zl-fp-close {
        padding: 4px 11px; border-radius: 7px; border: 1px solid rgba(180,217,242,0.45);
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

  function closePicker(markDismissed) {
    if (markDismissed && pickerFighterId > 0) dismissedJog = pickerFighterId;
    pickerOpen = false;
    if (pickerEl) pickerEl.hidden = true;
  }

  function selectForm(runtime, fighterId, formIdx) {
    const skins = window.ZLFanSkins;
    if (!skins) return false;
    const fid = Number(fighterId);
    const idx = Number(formIdx);
    const key = idx >= 1 && idx <= 3 ? skins.setForm(fid, idx) : skins.set('original');
    if (runtime && fid >= 1 && fid <= 45) {
      setGlobal(runtime, 'Jogador', fid);
      setPreviewFighterAnim(runtime, fid);
      runtime.redraw = true;
    }
    dismissedJog = fid;
    lastSeenJog = fid;
    syncParentSidebar(key);
    closePicker(false);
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
    const active = skins?.status?.()?.profile;
    pickerFocusIdx = (active && active.fighterId === fid && active.formIdx >= 1) ? active.formIdx : 1;
    pickerOpen = true;
    if (runtime) {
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
    hint.textContent = 'Click a form card or press 1–4 · [Esc] keep current · [F] reopen anytime';
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'zl-fp-close';
    closeBtn.textContent = 'Close';
    closeBtn.addEventListener('click', e => { e.stopPropagation(); closePicker(true); });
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
      closePicker(false);
      return;
    }
    ensureStyles();
    if (!pill) {
      pill = document.createElement('div');
      pill.id = 'zl-select-pill';
      document.body.appendChild(pill);
    }
    const profile = window.ZLFanSkins?.status?.()?.profile;
    const jog = Number(getGlobal(runtime, 'Jogador') || 0);
    while (pill.firstChild) pill.removeChild(pill.firstChild);

    const txt = document.createElement('span');
    if (profile && profile.formIdx > 0 && profile.fighterId === jog) {
      txt.textContent = `${profile.name} · ${profile.ultName || 'Overdrive'} · by ndx`;
      pill.style.borderColor = profile.badge || '#6ef2ff';
    } else if (profile && profile.formIdx > 0) {
      txt.textContent = `Form: ${profile.name} · pick ${profile.baseLabel} or Change Form · by ndx`;
      pill.style.borderColor = profile.badge || '#6ef2ff';
    } else {
      txt.textContent = 'Pick any fighter for 3 modded forms · Made & ported by ndx';
      pill.style.borderColor = '#6ef2ff';
    }
    pill.appendChild(txt);

    if (jog >= 1 && jog <= 45) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = 'Change Form [F]';
      btn.addEventListener('click', e => {
        e.stopPropagation();
        dismissedJog = 0;
        openPicker(window.cr_getC2Runtime?.(), jog);
      });
      pill.appendChild(btn);
    }
    pill.hidden = false;
  }

  function slotHit(slot, pt) {
    slot.update_bbox?.();
    const b = slot.bbox;
    if (b && Number.isFinite(b.left) && Number.isFinite(b.right) && b.right > b.left) {
      return pt.x >= b.left - 4 && pt.x <= b.right + 4 && pt.y >= b.top - 4 && pt.y <= b.bottom + 4;
    }
    return Math.abs(pt.x - slot.x) <= SLOT_HW && Math.abs(pt.y - slot.y) <= SLOT_HH;
  }

  // Non-blocking helper: opens the Form Picker for direct programmatic calls / tests without blocking C2 native selection.
  function handleLayoutPoint(runtime, pt) {
    if (!runtime || !pt || runtime.running_layout?.name !== SELECT_LAYOUT) return false;
    const slots = getSlots(runtime);
    const curJog = Number(getGlobal(runtime, 'Jogador') || 0);
    for (const slot of slots) {
      if (!slot.visible || !slotHit(slot, pt)) continue;
      const fid = Number(slot.cur_frame ?? -1);
      if (fid >= 1 && fid <= 45) {
        if (curJog === 0 || curJog === fid) {
          setGlobal(runtime, 'Jogador', fid);
          openPicker(runtime, fid);
          return true;
        }
        return false;
      }
    }
    return false;
  }

  function onKey(e) {
    if (e.ctrlKey || e.altKey || e.metaKey) return false;
    const runtime = window.cr_getC2Runtime?.();
    if (!runtime || runtime.running_layout?.name !== SELECT_LAYOUT) return false;
    if (e.code === 'Tab' || e.code === 'KeyF') {
      const jog = Number(getGlobal(runtime, 'Jogador') || 0);
      if (jog >= 1 && jog <= 45) {
        e.preventDefault?.();
        dismissedJog = 0;
        openPicker(runtime, jog);
        return true;
      }
      return false;
    }
    if (!pickerOpen) return false;
    if (e.code === 'Escape') { e.preventDefault?.(); closePicker(true); return true; }
    if (e.code === 'Digit1') { e.preventDefault?.(); selectForm(runtime, pickerFighterId, 0); return true; }
    if (e.code === 'Digit2') { e.preventDefault?.(); selectForm(runtime, pickerFighterId, 1); return true; }
    if (e.code === 'Digit3') { e.preventDefault?.(); selectForm(runtime, pickerFighterId, 2); return true; }
    if (e.code === 'Digit4') { e.preventDefault?.(); selectForm(runtime, pickerFighterId, 3); return true; }
    if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      e.preventDefault?.(); pickerFocusIdx = (pickerFocusIdx + 1) % 4; openPicker(runtime, pickerFighterId); return true;
    }
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      e.preventDefault?.(); pickerFocusIdx = (pickerFocusIdx + 3) % 4; openPicker(runtime, pickerFighterId); return true;
    }
    if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyZ' || e.code === 'KeyJ') {
      e.preventDefault?.(); selectForm(runtime, pickerFighterId, pickerFocusIdx); return true;
    }
    return false;
  }

  if (typeof window.addEventListener === 'function') {
    window.addEventListener('keydown', onKey, true);
  }

  function syncTick() {
    const runtime = window.cr_getC2Runtime?.();
    if (!runtime) return;
    if (runtime.running_layout?.name !== SELECT_LAYOUT) {
      lastSeenJog = 0;
      dismissedJog = 0;
      refreshPill(runtime);
      return;
    }
    const jog = Number(getGlobal(runtime, 'Jogador') || 0);
    // Automatically pop open Form Picker whenever C2 natively updates Jogador to a newly picked fighter!
    if (jog >= 1 && jog <= 45 && jog !== lastSeenJog) {
      lastSeenJog = jog;
      if (jog !== dismissedJog && !pickerOpen) {
        openPicker(runtime, jog);
      }
    }
    refreshPill(runtime);
  }

  if (typeof setInterval === 'function') setInterval(() => { try { syncTick(); } catch (_) {} }, 120);

  window.ZLInGameSelect = {
    ANIM_BY_FIGHTER_ID,
    refresh: syncTick,
    openPicker: fid => openPicker(window.cr_getC2Runtime?.(), fid),
    closePicker: () => closePicker(true),
    isPickerOpen: () => pickerOpen,
    selectForm: (fid, idx) => selectForm(window.cr_getC2Runtime?.(), fid, idx),
    handlePoint: (x, y) => handleLayoutPoint(window.cr_getC2Runtime?.(), { x, y }),
    handleKey: code => onKey({ code, preventDefault() {} }),
  };
})();

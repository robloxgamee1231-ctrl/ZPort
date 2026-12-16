(() => {
  'use strict';
  const STORAGE_CUSTOM = 'ZLegendsCustomFighters';
  const frame = document.getElementById('game');
  const layout = document.getElementById('layout');
  const panelToggle = document.getElementById('panel-toggle');
  function controller() { try { return frame.contentWindow?.ZLControls; } catch (_) { return null; } }
  function skinApi() { try { return frame.contentWindow?.ZLFanSkins; } catch (_) { return null; } }
  function interactive(target) { return !!(target?.closest && target.closest('button,input,select,textarea,[contenteditable="true"]')); }

  const reverseX = document.getElementById('reverse-x');
  const reverseY = document.getElementById('reverse-y');
  try {
    const preferences = JSON.parse(localStorage.getItem('ZLegendsPCDirections') || '{}');
    reverseX.checked = preferences.horizontal === true;
    reverseY.checked = preferences.vertical === true;
  } catch (_) { /* Storage may be unavailable in an embedded preview. */ }
  function applyDirections() {
    controller()?.setInversion(reverseX.checked, reverseY.checked);
    try { localStorage.setItem('ZLegendsPCDirections', JSON.stringify({horizontal: reverseX.checked, vertical: reverseY.checked})); } catch (_) {}
  }
  reverseX.addEventListener('change', applyDirections);
  reverseY.addEventListener('change', applyDirections);
  frame.addEventListener('load', applyDirections);

  const resolution = document.getElementById('resolution');
  const validResolutions = new Set(['hd', 'uhd', 'auto', 'balanced']);
  try {
    const savedRes = localStorage.getItem('ZLegendsResolution');
    if (savedRes === 'qhd') resolution.value = 'uhd';
    else resolution.value = (savedRes && validResolutions.has(savedRes)) ? savedRes : 'hd';
  } catch (_) {
    resolution.value = 'hd';
  }
  if (!resolution.value) resolution.value = 'hd';
  resolution.addEventListener('change', () => {
    try { localStorage.setItem('ZLegendsResolution', resolution.value); } catch (_) {}
    frame.contentWindow?.location.reload();
  });

  const textureFilter = document.getElementById('texture-filter');
  const validFilters = new Set(['smooth', 'crisp', 'retro']);
  try {
    const savedFilter = localStorage.getItem('ZLegendsFilter');
    textureFilter.value = (savedFilter && validFilters.has(savedFilter)) ? savedFilter : 'smooth';
  } catch (_) {
    textureFilter.value = 'smooth';
  }
  if (!textureFilter.value) textureFilter.value = 'smooth';
  textureFilter.addEventListener('change', () => {
    try { localStorage.setItem('ZLegendsFilter', textureFilter.value); } catch (_) {}
    try { frame.contentWindow?.ZLQuality?.setFilter(textureFilter.value); } catch (_) {}
    frame.contentWindow?.location.reload();
  });

  // Modded & user-created custom fighters
  const fanSkin = document.getElementById('fan-skin');
  const customGroup = document.getElementById('custom-fighters-group');
  const modHelp = document.getElementById('mod-help');
  const deleteCustomBtn = document.getElementById('delete-custom');
  const cfName = document.getElementById('cf-name');
  const cfBase = document.getElementById('cf-base');
  const cfHue = document.getElementById('cf-hue');
  const cfSat = document.getElementById('cf-sat');
  const cfBright = document.getElementById('cf-bright');
  const cfSpeed = document.getElementById('cf-speed');
  const cfJump = document.getElementById('cf-jump');
  const cfSwatch = document.getElementById('cf-swatch');
  const cfSave = document.getElementById('cf-save');
  const creatorDrawer = document.getElementById('creator-drawer');

  function loadCustomFighters() {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_CUSTOM) || '[]');
      return Array.isArray(parsed) ? parsed.filter(x => x && x.id && x.type && x.name) : [];
    } catch (_) {
      return [];
    }
  }
  function saveCustomFighters(list) {
    try { localStorage.setItem(STORAGE_CUSTOM, JSON.stringify(list)); } catch (_) {}
  }

  let customFighters = loadCustomFighters();

  function renderCustomOptions() {
    if (!customGroup) return;
    while (customGroup.firstChild) customGroup.removeChild(customGroup.firstChild);
    for (const fighter of customFighters) {
      const opt = document.createElement('option');
      opt.value = fighter.id;
      opt.textContent = `${fighter.name} (${fighter.baseLabel || fighter.type})`;
      customGroup.appendChild(opt);
    }
  }

  function populateBaseFighters() {
    const bases = skinApi()?.BASE_FIGHTERS;
    if (!cfBase || !Array.isArray(bases) || cfBase.options?.length === bases.length) return;
    while (cfBase.firstChild) cfBase.removeChild(cfBase.firstChild);
    for (const b of bases) {
      const opt = document.createElement('option');
      opt.value = b.type;
      opt.textContent = b.label;
      cfBase.appendChild(opt);
    }
    cfBase.value = 't57';
  }

  function updateCreatorPreview() {
    if (!cfHue) return;
    const h = Number(cfHue.value || 0);
    const s = Number(cfSat.value || 100);
    const b = Number(cfBright.value || 100);
    const sp = Number(cfSpeed.value || 100) / 100;
    const jp = Number(cfJump.value || 100) / 100;
    const setTxt = (id, text) => { const n = document.getElementById(id); if (n) n.textContent = text; };
    setTxt('cf-hue-val', `${h}°`);
    setTxt('cf-sat-val', `${s}%`);
    setTxt('cf-bright-val', `${b}%`);
    setTxt('cf-speed-val', `${sp.toFixed(2)}×`);
    setTxt('cf-jump-val', `${jp.toFixed(2)}×`);
    if (cfSwatch?.style) {
      cfSwatch.style.filter = `hue-rotate(${h}deg) saturate(${s}%) brightness(${b}%)`;
    }
  }

  function movesetApi() { try { return frame.contentWindow?.ZLModMovesets; } catch (_) { return null; } }
  const movesetCard = document.getElementById('moveset-card');

  function renderMovesetCard(id, customProfile) {
    if (!movesetCard) return;
    while (movesetCard.firstChild) movesetCard.removeChild(movesetCard.firstChild);
    const data = (!customProfile && id && id !== 'original') ? movesetApi()?.getMoveList?.(id) : null;
    if (!data) { movesetCard.hidden = true; return; }

    const head = document.createElement('div');
    head.className = 'ms-head';
    const title = document.createElement('span');
    title.className = 'ms-title';
    title.textContent = data.title;
    const arch = document.createElement('span');
    arch.className = 'ms-arch';
    arch.textContent = data.archetype;
    head.appendChild(title);
    head.appendChild(arch);
    movesetCard.appendChild(head);

    if (data.summary) {
      const sum = document.createElement('p');
      sum.className = 'ms-summary';
      sum.textContent = data.summary;
      movesetCard.appendChild(sum);
    }

    const stats = document.createElement('div');
    stats.className = 'ms-stats';
    const chips = [
      `SPD ${Number(data.speed).toFixed(2)}×`,
      `JMP ${Number(data.jump).toFixed(2)}×`,
      `BEAM ${Number(data.beamDmg).toFixed(2)}×`,
      `SPHERE ${Number(data.sphereDmg).toFixed(2)}×`,
      `PUSH ${Number(data.beamPush).toFixed(2)}×`,
      `ULT +${Math.round((Number(data.ultimateMult) - 1) * 100)}%`
    ];
    for (const label of chips) {
      const c = document.createElement('span');
      c.className = 'ms-chip';
      c.textContent = label;
      stats.appendChild(c);
    }
    movesetCard.appendChild(stats);

    if (Array.isArray(data.signatures) && data.signatures.length) {
      const list = document.createElement('div');
      list.className = 'ms-list';
      for (const sig of data.signatures) {
        const row = document.createElement('div');
        row.className = 'ms-row';
        if (sig.key === 'E' || sig.key === 'R' || sig.key === 'T') row.dataset.slot = sig.key;
        const key = document.createElement('kbd');
        key.textContent = sig.key;
        const name = document.createElement('span');
        name.textContent = sig.label;
        const bonus = document.createElement('span');
        bonus.className = 'ms-bonus';
        const baseBonus = `+${Math.round((sig.dmg - 1) * 100)}% DMG`;
        bonus.dataset.baseBonus = baseBonus;
        bonus.textContent = baseBonus;
        row.appendChild(key);
        row.appendChild(name);
        row.appendChild(bonus);
        list.appendChild(row);
      }
      movesetCard.appendChild(list);
    }
    movesetCard.hidden = false;
  }

  function rgbToCss(rgb, fallback) {
    return (Array.isArray(rgb) && rgb.length >= 3) ? `rgb(${rgb[0]},${rgb[1]},${rgb[2]})` : fallback;
  }

  function syncThemeAndQuickPicks(id, preset, customProfile) {
    const rootStyle = document.documentElement?.style;
    const c1 = preset?.accent || rgbToCss(preset?.aura1, '#6ef2ff');
    const c2 = rgbToCss(preset?.aura2, preset?.badge || '#ffd84c');
    if (rootStyle && rootStyle.setProperty) {
      rootStyle.setProperty('--mod-accent', c1);
      rootStyle.setProperty('--mod-accent2', c2);
      rootStyle.setProperty('--mod-aura-grad', `linear-gradient(90deg, ${c1}, ${c2})`);
    }
    const preview = document.getElementById('mod-preview');
    const mpName = document.getElementById('mp-name');
    const mpBase = document.getElementById('mp-base');
    const mpUlt = document.getElementById('mp-ult');
    if (preview) {
      if (!preset || id === 'original') {
        preview.hidden = true;
      } else {
        preview.hidden = false;
        if (mpName) mpName.textContent = preset.name || id;
        if (mpBase) mpBase.textContent = preset.baseLabel || preset.archetype || '';
        if (mpUlt) {
          const bits = [];
          if (preset.ultName) bits.push(`ULT: ${preset.ultName}`);
          if (preset.id === 'f2-m1' || preset.id === 'f3-m2') bits.push('Native Gogeta + Vegito Intro');
          else if (preset.id === 'f2-m4' || preset.id === 'f4-m4') bits.push('Custom SSJ5 GOGITO Cutscene');
          else if (preset.id === 'f45-m1' || preset.id === 'f45-m4') bits.push('Original SSJ5 Goku GT Anime Cutscene');
          else if (preset.id === 'f4-m2' || preset.id === 'f1-m4' || preset.id === 'f3-m4') bits.push('Custom SSJ5 Cutscene');
          else if (['f1-m1', 'f3-m1', 'f11-m1', 'f15-m1', 'f17-m1', 'f18-m1', 'f19-m1', 'f26-m1', 'f34-m1', 'f35-m1', 'f36-m1', 'f40-m1'].includes(preset.id)) bits.push('Custom Anime Cutscenes');
          else if (preset.id === 'f2-m2' || preset.id === 'f3-m3') bits.push('Custom Split-Hair Cutscenes');
          else if (customProfile) bits.push('Custom Filter Profile');
          else bits.push('Custom Cut-In · Ki Matched');
          mpUlt.textContent = bits.join(' · ');
        }
      }
    }
    for (const qbtn of document.querySelectorAll('[data-quick]')) {
      qbtn.classList?.toggle('is-active', qbtn.getAttribute('data-quick') === (id || 'original'));
    }
  }

  function updateModHelp(id, customProfile) {
    if (deleteCustomBtn) deleteCustomBtn.hidden = !customProfile;
    renderMovesetCard(id, customProfile);
    const preset = customProfile || skinApi()?.PRESETS?.[id];
    syncThemeAndQuickPicks(id, preset, customProfile);
    if (!modHelp) return;
    if (!preset) {
      modHelp.textContent = fullModEnabled
        ? 'Full Mod is ON — all 45 fighters & enemies transform automatically. Click any portrait in the in-game Custom Characters bar (or pick a form above)!'
        : 'All 45 fighters are original vanilla. Click Full Mod: ON or pick any custom fighter above — or press F / Tab / 1–7 in Character Select!';
      return;
    }
    const parts = [];
    if (preset.speed && preset.speed !== 1) parts.push(`${Number(preset.speed).toFixed(2)}× speed`);
    if (preset.jump && preset.jump !== 1) parts.push(`${Number(preset.jump).toFixed(2)}× jump`);
    const statsText = parts.length ? ` (${parts.join(', ')})` : '';
    const kind = customProfile ? 'Custom filter profile built from' : 'Real Z Legends 3 pixel-art form of';
    const ultTxt = preset.ultName ? ` · ULT: ${preset.ultName}` : '';
    const introTxt = (preset.id === 'f2-m1' || preset.id === 'f3-m2')
      ? ' · Source-baked Gogeta + Vegito intro & GOGITO cutscenes!'
      : (preset.id === 'f45-m1' ? ' · Source-baked SSJ5 Goku GT transform intro cutscene!' : '');
    modHelp.textContent = `${kind} ${preset.baseLabel || 'the base fighter'} — click ${preset.baseLabel || 'that fighter'} in Character Select to equip ${preset.name}${ultTxt}${introTxt}${statsText}.`;
  }

  function populateAllModsDropdown(restoreSaved = false) {
    const prev = fanSkin.value;
    const group = document.getElementById('all-mods-group');
    const roster = skinApi()?.getRoster?.();
    if (!group || !roster || !Array.isArray(roster.fighters)) return;
    while (group.firstChild) group.removeChild(group.firstChild);
    for (const f of roster.fighters) {
      for (const fm of (f.forms || [])) {
        const opt = document.createElement('option');
        opt.value = fm.id;
        opt.textContent = `${f.label} — ${fm.name}`;
        group.appendChild(opt);
      }
    }
    let saved = prev;
    if (restoreSaved && (!saved || saved === 'original')) {
      try {
        saved = localStorage.getItem('ZLegendsFanSkinV3') || (fullModEnabled ? 'f2-m4' : 'original');
      } catch (_) {}
    }
    if (saved && [...fanSkin.options].some(o => o.value === saved)) fanSkin.value = saved;
  }

  const stageModeSel = document.getElementById('stage-mode');
  const cpuDiffSel = document.getElementById('cpu-diff');
  const gameSpeedSel = document.getElementById('game-speed');
  const infKiBox = document.getElementById('infinite-ki');
  const cpuGuardBox = document.getElementById('cpu-guard');
  function modApi() { try { return frame.contentWindow?.ZLGameMod; } catch (_) { return null; } }

  const fullModBtn = document.getElementById('full-mod-toggle');
  let fullModEnabled = true;
  try {
    const savedFm = localStorage.getItem('ZLegendsFullMod');
    fullModEnabled = savedFm !== '0';
  } catch (_) {}

  function syncFullModUI(on) {
    fullModEnabled = !!on;
    if (fullModBtn) {
      fullModBtn.textContent = fullModEnabled
        ? '🔥 Full Mod: ON (All Fighters + Enemies)'
        : 'Full Mod: OFF (Single Fighter / Vanilla)';
      fullModBtn.classList?.toggle('is-active', fullModEnabled);
      fullModBtn.style.filter = fullModEnabled ? '' : 'grayscale(0.65) brightness(0.88)';
    }
  }
  window.ZLSyncFullModUI = syncFullModUI;
  syncFullModUI(fullModEnabled);
  if (fullModBtn) {
    fullModBtn.addEventListener('click', () => {
      const next = !fullModEnabled;
      syncFullModUI(next);
      try { localStorage.setItem('ZLegendsFullMod', next ? '1' : '0'); } catch (_) {}
      skinApi()?.setFullMod?.(next);
      if (stageModeSel && !next && stageModeSel.value === 'hyper') {
        stageModeSel.value = 'normal';
        applyStageMode();
      } else if (stageModeSel && next && stageModeSel.value === 'normal') {
        stageModeSel.value = 'hyper';
        applyStageMode();
      }
      frame.contentWindow?.ZLCustomSelect?.refresh?.();
      frame.contentWindow?.focus?.();
    });
  }

  function applyStageMode() {
    const mode = stageModeSel?.value || 'hyper';
    modApi()?.setStageMode?.(mode);
    try { localStorage.setItem('ZLegendsStageMode', mode); } catch (_) {}
  }
  function applyModeSettings() {
    const api = modApi();
    if (cpuDiffSel) api?.setDifficulty?.(Number(cpuDiffSel.value || 2));
    if (gameSpeedSel) api?.setGameSpeed?.(Number(gameSpeedSel.value || 1));
    if (infKiBox) api?.setInfiniteKi?.(infKiBox.checked);
    if (cpuGuardBox) api?.setCpuGuard?.(cpuGuardBox.checked);
    try {
      const team = localStorage.getItem('ZLegendsTeam');
      if (team) {
        const [p, e] = team.split('v').map(Number);
        if (p >= 1 && e >= 1) api?.setTeamSize?.(p, e);
      }
    } catch (_) {}
  }
  if (stageModeSel) {
    try { stageModeSel.value = localStorage.getItem('ZLegendsStageMode') || (fullModEnabled ? 'hyper' : 'normal'); } catch (_) {}
    stageModeSel.addEventListener('change', applyStageMode);
  }
  if (cpuDiffSel) {
    try { cpuDiffSel.value = localStorage.getItem('ZLegendsDiff') || '2'; } catch (_) {}
    cpuDiffSel.addEventListener('change', applyModeSettings);
  }
  if (gameSpeedSel) {
    try { gameSpeedSel.value = localStorage.getItem('ZLegendsSpeed') || '1'; } catch (_) {}
    gameSpeedSel.addEventListener('change', applyModeSettings);
  }
  if (infKiBox) {
    try { infKiBox.checked = localStorage.getItem('ZLegendsInfKi') === '1'; } catch (_) {}
    infKiBox.addEventListener('change', applyModeSettings);
  }
  if (cpuGuardBox) {
    try { cpuGuardBox.checked = localStorage.getItem('ZLegendsCpuGuard') === '1'; } catch (_) {}
    cpuGuardBox.addEventListener('change', applyModeSettings);
  }
  for (const btn of document.querySelectorAll('[data-layout]')) {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-layout');
      if (target) modApi()?.goToLayout?.(target);
      for (const b of document.querySelectorAll('[data-layout]')) b.classList?.toggle('is-active', b === btn);
      frame.contentWindow?.focus?.();
    });
  }
  function highlightTeamButton(teamStr) {
    for (const b of document.querySelectorAll('[data-team]')) {
      const raw = b.getAttribute('data-team') || '';
      b.classList?.toggle('is-active', raw.replace(',', 'v') === teamStr);
    }
  }
  try { highlightTeamButton(localStorage.getItem('ZLegendsTeam') || '1v1'); } catch (_) {}
  for (const btn of document.querySelectorAll('[data-team]')) {
    btn.addEventListener('click', () => {
      const raw = btn.getAttribute('data-team') || '1,1';
      const [p, e] = raw.split(',').map(Number);
      modApi()?.setTeamSize?.(p, e);
      modApi()?.goToLayout?.('Nova Selecao De Personagens');
      highlightTeamButton(`${p}v${e}`);
      frame.contentWindow?.focus?.();
    });
  }
  for (const qbtn of document.querySelectorAll('[data-quick]')) {
    qbtn.addEventListener('click', () => {
      const target = qbtn.getAttribute('data-quick') || 'original';
      if (target === 'original') {
        syncFullModUI(false);
        try { localStorage.setItem('ZLegendsFullMod', '0'); } catch (_) {}
        skinApi()?.setFullMod?.(false);
        if (stageModeSel) { stageModeSel.value = 'normal'; applyStageMode(); }
      }
      populateAllModsDropdown();
      if ([...fanSkin.options].some(o => o.value === target)) {
        fanSkin.value = target;
      } else {
        fanSkin.value = 'original';
        skinApi()?.set?.(target);
      }
      applyFanSkin();
      frame.contentWindow?.ZLCustomSelect?.refresh?.();
      frame.contentWindow?.focus?.();
    });
  }

  function applyFanSkin(restoreSaved = false) {
    populateBaseFighters();
    populateAllModsDropdown(restoreSaved);
    skinApi()?.setFullMod?.(fullModEnabled);
    applyStageMode();
    applyModeSettings();
    const val = fanSkin.value || (fullModEnabled ? 'f2-m4' : 'original');
    const custom = customFighters.find(f => f.id === val) || null;
    if (custom) skinApi()?.setProfile(custom);
    else skinApi()?.set(val);
    try { localStorage.setItem('ZLegendsFanSkinV3', val); } catch (_) {}
    const activePreset = custom || skinApi()?.PRESETS?.[val];
    if (!restoreSaved && activePreset?.fighterId) {
      try { frame.contentWindow?.ZLInGameSelect?.syncPreview?.(activePreset.fighterId); } catch (_) {}
    }
    updateModHelp(val, custom);
    frame.contentWindow?.ZLCustomSelect?.refresh?.();
  }
  const randomModBtn = document.getElementById('random-mod');
  if (randomModBtn) {
    randomModBtn.addEventListener('click', () => {
      populateAllModsDropdown(false);
      const opts = [...fanSkin.querySelectorAll('#all-mods-group option')];
      if (!opts.length) return;
      const pickPool = opts.filter(o => o.value !== fanSkin.value);
      const chosen = (pickPool.length ? pickPool : opts)[Math.floor(Math.random() * (pickPool.length || opts.length))];
      fanSkin.value = chosen.value;
      applyFanSkin(false);
      frame.contentWindow?.focus?.();
    });
  }
  window.ZLUpdateModHelp = (val) => {
    populateAllModsDropdown(false);
    if (val && fanSkin.value !== val && [...fanSkin.options].some(o => o.value === val)) {
      fanSkin.value = val;
    }
    const custom = customFighters.find(f => f.id === val) || null;
    updateModHelp(val, custom);
  };

  renderCustomOptions();
  try {
    const savedSkin = localStorage.getItem('ZLegendsFanSkinV3');
    fanSkin.value = savedSkin || (fullModEnabled ? 'f2-m4' : 'original');
  } catch (_) {}
  if (!fanSkin.value) fanSkin.value = fullModEnabled ? 'f2-m4' : 'original';
  fanSkin.addEventListener('change', () => applyFanSkin(false));
  frame.addEventListener('load', () => {
    applyFanSkin(true);
    try {
      frame.contentWindow?.addEventListener?.('zl-roster-ready', () => {
        populateAllModsDropdown(true);
        applyFanSkin(false);
      });
      frame.contentWindow?.addEventListener?.('zl-moves-ready', () => {
        const val = fanSkin.value || 'original';
        const custom = customFighters.find(f => f.id === val) || null;
        renderMovesetCard(val, custom);
      });
    } catch (_) {}
  });
  setInterval(() => {
    if (!movesetCard || movesetCard.hidden) return;
    const cds = movesetApi()?.getCooldowns?.();
    if (!cds) return;
    for (const row of movesetCard.querySelectorAll('[data-slot]')) {
      const slot = row.getAttribute('data-slot');
      const rem = Number(cds[slot] || 0);
      const bonus = row.querySelector('.ms-bonus');
      if (rem > 50) {
        row.classList?.add('is-cd');
        if (bonus) bonus.textContent = `${(rem / 1000).toFixed(1)}s`;
      } else {
        row.classList?.remove('is-cd');
        if (bonus && bonus.dataset.baseBonus) bonus.textContent = bonus.dataset.baseBonus;
      }
    }
  }, 200);

  for (const input of [cfHue, cfSat, cfBright, cfSpeed, cfJump]) {
    if (input) input.addEventListener('input', updateCreatorPreview);
  }
  updateCreatorPreview();

  function hslToRgbArr(hDeg, sPct, lPct) {
    const h = (((hDeg % 360) + 360) % 360) / 360;
    const s = Math.max(0, Math.min(1, sPct / 100));
    const l = Math.max(0, Math.min(1, lPct / 100));
    const f = n => {
      const k = (n + h * 12) % 12;
      const a = s * Math.min(l, 1 - l);
      return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
    };
    return [f(0), f(8), f(4)];
  }

  if (cfSave) {
    cfSave.addEventListener('click', () => {
      const name = String(cfName?.value || '').trim().slice(0, 40);
      if (!name) { cfName?.focus?.(); return; }
      const bases = skinApi()?.BASE_FIGHTERS || [];
      const type = cfBase?.value || 't57';
      const base = bases.find(b => b.type === type);
      const id = 'custom-' + Date.now().toString(36);
      const hue = Number(cfHue?.value || 0);
      const profile = {
        id,
        name,
        baseLabel: base?.label || type,
        type,
        prefix: base?.prefix || '',
        fighterId: base?.fighterId || 0,
        source: 'filter',
        hue,
        sat: Number(cfSat?.value || 100),
        bright: Number(cfBright?.value || 100),
        contrast: 112,
        speed: Number(cfSpeed?.value || 100) / 100,
        jump: Number(cfJump?.value || 100) / 100,
        aura1: hslToRgbArr(hue + 205, 92, 68),
        aura2: hslToRgbArr(hue + 265, 88, 56),
        fx: 'sparks',
        badge: `hsl(${(hue + 210) % 360} 85% 68%)`
      };
      customFighters.push(profile);
      saveCustomFighters(customFighters);
      renderCustomOptions();
      fanSkin.value = id;
      applyFanSkin();
      frame.contentWindow?.ZLCustomSelect?.refresh?.();
      if (cfName) cfName.value = '';
      if (creatorDrawer) creatorDrawer.open = false;
    });
  }

  if (deleteCustomBtn) {
    deleteCustomBtn.addEventListener('click', () => {
      const id = fanSkin.value;
      customFighters = customFighters.filter(f => f.id !== id);
      saveCustomFighters(customFighters);
      renderCustomOptions();
      fanSkin.value = 'original';
      applyFanSkin();
      frame.contentWindow?.ZLCustomSelect?.refresh?.();
    });
  }

  function setPanelCollapsed(collapsed) {
    if (!layout || !panelToggle) return;
    layout.classList.toggle('panel-collapsed', collapsed);
    panelToggle.setAttribute('aria-expanded', String(!collapsed));
    panelToggle.textContent = collapsed ? 'Show panel' : 'Hide panel';
    try { localStorage.setItem('ZLegendsPanelCollapsed', collapsed ? '1' : '0'); } catch (_) {}
    try { frame.contentWindow?.dispatchEvent(new Event('resize')); } catch (_) {}
  }
  if (panelToggle) {
    let startCollapsed = false;
    try { startCollapsed = localStorage.getItem('ZLegendsPanelCollapsed') === '1'; } catch (_) {}
    if (startCollapsed) setPanelCollapsed(true);
    panelToggle.addEventListener('click', () => {
      setPanelCollapsed(!layout.classList.contains('panel-collapsed'));
      frame.contentWindow?.focus?.();
    });
  }

  window.addEventListener('keydown', e => {
    if (e.ctrlKey || e.altKey || e.metaKey || interactive(e.target)) return;
    try {
      const cw = frame.contentWindow;
      if (['Tab', 'KeyF', 'Escape', 'Digit0', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD', 'Enter', 'Space', 'KeyZ', 'KeyJ'].includes(e.code) &&
          cw?.ZLInGameSelect?.handleKey?.(e.code)) { e.preventDefault(); return; }
      if (['KeyE', 'KeyR', 'KeyT'].includes(e.code) &&
          cw?.ZLModMovesets?.handleKey?.(e.code)) { e.preventDefault(); return; }
    } catch (_) {}
    if (controller()?.keyDown(e.code)) e.preventDefault();
  });
  window.addEventListener('keyup', e => {
    if (controller()?.keyUp(e.code)) e.preventDefault();
  });
  window.addEventListener('blur', () => controller()?.releaseAll());
  document.addEventListener('visibilitychange', () => { if (document.hidden) controller()?.releaseAll(); });
  document.getElementById('fullscreen').addEventListener('click', () => {
    if (document.fullscreenElement) document.exitFullscreen?.().catch(console.error);
    else document.documentElement.requestFullscreen?.().catch(console.error);
  });
})();

/* In-game Custom Character Select Roster & Overdrive Title Banner for Z Legends 3: Overdrive.
   - On Menu Inicial: sleek non-blocking top emblem with instant "PLAY CUSTOM ROSTER" button.
   - On Nova Selecao De Personagens: interactive portrait bar of featured custom DBZ characters
     plus user-created fighters from localStorage['ZLegendsCustomFighters'], AND an expandable
     "ALL 153" searchable grid covering every modded character/form in mod-roster.json.
   - On Cena De Luta & other layouts: auto-hides completely so combat stays 100% full-screen. */
(() => {
  'use strict';

  const MENU_LAYOUT = 'Menu Inicial';
  const SELECT_LAYOUT = 'Nova Selecao De Personagens';
  const STORAGE_CUSTOM = 'ZLegendsCustomFighters';

  const FEATURED_CUSTOM = [
    { fid: 2, formIdx: 4, tag: 'SSJ5' },
    { fid: 45, formIdx: 1, tag: 'SSJ5' },
    { fid: 2, formIdx: 1, tag: 'FUSE' },
    { fid: 3, formIdx: 2, tag: 'FUSE' },
    { fid: 2, formIdx: 2, tag: 'EGO' },
    { fid: 3, formIdx: 3, tag: 'EGO' },
    { fid: 3, formIdx: 1, tag: 'UE' },
    { fid: 1, formIdx: 1, tag: 'MUI' },
    { fid: 1, formIdx: 4, tag: 'OMNI' },
    { fid: 15, formIdx: 1, tag: 'BEAST' },
    { fid: 35, formIdx: 1, tag: 'BLK' },
    { fid: 28, formIdx: 1, tag: 'ORNG' },
    { fid: 19, formIdx: 1, tag: 'SSR3' },
    { fid: 32, formIdx: 1, tag: 'MAX' },
  ];

  let rootEl = null;
  let menuBanner = null;
  let selectBar = null;
  let gridOverlay = null;
  let lastLayout = '';
  let lastActiveKey = '';
  let gridOpen = false;
  let activeFilter = 'all';
  let searchQuery = '';
  let previewHoldTimer = null;

  function loadCustomFighters() {
    try {
      const raw = window.localStorage?.getItem(STORAGE_CUSTOM) || window.parent?.localStorage?.getItem(STORAGE_CUSTOM) || '[]';
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter(x => x && x.id && x.type && x.name) : [];
    } catch (_) {
      return [];
    }
  }

  function injectStyles() {
    if (document.getElementById('zl-custom-select-css')) return;
    const style = document.createElement('style');
    style.id = 'zl-custom-select-css';
    style.textContent = `
      #zl-cs-root { position: fixed; inset: 0; pointer-events: none; z-index: 12; font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
      #zl-menu-banner {
        position: fixed; top: 8px; left: 50%; transform: translateX(-50%);
        display: none; align-items: center; gap: 10px;
        padding: 5px 10px 5px 13px; border-radius: 999px;
        border: 1px solid rgba(255, 218, 96, 0.72);
        background: linear-gradient(90deg, rgba(6,14,28,0.88), rgba(14,28,54,0.92), rgba(6,14,28,0.88));
        box-shadow: 0 4px 20px rgba(0,0,0,0.55), 0 0 18px rgba(110,242,255,0.28);
        pointer-events: auto; backdrop-filter: blur(6px); white-space: nowrap;
      }
      #zl-menu-banner .mb-badge {
        font-size: 9px; font-weight: 900; letter-spacing: .12em;
        padding: 2px 7px; border-radius: 999px; color: #06101d;
        background: linear-gradient(90deg, #6ef2ff, #ffd84c);
      }
      #zl-menu-banner .mb-title { font-size: 11px; font-weight: 850; color: #f4f9ff; letter-spacing: .04em; }
      #zl-menu-banner .mb-sub { font-size: 10px; font-weight: 700; color: #9ad8ff; }
      #zl-menu-banner button {
        border: 0; border-radius: 999px; padding: 4px 10px; cursor: pointer;
        font-size: 10px; font-weight: 900; letter-spacing: .05em; color: #05101e;
        background: linear-gradient(135deg, #ffd84c, #ff9a2e);
        box-shadow: 0 0 10px rgba(255,212,72,0.45);
      }
      #zl-menu-banner button:hover { filter: brightness(1.12); transform: translateY(-1px); }

      #zl-cs-bar {
        position: fixed; top: 0; left: 50%; transform: translateX(-50%);
        width: min(82vw, 790px); display: none; flex-direction: column; gap: 2px;
        padding: 2px 6px 4px; border-radius: 0 0 10px 10px;
        border: 1px solid rgba(110,242,255,0.52); border-top: 0;
        background: linear-gradient(180deg, rgba(6,13,26,0.92), rgba(8,18,36,0.86));
        box-shadow: 0 5px 18px rgba(0,0,0,0.62), inset 0 -1px 0 rgba(255,255,255,0.08);
        pointer-events: auto; backdrop-filter: blur(5px);
      }
      .zl-cs-head { display: flex; align-items: center; gap: 8px; }
      .zl-cs-label {
        font-size: 9.5px; font-weight: 900; letter-spacing: .12em; text-transform: uppercase;
        color: #ffd84c; text-shadow: 0 1px 4px rgba(0,0,0,0.8);
      }
      .zl-cs-count {
        font-size: 9px; font-weight: 800; color: #7ef2ff;
        padding: 1px 6px; border-radius: 999px;
        border: 1px solid rgba(110,242,255,0.4); background: rgba(110,242,255,0.1);
      }
      .zl-cs-actions { margin-left: auto; display: flex; gap: 5px; }
      .zl-cs-btn {
        border: 1px solid rgba(142,216,255,0.45); border-radius: 6px;
        background: rgba(18,34,62,0.92); color: #eef6ff;
        font-size: 9.5px; font-weight: 850; padding: 2px 8px; cursor: pointer;
      }
      .zl-cs-btn:hover { border-color: #ffd84c; color: #fff; }
      .zl-cs-btn.is-gold {
        border-color: #ffd84c; color: #05101e;
        background: linear-gradient(135deg, #7ef2ff, #ffd84c);
      }
      .zl-cs-strip {
        display: flex; gap: 5px; overflow-x: auto; padding-bottom: 2px;
        scrollbar-width: thin; scrollbar-color: rgba(110,242,255,0.4) transparent;
      }
      .zl-cs-card {
        position: relative; flex: none; width: 47px; padding: 1px 2px 2px;
        border-radius: 5px; border: 1.5px solid rgba(142,190,238,0.3);
        background: linear-gradient(180deg, rgba(18,30,54,0.92), rgba(8,14,28,0.96));
        cursor: pointer; display: flex; flex-direction: column; align-items: center; gap: 1px;
        transition: transform .12s, border-color .14s, box-shadow .14s;
      }
      .zl-cs-card:hover { transform: translateY(-2px); border-color: var(--c1, #6ef2ff); box-shadow: 0 0 10px var(--c1, #6ef2ff); }
      .zl-cs-card.is-active {
        border-color: var(--c1, #ffd84c);
        background: linear-gradient(180deg, rgba(32,56,92,0.96), rgba(14,26,48,0.98));
        box-shadow: 0 0 0 1px rgba(255,255,255,0.35), 0 0 14px var(--c1, #6ef2ff);
      }
      .zl-cs-card img {
        width: 31px; height: 34px; object-fit: cover; border-radius: 3px;
        image-rendering: pixelated; background: #09101f; display: block;
      }
      .zl-cs-tag {
        position: absolute; top: 2px; right: 2px; font-size: 6.8px; font-weight: 900;
        padding: 0 3px; border-radius: 3px; color: #050c18;
        background: var(--c1, #ffd84c); line-height: 1.15;
      }
      .zl-cs-name {
        width: 100%; font-size: 7px; font-weight: 850; color: #f0f6ff;
        text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
        line-height: 1.08;
      }

      #zl-cs-grid-wrap {
        position: fixed; inset: 14px 18px 18px; z-index: 15; display: none; flex-direction: column; gap: 8px;
        padding: 12px 14px; border-radius: 12px;
        border: 1.5px solid rgba(110,242,255,0.55);
        background: rgba(6,12,24,0.96); box-shadow: 0 16px 48px rgba(0,0,0,0.85);
        pointer-events: auto; backdrop-filter: blur(8px);
      }
      .zl-cg-top { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
      .zl-cg-search {
        flex: 1; min-width: 160px; padding: 5px 10px; border-radius: 7px;
        border: 1px solid rgba(142,216,255,0.38); background: #0f1d34; color: #fff;
        font-size: 12px; outline: none;
      }
      .zl-cg-search:focus { border-color: #6ef2ff; }
      .zl-cg-chips { display: flex; gap: 4px; flex-wrap: wrap; }
      .zl-cg-chip {
        border: 1px solid rgba(142,190,238,0.28); background: rgba(18,34,60,0.85);
        color: #cfe4ff; border-radius: 999px; padding: 3px 9px; font-size: 10px; font-weight: 800; cursor: pointer;
      }
      .zl-cg-chip.is-active { background: linear-gradient(90deg, #6ef2ff, #ffd84c); color: #05101e; border-color: transparent; }
      .zl-cg-body {
        flex: 1; overflow-y: auto; display: grid;
        grid-template-columns: repeat(auto-fill, minmax(76px, 1fr)); gap: 7px; padding: 2px;
      }
      .zl-cg-body .zl-cs-card { width: auto; padding: 4px 4px 5px; }
      .zl-cg-body .zl-cs-card img { width: 48px; height: 60px; }
      .zl-cg-body .zl-cs-name { font-size: 8.6px; }
      .zl-cg-sub { font-size: 7.4px; color: #9ad8ff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; width: 100%; text-align: center; }
    `;
    document.head.appendChild(style);
  }

  function rgbCss(arr, fallback) {
    return Array.isArray(arr) && arr.length >= 3
      ? `rgb(${arr[0]},${arr[1]},${arr[2]})`
      : fallback;
  }

  function buildCardData() {
    const skins = window.ZLFanSkins;
    const presets = skins?.PRESETS || {};
    const customList = loadCustomFighters();
    const featured = [];
    const seen = new Set();
    for (const fc of FEATURED_CUSTOM) {
      const id = `f${fc.fid}-m${fc.formIdx}`;
      const p = presets[id];
      if (!p) continue;
      seen.add(id);
      featured.push({
        kind: 'preset',
        id,
        fid: p.fighterId,
        formIdx: p.formIdx,
        name: p.name,
        baseLabel: p.baseLabel,
        tag: fc.tag,
        img: `mod-portraits/${p.fighterId}-${p.formIdx}.png`,
        c1: rgbCss(p.aura1, p.badge || '#6ef2ff'),
        archetype: p.archetype || '',
      });
    }
    const customs = customList.map(cf => ({
      kind: 'custom',
      id: cf.id,
      fid: Number(cf.fighterId || 0) || (skins?.BASE_FIGHTERS?.find(b => b.type === cf.type)?.fighterId || 1),
      formIdx: 0,
      name: cf.name,
      baseLabel: cf.baseLabel || cf.type,
      tag: 'OC',
      img: `mod-portraits/${(Number(cf.fighterId || 0) || (skins?.BASE_FIGHTERS?.find(b => b.type === cf.type)?.fighterId || 1))}-0.png`,
      c1: `hsl(${Number(cf.hue || 0)}, 90%, 62%)`,
      raw: cf,
      hue: Number(cf.hue || 0),
    }));
    const all = [...customs];
    const roster = skins?.getRoster?.();
    if (roster && Array.isArray(roster.fighters)) {
      for (const f of roster.fighters) {
        for (const fm of (f.forms || [])) {
          const id = fm.id;
          const p = presets[id];
          if (!p) continue;
          all.push({
            kind: 'preset',
            id,
            fid: f.fighterId,
            formIdx: fm.formIdx,
            name: fm.name,
            baseLabel: f.label,
            tag: fm.formIdx >= 4 ? `M${fm.formIdx}` : (seen.has(id) ? 'TOP' : `F${fm.formIdx}`),
            img: `mod-portraits/${f.fighterId}-${fm.formIdx}.png`,
            c1: rgbCss(fm.aura1, fm.accent || '#6ef2ff'),
            archetype: f.archetype || '',
          });
        }
      }
    }
    return { featured: [...customs, ...featured], all };
  }

  function holdPreview(fid) {
    if (previewHoldTimer) clearInterval(previewHoldTimer);
    let tries = 0;
    const apply = () => {
      const rt = window.cr_getC2Runtime?.();
      if (!rt || rt.running_layout?.name !== SELECT_LAYOUT) {
        if (previewHoldTimer) { clearInterval(previewHoldTimer); previewHoldTimer = null; }
        return;
      }
      window.ZLInGameSelect?.syncPreview?.(fid);
    };
    apply();
    previewHoldTimer = setInterval(() => {
      tries++;
      apply();
      if (tries >= 5) {
        clearInterval(previewHoldTimer);
        previewHoldTimer = null;
      }
    }, 120);
  }

  function pickEntry(entry) {
    const skins = window.ZLFanSkins;
    if (!skins) return;
    if (entry.kind === 'custom' && entry.raw) {
      skins.setProfile(entry.raw);
      try {
        window.localStorage?.setItem('ZLegendsFanSkinV3', entry.raw.id);
        window.parent?.localStorage?.setItem('ZLegendsFanSkinV3', entry.raw.id);
      } catch (_) {}
      try {
        const pdoc = window.parent?.document;
        const fSel = pdoc?.getElementById('fan-skin');
        if (fSel) fSel.value = entry.raw.id;
        window.parent?.ZLUpdateModHelp?.(entry.raw.id);
      } catch (_) {}
    } else if (window.ZLInGameSelect?.selectForm) {
      window.ZLInGameSelect.selectForm(entry.fid, entry.formIdx);
    } else {
      skins.setForm(entry.fid, entry.formIdx);
    }
    if (entry.fid >= 1 && entry.fid <= 45) holdPreview(entry.fid);
    gridOpen = false;
    renderAll();
  }

  function matchesFilter(entry) {
    const q = searchQuery.trim().toLowerCase();
    if (q && !(entry.name.toLowerCase().includes(q) || entry.baseLabel.toLowerCase().includes(q))) return false;
    if (activeFilter === 'all') return true;
    const nm = `${entry.name} ${entry.baseLabel} ${entry.archetype}`.toLowerCase();
    if (activeFilter === 'custom') return entry.kind === 'custom';
    if (activeFilter === 'fusion') return /gogito|gogeta|vegito|kefla|zamasu|fusion|potara/.test(nm);
    if (activeFilter === 'ui') return /ui|mui|ego|omni|angel|hakai|beerus|god/.test(nm);
    if (activeFilter === 'ssj5') return /ssj5|ssj4|ssj3|ssr3|beast|primal|limit/.test(nm);
    if (activeFilter === 'villain') return /frieza|cell|buu|cooler|jiren|black|rose|moro|janemba|broly|baby|hit|zamasu/.test(nm);
    return true;
  }

  function makeCard(entry, showSub) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'zl-cs-card';
    btn.setAttribute('data-mod-id', entry.id);
    btn.style.setProperty('--c1', entry.c1 || '#6ef2ff');
    const active = window.ZLFanSkins?.status?.()?.selected || '';
    if (active === entry.id) btn.classList.add('is-active');
    btn.title = `${entry.name} (${entry.baseLabel})`;
    const img = document.createElement('img');
    img.src = entry.img;
    img.alt = entry.name;
    img.loading = 'lazy';
    if (entry.kind === 'custom' && entry.hue) {
      img.style.filter = `hue-rotate(${entry.hue}deg) saturate(135%)`;
    }
    const tag = document.createElement('span');
    tag.className = 'zl-cs-tag';
    tag.textContent = entry.tag;
    const name = document.createElement('span');
    name.className = 'zl-cs-name';
    name.textContent = entry.name;
    btn.append(img, tag, name);
    if (showSub) {
      const sub = document.createElement('span');
      sub.className = 'zl-cg-sub';
      sub.textContent = entry.baseLabel;
      btn.appendChild(sub);
    }
    btn.addEventListener('click', ev => {
      ev.stopPropagation();
      pickEntry(entry);
    });
    return btn;
  }

  function ensureDom() {
    if (rootEl) return;
    injectStyles();
    rootEl = document.createElement('div');
    rootEl.id = 'zl-cs-root';

    menuBanner = document.createElement('div');
    menuBanner.id = 'zl-menu-banner';
    const bBadge = document.createElement('span');
    bBadge.className = 'mb-badge';
    bBadge.textContent = 'OVERDRIVE MOD';
    const bTitle = document.createElement('span');
    bTitle.className = 'mb-title';
    bTitle.textContent = 'Z Legends 3';
    const bSub = document.createElement('span');
    bSub.className = 'mb-sub';
    bSub.textContent = '45 Fighters · 153+ Custom Forms';
    const bBtn = document.createElement('button');
    bBtn.type = 'button';
    bBtn.textContent = 'CUSTOM ROSTER →';
    bBtn.addEventListener('click', ev => {
      ev.stopPropagation();
      window.ZLGameMod?.goToLayout?.(SELECT_LAYOUT);
    });
    menuBanner.append(bBadge, bTitle, bSub, bBtn);

    selectBar = document.createElement('div');
    selectBar.id = 'zl-cs-bar';
    const head = document.createElement('div');
    head.className = 'zl-cs-head';
    const lbl = document.createElement('span');
    lbl.className = 'zl-cs-label';
    lbl.textContent = 'Custom Characters';
    const cnt = document.createElement('span');
    cnt.className = 'zl-cs-count';
    cnt.id = 'zl-cs-count';
    cnt.textContent = '153+';
    const acts = document.createElement('div');
    acts.className = 'zl-cs-actions';
    const fullBtn = document.createElement('button');
    fullBtn.type = 'button';
    fullBtn.className = 'zl-cs-btn is-gold';
    fullBtn.id = 'zl-cs-fullbtn';
    fullBtn.addEventListener('click', ev => {
      ev.stopPropagation();
      const next = !window.ZLFanSkins?.isFullMod?.();
      window.ZLFanSkins?.setFullMod?.(next);
      try {
        window.localStorage?.setItem('ZLegendsFullMod', next ? '1' : '0');
        window.parent?.localStorage?.setItem('ZLegendsFullMod', next ? '1' : '0');
        window.parent?.ZLSyncFullModUI?.(next);
      } catch (_) {}
      renderAll();
    });
    const allBtn = document.createElement('button');
    allBtn.type = 'button';
    allBtn.className = 'zl-cs-btn';
    allBtn.textContent = 'ALL 153 ▾';
    allBtn.addEventListener('click', ev => {
      ev.stopPropagation();
      gridOpen = !gridOpen;
      renderAll();
    });
    acts.append(fullBtn, allBtn);
    head.append(lbl, cnt, acts);
    const strip = document.createElement('div');
    strip.className = 'zl-cs-strip';
    strip.id = 'zl-cs-strip';
    selectBar.append(head, strip);

    gridOverlay = document.createElement('div');
    gridOverlay.id = 'zl-cs-grid-wrap';
    const gTop = document.createElement('div');
    gTop.className = 'zl-cg-top';
    const gSearch = document.createElement('input');
    gSearch.type = 'search';
    gSearch.className = 'zl-cg-search';
    gSearch.placeholder = 'Search 153+ custom fighters (SSJ5, GOGITO, Black Frieza, Orange Piccolo...)';
    gSearch.addEventListener('input', () => { searchQuery = gSearch.value; renderGridBody(); });
    const gClose = document.createElement('button');
    gClose.type = 'button';
    gClose.className = 'zl-cs-btn';
    gClose.textContent = '✕ Close';
    gClose.addEventListener('click', () => { gridOpen = false; renderAll(); });
    const chips = document.createElement('div');
    chips.className = 'zl-cg-chips';
    for (const [key, label] of [['all', 'All'], ['custom', 'My Custom'], ['fusion', 'Fusions'], ['ui', 'UI / Ego'], ['ssj5', 'SSJ5 / SSJ3 / Beast'], ['villain', 'Villains']]) {
      const ch = document.createElement('button');
      ch.type = 'button';
      ch.className = 'zl-cg-chip' + (key === activeFilter ? ' is-active' : '');
      ch.setAttribute('data-filter', key);
      ch.textContent = label;
      ch.addEventListener('click', () => {
        activeFilter = key;
        for (const n of chips.querySelectorAll('.zl-cg-chip')) n.classList.toggle('is-active', n === ch);
        renderGridBody();
      });
      chips.appendChild(ch);
    }
    gTop.append(gSearch, gClose);
    const gBody = document.createElement('div');
    gBody.className = 'zl-cg-body';
    gBody.id = 'zl-cg-body';
    gridOverlay.append(gTop, chips, gBody);

    rootEl.append(menuBanner, selectBar, gridOverlay);
    document.body.appendChild(rootEl);
  }

  function renderGridBody() {
    const body = document.getElementById('zl-cg-body');
    if (!body) return;
    const { all } = buildCardData();
    const filtered = all.filter(matchesFilter);
    while (body.firstChild) body.removeChild(body.firstChild);
    for (const entry of filtered) body.appendChild(makeCard(entry, true));
  }

  function renderAll() {
    ensureDom();
    const rt = window.cr_getC2Runtime?.();
    const layout = rt?.running_layout?.name || '';
    const isMenu = layout === MENU_LAYOUT;
    const isSelect = layout === SELECT_LAYOUT;
    menuBanner.style.display = isMenu ? 'flex' : 'none';
    selectBar.style.display = isSelect ? 'flex' : 'none';
    gridOverlay.style.display = (isSelect && gridOpen) ? 'flex' : 'none';
    if (!isSelect) {
      gridOpen = false;
      return;
    }
    const { featured, all } = buildCardData();
    const cnt = document.getElementById('zl-cs-count');
    if (cnt) cnt.textContent = `${all.length} FORMS`;
    const fullBtn = document.getElementById('zl-cs-fullbtn');
    if (fullBtn) {
      const fm = !!window.ZLFanSkins?.isFullMod?.();
      fullBtn.textContent = fm ? 'FULL MOD: ON' : 'FULL MOD: OFF';
      fullBtn.classList.toggle('is-gold', fm);
    }
    const strip = document.getElementById('zl-cs-strip');
    if (strip) {
      while (strip.firstChild) strip.removeChild(strip.firstChild);
      for (const entry of featured) strip.appendChild(makeCard(entry, false));
    }
    if (gridOpen) renderGridBody();
  }

  function tick() {
    const rt = window.cr_getC2Runtime?.();
    const layout = rt?.running_layout?.name || '';
    const active = window.ZLFanSkins?.status?.()?.selected || '';
    if (layout !== lastLayout || active !== lastActiveKey) {
      lastLayout = layout;
      lastActiveKey = active;
      renderAll();
    } else if (layout === SELECT_LAYOUT && selectBar) {
      const fullBtn = document.getElementById('zl-cs-fullbtn');
      const fm = !!window.ZLFanSkins?.isFullMod?.();
      if (fullBtn && fullBtn.textContent !== (fm ? 'FULL MOD: ON' : 'FULL MOD: OFF')) {
        fullBtn.textContent = fm ? 'FULL MOD: ON' : 'FULL MOD: OFF';
        fullBtn.classList.toggle('is-gold', fm);
      }
    }
  }

  window.ZLCustomSelect = {
    refresh: () => renderAll(),
    openGrid: (open = true) => { gridOpen = !!open; renderAll(); },
    pick: (fid, formIdx) => {
      const { all } = buildCardData();
      const hit = all.find(e => e.fid === Number(fid) && e.formIdx === Number(formIdx));
      if (hit) pickEntry(hit);
    },
    getFeaturedIds: () => FEATURED_CUSTOM.map(c => `f${c.fid}-m${c.formIdx}`),
  };

  window.addEventListener('zl-roster-ready', () => { if (lastLayout === SELECT_LAYOUT) renderAll(); });
  if (typeof setInterval === 'function') setInterval(() => { try { tick(); } catch (_) {} }, 250);
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => { try { ensureDom(); tick(); } catch (_) {} });
  } else {
    try { ensureDom(); tick(); } catch (_) {}
  }
})();

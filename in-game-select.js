/* In-game Character Select bar for Gogito & modded fighters using real game pixel-art portraits (no AI art). */
(() => {
  'use strict';
  const SELECT_LAYOUT = 'Nova Selecao De Personagens';
  const STORAGE_CUSTOM = 'ZLegendsCustomFighters';
  const POLL_MS = 250;

  let bar = null;
  let strip = null;
  let statusEl = null;
  let gogitoBase = 2; // Toggle between Gogeta Blue (2) and Vegito Blue (3)
  let lastKey = '';
  let lastSelected = '';

  function setGlobal(runtime, name, val) {
    const vars = runtime?.all_global_vars;
    if (!Array.isArray(vars)) return false;
    const target = vars.find(v => v && v.name === name);
    if (!target) return false;
    target.data = val;
    return true;
  }

  function loadCustom() {
    try {
      const parsed = JSON.parse(window.localStorage?.getItem(STORAGE_CUSTOM) || '[]');
      return Array.isArray(parsed) ? parsed.filter(x => x && x.id && x.type && x.name) : [];
    } catch (_) {
      return [];
    }
  }

  function selectFighter(entry) {
    const skins = window.ZLFanSkins;
    const runtime = window.cr_getC2Runtime?.();
    if (!skins) return;
    if (entry.id === 'original') {
      skins.set('original');
      highlight('original');
      setStatus('Original roster active — click any fighter below.');
      return;
    }
    let fighterId = entry.fighterId;
    if (entry.id === 'gogito') {
      if (skins.status?.()?.selected === 'gogito') gogitoBase = gogitoBase === 2 ? 3 : 2;
      else gogitoBase = 2;
      fighterId = gogitoBase;
    }
    if (entry.custom) skins.setProfile(entry.custom);
    else skins.set(entry.id);
    if (runtime && typeof fighterId === 'number' && fighterId >= 1 && fighterId <= 45) {
      setGlobal(runtime, 'Jogador', fighterId);
    }
    try { window.localStorage?.setItem('ZLegendsFanSkin', entry.id); } catch (_) {}
    highlight(entry.id);
    const moveHint = entry.id === 'gogito'
      ? ` (${fighterId === 2 ? 'Gogeta' : 'Vegito'} moveset · click again to swap)`
      : '';
    const statParts = [];
    if (entry.speed && entry.speed !== 1) statParts.push(`${entry.speed.toFixed(2)}× SPD`);
    if (entry.jump && entry.jump !== 1) statParts.push(`${entry.jump.toFixed(2)}× JMP`);
    const statHint = statParts.length ? ` · ${statParts.join(' · ')}` : '';
    setStatus(`${entry.name}${statHint}${moveHint} — press Start!`);
  }

  function setStatus(text) {
    if (statusEl) statusEl.textContent = text;
  }

  function highlight(id) {
    lastSelected = id;
    if (!strip?.children) return;
    for (const tile of strip.children) {
      const active = tile.dataset?.modId === id;
      if (tile.style) {
        tile.style.borderColor = active ? '#ffd24d' : 'rgba(130,175,230,0.55)';
        tile.style.boxShadow = active ? '0 0 10px rgba(255,210,77,0.85), inset 0 0 0 1px #fff' : 'none';
        tile.style.background = active ? 'rgba(30,54,96,0.96)' : 'rgba(10,18,34,0.88)';
      }
      tile.setAttribute?.('aria-pressed', String(active));
    }
  }

  function buildTile(entry) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset = btn.dataset || {};
    btn.dataset.modId = entry.id;
    btn.title = entry.name;
    btn.style.cssText = 'position:relative;flex:none;width:44px;height:62px;padding:2px;margin:0;border:2px solid rgba(130,175,230,0.55);border-radius:4px;background:rgba(10,18,34,0.88);cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;color:#eef6ff;overflow:hidden';
    if (entry.portrait) {
      const img = document.createElement('img');
      img.src = entry.portrait;
      img.alt = entry.name;
      img.style.cssText = 'width:36px;height:50px;object-fit:contain;image-rendering:pixelated;image-rendering:crisp-edges;display:block;pointer-events:none';
      btn.appendChild(img);
    } else {
      const box = document.createElement('span');
      box.textContent = entry.badgeText || entry.name.slice(0, 3).toUpperCase();
      box.style.cssText = `width:36px;height:46px;display:flex;align-items:center;justify-content:center;font:800 10px system-ui,sans-serif;border-radius:2px;background:${entry.color || '#223b66'};color:#fff;text-shadow:0 1px 2px #000;pointer-events:none`;
      btn.appendChild(box);
    }
    const label = document.createElement('span');
    label.textContent = entry.shortName || entry.name.slice(0, 7);
    label.style.cssText = 'position:absolute;left:0;right:0;bottom:0;background:rgba(4,9,18,0.88);font:800 7px/1.2 system-ui,sans-serif;letter-spacing:.02em;text-align:center;color:#e6f2ff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:1px 1px;pointer-events:none';
    btn.appendChild(label);
    btn.addEventListener('click', e => {
      e.stopPropagation?.();
      selectFighter(entry);
    });
    return btn;
  }

  function collectEntries() {
    const skins = window.ZLFanSkins;
    const presets = skins?.PRESETS || {};
    const bases = new Map((skins?.BASE_FIGHTERS || []).map(b => [b.type, b]));
    const shortLabels = {
      gogito: 'GOGITO',
      lol: 'LOL',
      ndx: 'NDX',
      'ue-vegito': 'UE VEG',
      'ue-gogeta': 'UE GOG',
      'black-frieza': 'BK FRZ',
      'golden-cooler': 'GD CLR',
      'shadow-ui-goku': 'SH UI',
      'ssj5-goku': 'SSJ5',
      'broly-ssj4-berserk': 'BRZ BR',
      'xeno-goku-black': 'XENOBL',
      'gohan-beast-max': 'BST MX',
      'kaioken-100': 'KK100',
      'void-jiren': 'V JIRN',
      'shadow-trunks': 'SH TRK'
    };
    const entries = [
      { id: 'original', name: 'Original roster', shortName: 'ORIG', badgeText: 'OFF', color: '#2b3d57' }
    ];
    for (const [id, p] of Object.entries(presets)) {
      entries.push({
        id,
        name: p.name,
        shortName: shortLabels[id] || p.name.slice(0, 6).toUpperCase(),
        fighterId: p.fighterId,
        speed: p.speed,
        jump: p.jump,
        portrait: `mod-portraits/${id}.png`
      });
    }
    for (const c of loadCustom()) {
      const base = bases.get(c.type);
      entries.push({
        id: c.id,
        name: c.name,
        shortName: c.name.slice(0, 6).toUpperCase(),
        fighterId: base?.fighterId,
        speed: c.speed,
        jump: c.jump,
        color: c.badge || '#3a6ea5',
        custom: c
      });
    }
    return entries;
  }

  function ensureBar() {
    if (bar || typeof document === 'undefined' || !document.body) return;
    bar = document.createElement('div');
    bar.id = 'zl-ingame-select';
    bar.hidden = true;
    bar.style.cssText = 'position:fixed;top:6px;left:50%;transform:translateX(-50%);z-index:12;max-width:calc(100vw - 24px);background:linear-gradient(180deg,rgba(12,24,48,0.94),rgba(6,13,28,0.94));border:2px solid #4e88cc;border-radius:8px;padding:4px 8px 5px;box-shadow:0 6px 22px rgba(0,0,0,0.65);font-family:system-ui,sans-serif;pointer-events:auto';
    const header = document.createElement('div');
    header.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:3px;font:800 9px/1.2 system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#ffd24d';
    const title = document.createElement('span');
    title.textContent = 'Modded fighters';
    statusEl = document.createElement('span');
    statusEl.style.cssText = 'color:#cde4ff;font-weight:700;letter-spacing:.02em;text-transform:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:340px';
    statusEl.textContent = 'Click a tile to equip';
    header.appendChild(title);
    header.appendChild(statusEl);
    strip = document.createElement('div');
    strip.style.cssText = 'display:flex;gap:4px;overflow-x:auto;padding-bottom:1px;align-items:center';
    bar.appendChild(header);
    bar.appendChild(strip);
    document.body.appendChild(bar);
  }

  function refresh() {
    const runtime = window.cr_getC2Runtime?.();
    const inSelect = runtime?.running_layout?.name === SELECT_LAYOUT;
    if (!inSelect) {
      if (bar) bar.hidden = true;
      return;
    }
    ensureBar();
    if (!bar || !strip) return;
    const entries = collectEntries();
    const key = entries.map(e => e.id).join('|');
    if (key !== lastKey) {
      lastKey = key;
      while (strip.firstChild) strip.removeChild(strip.firstChild);
      for (const entry of entries) strip.appendChild(buildTile(entry));
    }
    const sel = window.ZLFanSkins?.status?.()?.selected || 'original';
    if (sel !== lastSelected || key) highlight(sel);
    bar.hidden = false;
  }

  window.ZLInGameSelect = {
    refresh,
    select: id => {
      const entry = collectEntries().find(e => e.id === id);
      if (entry) selectFighter(entry);
      return !!entry;
    },
    entries: collectEntries
  };

  if (typeof setInterval === 'function') setInterval(refresh, POLL_MS);
})();

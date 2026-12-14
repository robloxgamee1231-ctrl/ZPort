/* Player-only modded & custom fighters: palette recoloring, stat mods, and nameplate. */
(() => {
  'use strict';
  const BASE_FIGHTERS = [
    { type: 't55', prefix: 'gokuui_', label: 'Goku Ultra Instinct' },
    { type: 't56', prefix: 'gogetassjblue_', label: 'Gogeta Blue' },
    { type: 't57', prefix: 'vegettossjblue_', label: 'Vegito Blue' },
    { type: 't58', prefix: 'vegetasagasaiyan_', label: 'Vegeta (Saiyan Saga)' },
    { type: 't59', prefix: 'moro73_', label: 'Moro 73' },
    { type: 't60', prefix: 'gogetassj4_', label: 'Gogeta SSJ4' },
    { type: 't61', prefix: 'kefla_', label: 'Kefla' },
    { type: 't62', prefix: 'hitto_', label: 'Hit' },
    { type: 't63', prefix: 'gohanssj2_', label: 'Gohan SSJ2' },
    { type: 't64', prefix: 'raditz_', label: 'Raditz' },
    { type: 't65', prefix: 'bardockssj_', label: 'Bardock SSJ' },
    { type: 't66', prefix: 'tienshihan_', label: 'Tien' },
    { type: 't67', prefix: 'bardock_', label: 'Bardock' },
    { type: 't68', prefix: 'gohanbeast_', label: 'Gohan Beast' },
    { type: 't69', prefix: 'brolyz_', label: 'Broly Z' },
    { type: 't70', prefix: 'brolyikari_', label: 'Broly Ikari' },
    { type: 't71', prefix: 'gokubase_', label: 'Goku Base' },
    { type: 't72', prefix: 'gokussj_', label: 'Goku SSJ' },
    { type: 't73', prefix: 'gokublackrose_', label: 'Goku Black Rosé' },
    { type: 't74', prefix: 'miraitrunks_', label: 'Future Trunks' },
    { type: 't75', prefix: 'zamasufusion_', label: 'Fused Zamasu' },
    { type: 't76', prefix: 'jiren_', label: 'Jiren' },
    { type: 't77', prefix: 'superbaby2_', label: 'Super Baby 2' },
    { type: 't78', prefix: 'janemba_', label: 'Janemba' },
    { type: 't79', prefix: 'vegetassj_', label: 'Vegeta SSJ' },
    { type: 't80', prefix: 'vegetaegosuperior_', label: 'Vegeta Ultra Ego' },
    { type: 't81', prefix: 'nappa_', label: 'Nappa' },
    { type: 't82', prefix: 'android18_', label: 'Android 18' },
    { type: 't83', prefix: 'miraigohan_', label: 'Future Gohan' },
    { type: 't84', prefix: 'piccolo_', label: 'Piccolo' },
    { type: 't85', prefix: 'android17_', label: 'Android 17' },
    { type: 't86', prefix: 'bills_', label: 'Beerus' },
    { type: 't87', prefix: 'kidbuu_', label: 'Kid Buu' },
    { type: 't88', prefix: 'cell_', label: 'Cell' },
    { type: 't89', prefix: 'freeza_', label: 'Frieza' },
    { type: 't90', prefix: 'gokublue_', label: 'Goku Blue' },
    { type: 't91', prefix: 'ginyu_', label: 'Ginyu' },
    { type: 't92', prefix: 'gohanultimate_', label: 'Ultimate Gohan' },
    { type: 't93', prefix: 'majinbuu_', label: 'Majin Buu' },
    { type: 't94', prefix: 'vegetabase_', label: 'Vegeta Base' },
    { type: 't95', prefix: 'cooler_', label: 'Cooler' },
    { type: 't96', prefix: 'krillin_', label: 'Krillin' },
    { type: 't97', prefix: 'supertrunks_', label: 'Super Trunks' },
    { type: 't98', prefix: 'android21_', label: 'Android 21' },
    { type: 't99', prefix: 'gokugt_', label: 'Goku GT' }
  ];
  const baseByType = new Map(BASE_FIGHTERS.map(f => [f.type, f]));

  const PRESETS = {
    gogito: {
      id: 'gogito',
      name: 'GOGITO',
      baseLabel: 'Gogeta Blue or Vegito Blue',
      type: 't56',
      types: ['t56', 't57'],
      prefix: 'gogetassjblue_',
      prefixes: ['gogetassjblue_', 'vegettossjblue_'],
      source: 'fan-sprites/gogito',
      speed: 1.40,
      jump: 1.18,
      badge: '#6ef2ff',
      portrait: 'assets/gogito/gogito-portrait.png',
      fusionIntro: true
    },
    lol: { id: 'lol', name: 'Lol', baseLabel: 'Vegito Blue', type: 't57', prefix: 'vegettossjblue_', source: 'fan-sprites', speed: 1, jump: 1 },
    ndx: { id: 'ndx', name: 'Ndx', baseLabel: 'Gogeta Blue', type: 't56', prefix: 'gogetassjblue_', source: 'fan-sprites', speed: 1, jump: 1 },
    'ue-vegito': { id: 'ue-vegito', name: 'Ultra Ego Vegito', baseLabel: 'Vegito Blue', type: 't57', prefix: 'vegettossjblue_', source: 'filter', hue: 78, sat: 165, bright: 96, contrast: 112, speed: 1.18, jump: 1.08, badge: '#c06bff' },
    'ue-gogeta': { id: 'ue-gogeta', name: 'Ultra Ego Gogeta', baseLabel: 'Gogeta Blue', type: 't56', prefix: 'gogetassjblue_', source: 'filter', hue: 85, sat: 175, bright: 94, contrast: 114, speed: 1.22, jump: 1.10, badge: '#b85cff' },
    'black-frieza': { id: 'black-frieza', name: 'Black Frieza', baseLabel: 'Frieza', type: 't89', prefix: 'freeza_', source: 'filter', hue: 15, sat: 90, bright: 68, contrast: 138, speed: 1.28, jump: 1.14, badge: '#a389ff' },
    'golden-cooler': { id: 'golden-cooler', name: 'Golden Cooler', baseLabel: 'Cooler', type: 't95', prefix: 'cooler_', source: 'filter', hue: -215, sat: 185, bright: 114, contrast: 115, speed: 1.16, jump: 1.06, badge: '#ffd24d' },
    'shadow-ui-goku': { id: 'shadow-ui-goku', name: 'Shadow UI Goku', baseLabel: 'Goku Ultra Instinct', type: 't55', prefix: 'gokuui_', source: 'filter', hue: 210, sat: 135, bright: 88, contrast: 122, speed: 1.32, jump: 1.16, badge: '#99b8ff' },
    'ssj5-goku': { id: 'ssj5-goku', name: 'SSJ5 Goku', baseLabel: 'Goku GT', type: 't99', prefix: 'gokugt_', source: 'filter', hue: 180, sat: 45, bright: 124, contrast: 118, speed: 1.24, jump: 1.12, badge: '#e8edf7' },
    'broly-ssj4-berserk': { id: 'broly-ssj4-berserk', name: 'Broly Berserk', baseLabel: 'Broly Z', type: 't69', prefix: 'brolyz_', source: 'filter', hue: -40, sat: 165, bright: 96, contrast: 118, speed: 1.14, jump: 1.10, badge: '#ff5252' },
    'xeno-goku-black': { id: 'xeno-goku-black', name: 'Xeno Goku Black', baseLabel: 'Goku Black Rosé', type: 't73', prefix: 'gokublackrose_', source: 'filter', hue: 26, sat: 170, bright: 84, contrast: 124, speed: 1.26, jump: 1.12, badge: '#ff6ec7' },
    'gohan-beast-max': { id: 'gohan-beast-max', name: 'Gohan Beast Max', baseLabel: 'Gohan Beast', type: 't68', prefix: 'gohanbeast_', source: 'filter', hue: -24, sat: 145, bright: 112, contrast: 116, speed: 1.25, jump: 1.14, badge: '#ff7a7a' },
    'kaioken-100': { id: 'kaioken-100', name: 'Kaioken ×100 Goku', baseLabel: 'Goku SSJ', type: 't72', prefix: 'gokussj_', source: 'filter', hue: -52, sat: 205, bright: 102, contrast: 118, speed: 1.35, jump: 1.16, badge: '#ff3b3b' },
    'void-jiren': { id: 'void-jiren', name: 'Void Jiren', baseLabel: 'Jiren', type: 't76', prefix: 'jiren_', source: 'filter', hue: 245, sat: 135, bright: 78, contrast: 132, speed: 1.18, jump: 1.12, badge: '#ff6b6b' },
    'shadow-trunks': { id: 'shadow-trunks', name: 'Shadow Trunks', baseLabel: 'Future Trunks', type: 't74', prefix: 'miraitrunks_', source: 'filter', hue: 140, sat: 145, bright: 88, contrast: 120, speed: 1.28, jump: 1.14, badge: '#54e6ff' }
  };

  let selected = 'original';
  let activeProfile = null;
  const cache = new Map();
  const savedBehaviors = [];

  const sprite = cr.plugins_.Sprite.prototype.Instance.prototype;
  const drawGL = sprite.drawGL;
  const draw2d = sprite.draw;

  function clamp(val, min, max, fallback) {
    const n = Number(val);
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
  }

  function isStaticSource(src) {
    return src === 'fan-sprites' || src === 'fan-sprites/gogito';
  }

  function normalizeProfile(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const base = baseByType.get(raw.type);
    if (!base && !raw.prefix && !Array.isArray(raw.prefixes)) return null;
    const types = Array.isArray(raw.types) && raw.types.length ? raw.types.map(String) : [base ? base.type : String(raw.type)];
    const prefixes = Array.isArray(raw.prefixes) && raw.prefixes.length ? raw.prefixes.map(String) : [base ? base.prefix : String(raw.prefix)];
    const source = isStaticSource(raw.source) ? raw.source : 'filter';
    return {
      id: String(raw.id || 'custom').slice(0, 64),
      name: String(raw.name || base?.label || 'Custom Fighter').slice(0, 40),
      baseLabel: raw.baseLabel ? String(raw.baseLabel) : (base?.label || ''),
      type: types[0],
      types,
      prefix: prefixes[0],
      prefixes,
      source,
      hue: clamp(raw.hue, -360, 360, 0),
      sat: clamp(raw.sat, 0, 250, 100),
      bright: clamp(raw.bright, 40, 180, 100),
      contrast: clamp(raw.contrast, 50, 180, 100),
      speed: clamp(raw.speed, 0.7, 1.8, 1),
      jump: clamp(raw.jump, 0.7, 1.6, 1),
      badge: typeof raw.badge === 'string' ? raw.badge : '#8dd0fa',
      portrait: typeof raw.portrait === 'string' ? raw.portrait : '',
      fusionIntro: !!raw.fusionIntro
    };
  }

  function matchesType(profile, typeName) {
    return !!(profile && typeName && profile.types.includes(typeName));
  }

  function matchingFilename(profile, textureFile) {
    if (!profile || !textureFile || !textureFile.endsWith('.png')) return null;
    for (const prefix of profile.prefixes) {
      if (prefix && textureFile.startsWith('images/' + prefix)) {
        return textureFile.slice('images/'.length);
      }
    }
    return null;
  }

  function filterString(profile) {
    return `hue-rotate(${Math.round(profile.hue)}deg) saturate(${Math.round(profile.sat)}%) brightness(${Math.round(profile.bright)}%) contrast(${Math.round(profile.contrast)}%)`;
  }

  function needsVisualSwap(profile) {
    if (!profile) return false;
    if (isStaticSource(profile.source)) return true;
    return profile.hue !== 0 || profile.sat !== 100 || profile.bright !== 100 || profile.contrast !== 100;
  }

  function match(instance) {
    const profile = activeProfile;
    const frame = instance.curFrame;
    if (!profile || !needsVisualSwap(profile) ||
        instance.runtime.running_layout?.name !== 'Cena De Luta' ||
        !matchesType(profile, instance.type.name) || !frame) return null;
    return matchingFilename(profile, frame.texture_file);
  }

  function paintFiltered(img, profile) {
    if (typeof document === 'undefined' || !document.createElement) return img;
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    if (!(w > 0 && h > 0)) return img;
    try {
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return img;
      if ('filter' in ctx) ctx.filter = filterString(profile);
      ctx.drawImage(img, 0, 0, w, h);
      return canvas;
    } catch (_) {
      return img;
    }
  }

  function get(instance) {
    const name = match(instance);
    if (!name) return null;
    const profile = activeProfile;
    let entry = cache.get(name);
    if (!entry) {
      const img = new Image();
      entry = { img, source: img, ready: false, texture: null, failed: false };
      cache.set(name, entry);
      img.onload = () => {
        entry.source = profile.source === 'filter' ? paintFiltered(img, profile) : img;
        entry.ready = true;
        instance.runtime.redraw = true;
      };
      img.onerror = () => {
        entry.failed = true;
        console.error('Could not load modded fighter sprite:', name);
      };
      const folder = isStaticSource(profile.source) ? profile.source + '/' : 'images/';
      img.src = folder + name;
    }
    return entry.ready ? entry : null;
  }

  sprite.drawGL = function (glw) {
    const entry = get(this);
    if (!entry) return drawGL.call(this, glw);
    if (!entry.texture) entry.texture = glw.loadTexture(entry.source || entry.img, false, this.runtime.linearSampling, this.curFrame.pixelformat);
    const old = this.curWebGLTexture;
    this.curWebGLTexture = entry.texture;
    try { return drawGL.call(this, glw); }
    finally { this.curWebGLTexture = old; }
  };

  sprite.draw = function (ctx) {
    const entry = get(this);
    if (!entry) return draw2d.call(this, ctx);
    const old = this.curFrame.texture_img;
    this.curFrame.texture_img = entry.source || entry.img;
    try { return draw2d.call(this, ctx); }
    finally { this.curFrame.texture_img = old; }
  };

  function restoreBehaviors() {
    while (savedBehaviors.length) {
      const { beh, saved } = savedBehaviors.pop();
      if (saved.maxspeed !== undefined) beh.maxspeed = saved.maxspeed;
      if (saved.acc !== undefined) beh.acc = saved.acc;
      if (saved.dec !== undefined) beh.dec = saved.dec;
      if (saved.jumpstrength !== undefined) beh.jumpstrength = saved.jumpstrength;
    }
  }

  function updateBadge(show, profile) {
    if (typeof document === 'undefined' || !document.createElement || !document.body) return;
    let badge = document.getElementById('zl-mod-badge');
    if (!show || !profile) {
      if (badge) badge.hidden = true;
      return;
    }
    if (!badge) {
      badge = document.createElement('div');
      badge.id = 'zl-mod-badge';
      badge.setAttribute('aria-live', 'polite');
      badge.style.cssText = 'position:fixed;top:6px;left:50%;transform:translateX(-50%);z-index:4;pointer-events:none;display:inline-flex;align-items:center;gap:7px;background:rgba(10,18,32,0.86);border:1px solid rgba(180,217,242,0.45);border-radius:999px;padding:3px 12px 3px 6px;font:700 11px system-ui,sans-serif;letter-spacing:.04em;color:#eef4ff;white-space:nowrap;backdrop-filter:blur(5px);box-shadow:0 4px 16px rgba(0,0,0,0.45)';
      document.body.appendChild(badge);
    }
    while (badge.firstChild) badge.removeChild(badge.firstChild);
    if (profile.portrait) {
      const pic = document.createElement('img');
      pic.src = profile.portrait;
      pic.alt = '';
      pic.style.cssText = 'width:22px;height:22px;border-radius:50%;object-fit:cover;border:1px solid rgba(255,255,255,0.6)';
      badge.appendChild(pic);
    } else {
      badge.style.paddingLeft = '12px';
    }
    const label = document.createElement('span');
    const stats = [];
    if (profile.speed !== 1) stats.push(`${profile.speed.toFixed(2)}× SPD`);
    if (profile.jump !== 1) stats.push(`${profile.jump.toFixed(2)}× JMP`);
    label.textContent = stats.length ? `${profile.name} · ${stats.join(' · ')}` : profile.name;
    badge.appendChild(label);
    badge.style.borderColor = profile.badge || '#8dd0fa';
    badge.hidden = false;
  }

  function applyStatsAndBadge() {
    restoreBehaviors();
    const runtime = window.cr_getC2Runtime?.();
    const profile = activeProfile;
    if (!runtime || !profile || runtime.running_layout?.name !== 'Cena De Luta') {
      updateBadge(false);
      return;
    }
    const spriteInst = runtime.types_by_index?.find(t => t.name === 't403')?.instances?.[0];
    if (!spriteInst || !matchesType(profile, spriteInst.type?.name)) {
      updateBadge(false);
      return;
    }
    updateBadge(true, profile);
    if (profile.speed === 1 && profile.jump === 1) return;
    const hitbox = runtime.types_by_index?.find(t => t.name === 't384')?.instances?.[0];
    const behaviors = hitbox?.behavior_insts;
    if (!Array.isArray(behaviors)) return;
    for (const beh of behaviors) {
      if (!beh || typeof beh !== 'object') continue;
      const saved = {};
      if (typeof beh.maxspeed === 'number' && Number.isFinite(beh.maxspeed)) {
        saved.maxspeed = beh.maxspeed;
        beh.maxspeed = beh.maxspeed * profile.speed;
      }
      if (typeof beh.acc === 'number' && Number.isFinite(beh.acc)) {
        saved.acc = beh.acc;
        beh.acc = beh.acc * profile.speed;
      }
      if (typeof beh.dec === 'number' && Number.isFinite(beh.dec)) {
        saved.dec = beh.dec;
        beh.dec = beh.dec * profile.speed;
      }
      if (typeof beh.jumpstrength === 'number' && Number.isFinite(beh.jumpstrength)) {
        saved.jumpstrength = beh.jumpstrength;
        beh.jumpstrength = beh.jumpstrength * profile.jump;
      }
      if (Object.keys(saved).length) savedBehaviors.push({ beh, saved });
    }
  }

  function clearTextures() {
    const runtime = window.cr_getC2Runtime?.();
    if (runtime?.glwrap) {
      for (const entry of cache.values()) {
        if (entry.texture) runtime.glwrap.deleteTexture(entry.texture);
        if (entry.source && entry.source !== entry.img && 'width' in entry.source) {
          entry.source.width = 0;
          entry.source.height = 0;
        }
      }
    }
    cache.clear();
    if (runtime) runtime.redraw = true;
  }

  function applySelection(nextId, profile) {
    const changed = selected !== nextId || activeProfile?.type !== profile?.type ||
      activeProfile?.hue !== profile?.hue || activeProfile?.sat !== profile?.sat ||
      activeProfile?.bright !== profile?.bright || activeProfile?.contrast !== profile?.contrast ||
      activeProfile?.speed !== profile?.speed || activeProfile?.jump !== profile?.jump ||
      activeProfile?.name !== profile?.name;
    if (changed) {
      clearTextures();
      selected = nextId;
      activeProfile = profile;
      applyStatsAndBadge();
    }
    return selected;
  }

  window.ZLFanSkins = {
    BASE_FIGHTERS,
    PRESETS,
    set(name) {
      const preset = PRESETS[name];
      if (!preset) return applySelection('original', null);
      return applySelection(preset.id, normalizeProfile(preset));
    },
    setProfile(raw) {
      const profile = normalizeProfile(raw);
      if (!profile) return applySelection('original', null);
      return applySelection(profile.id, profile);
    },
    status() {
      return {
        selected,
        profile: activeProfile,
        textures: [...cache.entries()].map(([name, e]) => ({ name, ready: e.ready, uploaded: !!e.texture, failed: e.failed }))
      };
    }
  };

  if (typeof setInterval === 'function') setInterval(applyStatsAndBadge, 500);
  document.getElementById('c2canvas')?.addEventListener('webglcontextlost', () => {
    for (const entry of cache.values()) entry.texture = null;
  });
})();

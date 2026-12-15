/* Custom pixel-art Start Intros, Ultimates ([E]/[X]/[O]), Ki Charge Auras, Victory Finishers ([V]),
   real-time t267 cutscene palette recoloring, and real enemy impact/hitstop for all 15 modded fighters. */
(() => {
  'use strict';
  const BATTLE_LAYOUT = 'Cena De Luta';
  const FX_W = 542; // Half of native 1084x580 for crisp chunky DBZ pixel-art scaling
  const FX_H = 290;
  const INTRO_MS = 2350;
  const ULT_MS = 2050;
  const ULT_CD_MS = 7500;
  const VICTORY_MS = 3200;
  const BURST_MS = 520;
  const CUTIN_END = 0.25; // First ~510ms = dramatic portrait cut-in & hitstop
  const IMPACT_AT = 0.72; // Peak explosion, enemy knockback & hit burst

  const CINEMATICS = {
    gogito: {
      introName: 'FUSION BORN',
      introStyle: 'fusion-split',
      introQuote: 'Potara × Metamoru — I am Gogito!',
      ultName: 'STARDUST FINAL KAMEHAMEHA',
      ultStyle: 'dual-beam-prism',
      ultHits: 12,
      ultDmgMult: 1.65,
      ultPush: 165,
      winQuote: 'Neither Goku nor Vegeta... I am GOGITO!',
      primary: '#6ef2ff',
      secondary: '#ffd24d',
      accent: '#9b6bff',
      cutscenePrefixes: ['GogetaBlue_', 'VegettoBlue_', 'Gogeta_'],
      t267Filter: 'hue-rotate(28deg) saturate(1.55) brightness(1.08) contrast(1.12)',
      introSound: 'media/gogetafusiondancesound.ogg',
      ultSound: 'media/narrador_battle_maximumpower.ogg',
      winSound: 'media/narrador_battleend_dramaticfinish.ogg',
      swapOnClimax: true
    },
    lol: {
      introName: 'VIOLET POTARA',
      introStyle: 'violet-surge',
      introQuote: 'All right! Watch this violet spark!',
      ultName: 'VIOLET FINAL KAMEHAMEHA',
      ultStyle: 'beam',
      ultHits: 8,
      ultDmgMult: 1.32,
      ultPush: 125,
      winQuote: 'Not even a scratch!',
      primary: '#b97aff',
      secondary: '#e6c9ff',
      accent: '#7138d9',
      cutscenePrefixes: ['VegettoBlue_'],
      t267Filter: 'hue-rotate(65deg) saturate(1.35) brightness(1.02)',
      introSound: 'media/kefla_fusion_sounds.ogg',
      ultSound: 'media/narrador_battle_superpower.ogg',
      winSound: 'media/narrador_battle_amazing.ogg'
    },
    ndx: {
      introName: 'VIOLET METAMORU',
      introStyle: 'violet-surge',
      introQuote: 'Time to end this in one flash!',
      ultName: 'STARDUST BREAKER VIOLET',
      ultStyle: 'sphere-rain',
      ultHits: 8,
      ultDmgMult: 1.34,
      ultPush: 130,
      winQuote: 'Fusion complete. Victory sealed.',
      primary: '#b272ff',
      secondary: '#ffccf9',
      accent: '#6830cc',
      cutscenePrefixes: ['GogetaBlue_'],
      t267Filter: 'hue-rotate(65deg) saturate(1.35) brightness(1.02)',
      introSound: 'media/gogetafusiondancesound.ogg',
      ultSound: 'media/narrador_battle_meteoric.ogg',
      winSound: 'media/narrador_battle_excellent.ogg'
    },
    'ue-vegito': {
      introName: 'HAKAI SOVEREIGN',
      introStyle: 'hakai-vortex',
      introQuote: 'Destruction suits a god of fusion.',
      ultName: 'HAKAI SPIRIT EXCALIBUR',
      ultStyle: 'blade-pillar',
      ultHits: 10,
      ultDmgMult: 1.55,
      ultPush: 150,
      winQuote: 'Consider yourself erased.',
      primary: '#c06bff',
      secondary: '#ff64e2',
      accent: '#ffd86b',
      cutscenePrefixes: ['VegettoBlue_'],
      t267Filter: 'hue-rotate(80deg) saturate(1.70) brightness(0.95) contrast(1.16)',
      introSound: 'media/narrador_battle_sparking.ogg',
      ultSound: 'media/narrador_battleend_destructionfinish.ogg',
      winSound: 'media/narrador_battle_impressive.ogg'
    },
    'ue-gogeta': {
      introName: 'STARDUST DESTROYER',
      introStyle: 'hakai-vortex',
      introQuote: 'The cosmos bends to Destruction!',
      ultName: 'STARDUST HAKAI PUNISHER',
      ultStyle: 'sphere-rain',
      ultHits: 11,
      ultDmgMult: 1.58,
      ultPush: 158,
      winQuote: 'Zero traces left behind.',
      primary: '#d05cff',
      secondary: '#ffba52',
      accent: '#ff4ab8',
      cutscenePrefixes: ['GogetaBlue_'],
      t267Filter: 'hue-rotate(86deg) saturate(1.75) brightness(0.94) contrast(1.18)',
      introSound: 'media/gogetafusiondancesound.ogg',
      ultSound: 'media/narrador_battleend_destructionfinish.ogg',
      winSound: 'media/narrador_battle_fantastic.ogg'
    },
    'black-frieza': {
      introName: 'IMPERIAL ECLIPSE',
      introStyle: 'imperial-flash',
      introQuote: 'Allow me to demonstrate absolute tyranny.',
      ultName: 'BLACK IMPERIAL ANNIHILATION',
      ultStyle: 'slash-blitz',
      ultHits: 13,
      ultDmgMult: 1.70,
      ultPush: 162,
      winQuote: 'Your universe belongs to me now.',
      primary: '#a389ff',
      secondary: '#ffffff',
      accent: '#23163b',
      cutscenePrefixes: ['Freeza_'],
      t267Filter: 'grayscale(0.35) brightness(0.42) contrast(1.65) hue-rotate(42deg) saturate(1.2)',
      introSound: 'media/narrador_battle_impressive.ogg',
      ultSound: 'media/narrador_battle_maximumpower.ogg',
      winSound: 'media/narrador_battle_wonderfulpower.ogg'
    },
    'golden-cooler': {
      introName: 'SOLAR TYRANT',
      introStyle: 'solar-pillar',
      introQuote: 'My brother was merely the prelude!',
      ultName: 'GOLDEN SUPERNOVA',
      ultStyle: 'giant-sphere',
      ultHits: 9,
      ultDmgMult: 1.68,
      ultPush: 170,
      winQuote: 'Kneel before 24-karat perfection.',
      primary: '#ffd24d',
      secondary: '#ff7b24',
      accent: '#fff5bf',
      cutscenePrefixes: ['Cooler_'],
      t267Filter: 'sepia(0.92) hue-rotate(8deg) saturate(3.1) brightness(1.12) contrast(1.18)',
      introSound: 'media/narrador_battle_sparking.ogg',
      ultSound: 'media/narrador_battle_meteoric.ogg',
      winSound: 'media/narrador_battle_superpower.ogg'
    },
    'shadow-ui-goku': {
      introName: 'AUTONOMOUS VOID',
      introStyle: 'ui-veil',
      introQuote: 'Silence the mind. Strike without thought.',
      ultName: 'AUTONOMOUS SILVER RUSH',
      ultStyle: 'dash-flurry',
      ultHits: 14,
      ultDmgMult: 1.56,
      ultPush: 148,
      winQuote: 'No hesitation. No opening.',
      primary: '#99d8ff',
      secondary: '#e8f5ff',
      accent: '#466aff',
      cutscenePrefixes: ['GokuUi_', 'GokuMUI_', 'GokuBlue_'],
      t267Filter: 'hue-rotate(180deg) saturate(1.25) brightness(0.84) contrast(1.25)',
      introSound: 'media/narrador_battle_amazing.ogg',
      ultSound: 'media/narrador_battle_maximumpower.ogg',
      winSound: 'media/narrador_battle_excellent.ogg'
    },
    'ssj5-goku': {
      introName: 'PRIMAL INFINITY',
      introStyle: 'primal-roar',
      introQuote: 'Power forged beyond Super Saiyan 4!',
      ultName: 'INFINITY DRAGON FIST',
      ultStyle: 'dragon-beam',
      ultHits: 11,
      ultDmgMult: 1.62,
      ultPush: 160,
      winQuote: 'Beyond the limits of infinity!',
      primary: '#e8edf7',
      secondary: '#a8d1ff',
      accent: '#ff4f6d',
      cutscenePrefixes: ['GokuGT_', 'GokuSsj4_'],
      t267Filter: 'grayscale(0.88) brightness(1.20) contrast(1.16)',
      introSound: 'media/narrador_battle_beast.ogg',
      ultSound: 'media/narrador_battle_meteoric.ogg',
      winSound: 'media/narrador_battle_fantastic.ogg'
    },
    'broly-ssj4-berserk': {
      introName: 'OMEGA BERSERK',
      introStyle: 'berserk-quake',
      introQuote: 'My power... is overflowing!!',
      ultName: 'OMEGA GIGANTIC METEOR',
      ultStyle: 'meteor-rain',
      ultHits: 12,
      ultDmgMult: 1.68,
      ultPush: 185,
      winQuote: 'Nothing survives the wrath!',
      primary: '#ff4747',
      secondary: '#ff9d3b',
      accent: '#59080c',
      cutscenePrefixes: ['BrolyZ_', 'Broly_'],
      t267Filter: 'hue-rotate(-112deg) saturate(1.85) brightness(0.96) contrast(1.20)',
      introSound: 'media/narrador_battle_beast.ogg',
      ultSound: 'media/narrador_battle_smash.ogg',
      winSound: 'media/narrador_battle_maximumpower.ogg'
    },
    'xeno-goku-black': {
      introName: 'TIME-BREAKER ROSÉ',
      introStyle: 'scythe-rift',
      introQuote: 'Behold the crimson wrath of a god!',
      ultName: 'CRIMSON SCYTHE RIFT',
      ultStyle: 'rift-slashes',
      ultHits: 12,
      ultDmgMult: 1.60,
      ultPush: 145,
      winQuote: 'Divine justice has carved its mark.',
      primary: '#ff6ec7',
      secondary: '#ff2b55',
      accent: '#ffd6ee',
      cutscenePrefixes: ['GokuBlackRose_', 'GokuBlack_'],
      t267Filter: 'hue-rotate(-24deg) saturate(1.65) brightness(0.88) contrast(1.22)',
      introSound: 'media/narrador_battle_impressive.ogg',
      ultSound: 'media/narrador_battleend_dramaticfinish.ogg',
      winSound: 'media/narrador_battle_wonderful.ogg'
    },
    'gohan-beast-max': {
      introName: 'BEAST ASCENDED',
      introStyle: 'beast-surge',
      introQuote: 'Now it is my turn to finish this!',
      ultName: 'MAKANKOSAPPO MAX',
      ultStyle: 'drill-beam',
      ultHits: 10,
      ultDmgMult: 1.72,
      ultPush: 165,
      winQuote: 'I will protect everyone — at full power.',
      primary: '#ff7a8a',
      secondary: '#ffffff',
      accent: '#b5002d',
      cutscenePrefixes: ['GohanBeast_', 'GohanMistico_'],
      t267Filter: 'hue-rotate(-18deg) saturate(1.45) brightness(1.06) contrast(1.18)',
      introSound: 'media/narrador_battle_beast.ogg',
      ultSound: 'media/gohanbeast_makankosappo_voice.ogg',
      winSound: 'media/narrador_battle_superpower.ogg'
    },
    'kaioken-100': {
      introName: 'KAIOKEN ×100',
      introStyle: 'kaioken-triple',
      introQuote: 'Body don’t fail me now — times ONE HUNDRED!',
      ultName: 'DRAGON KAIOKEN ×100',
      ultStyle: 'beam-flare',
      ultHits: 13,
      ultDmgMult: 1.66,
      ultPush: 168,
      winQuote: 'Still standing... somehow!',
      primary: '#ff3b3b',
      secondary: '#ffb840',
      accent: '#fff0d4',
      cutscenePrefixes: ['GokuSsj_', 'GokuBlue_'],
      t267Filter: 'hue-rotate(-48deg) saturate(2.1) brightness(1.02) contrast(1.22)',
      introSound: 'media/narrador_battle_sparking.ogg',
      ultSound: 'media/narrador_battle_maximumpower.ogg',
      winSound: 'media/narrador_battle_amazing.ogg'
    },
    'void-jiren': {
      introName: 'ABSOLUTE PRESSURE',
      introStyle: 'gravity-slam',
      introQuote: 'Strength is absolute. Nothing else matters.',
      ultName: 'ABSOLUTE VOID IMPACT',
      ultStyle: 'nova-pillar',
      ultHits: 9,
      ultDmgMult: 1.64,
      ultPush: 192,
      winQuote: 'It is over. You never had a chance.',
      primary: '#ff6b9d',
      secondary: '#9066ff',
      accent: '#ffe0ea',
      cutscenePrefixes: ['Jiren_'],
      t267Filter: 'hue-rotate(-68deg) saturate(1.25) brightness(0.76) contrast(1.28)',
      introSound: 'media/narrador_battle_impressive.ogg',
      ultSound: 'media/narrador_battle_meteoric.ogg',
      winSound: 'media/narrador_battle_excellent.ogg'
    },
    'shadow-trunks': {
      introName: 'ECLIPSE HOPE',
      introStyle: 'eclipse-slash',
      introQuote: 'Everyone’s hope cuts through the dark!',
      ultName: 'SPIRIT SWORD ECLIPSE',
      ultStyle: 'blade-pillar',
      ultHits: 11,
      ultDmgMult: 1.60,
      ultPush: 155,
      winQuote: 'The future is safe now.',
      primary: '#54e6ff',
      secondary: '#e8fbff',
      accent: '#0c3559',
      cutscenePrefixes: ['MiraiTrunks_', 'Trunks_'],
      t267Filter: 'hue-rotate(138deg) saturate(1.55) brightness(0.92) contrast(1.16)',
      introSound: 'media/narrador_battle_sparking.ogg',
      ultSound: 'media/trunksragespecialvoice.ogg',
      winSound: 'media/narrador_battle_fantastic.ogg'
    }
  };

  let fxCanvas = null;
  let fxCtx = null;
  let portraitCache = new Map();
  let t267Cache = new Map(); // texFile + '|' + modId -> { canvas, texture }
  let lastLayout = '';
  let lastModId = '';
  let lastNativeIntro = 0;
  let lastNativeUlt = 0;
  let lastNativeWin = 0;
  let lastNativeFinish = 0;
  let chargingKi = false;
  let ultReadyAt = 0;
  let introReadyAt = 0;
  let savedTimescale = null;
  let state = null; // { kind: 'intro'|'ultimate'|'victory'|'burst', modId, cine, profile, startAt, dur, impactDone, swapDone, lastShake }
  let rafId = 0;

  function now() { return Date.now(); }

  function getGlobalObj(runtime, name) {
    const vars = runtime?.all_global_vars;
    if (!Array.isArray(vars)) return null;
    return vars.find(v => v && v.name === name) || null;
  }

  function activeInfo() {
    const st = window.ZLFanSkins?.status?.();
    if (!st || !st.selected || st.selected === 'original' || !st.profile) return null;
    const cine = CINEMATICS[st.selected] || {
      introName: 'CUSTOM AWAKENING',
      introStyle: 'violet-surge',
      introQuote: `${st.profile.name} enters the arena!`,
      ultName: `${st.profile.name.toUpperCase()} NOVA`,
      ultStyle: 'beam',
      ultHits: 8,
      ultDmgMult: 1.4,
      ultPush: 135,
      winQuote: `${st.profile.name} stands victorious!`,
      primary: st.profile.badge || '#6ef2ff',
      secondary: '#ffffff',
      accent: '#283b53',
      cutscenePrefixes: [],
      t267Filter: '',
      introSound: 'media/narrador_battle_sparking.ogg',
      ultSound: 'media/narrador_battle_maximumpower.ogg',
      winSound: 'media/narrador_battle_amazing.ogg'
    };
    return { id: st.selected, profile: st.profile, cine };
  }

  function matchesCutsceneAnim(modId, animName) {
    const cine = CINEMATICS[modId];
    if (!cine || !animName || !Array.isArray(cine.cutscenePrefixes)) return false;
    return cine.cutscenePrefixes.some(pref => animName.startsWith(pref));
  }

  function getT267Filter(modId) {
    return CINEMATICS[modId]?.t267Filter || '';
  }

  function playSound(src, volume = 0.65) {
    if (!src || typeof Audio !== 'function') return;
    try {
      const a = new Audio(src);
      a.volume = volume;
      const p = a.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch (_) {}
  }

  function loadPortrait(modId) {
    if (!modId || typeof Image !== 'function') return null;
    if (portraitCache.has(modId)) return portraitCache.get(modId);
    const img = new Image();
    img.src = `mod-portraits/${modId}.png`;
    const entry = { img, ready: false };
    img.onload = () => { entry.ready = true; };
    img.onerror = () => { entry.ready = false; };
    portraitCache.set(modId, entry);
    return entry;
  }

  function ensureFxCanvas() {
    if (typeof document === 'undefined' || !document.createElement) return null;
    if (!fxCanvas) {
      fxCanvas = document.createElement('canvas');
      fxCanvas.id = 'zl-fx-canvas';
      fxCanvas.width = FX_W;
      fxCanvas.height = FX_H;
      fxCanvas.setAttribute?.('aria-hidden', 'true');
      fxCanvas.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;pointer-events:none;z-index:2;image-rendering:-moz-crisp-edges;image-rendering:crisp-edges;image-rendering:pixelated';
      const parent = document.getElementById('c2canvasdiv') || document.body;
      parent?.appendChild?.(fxCanvas);
      fxCtx = fxCanvas.getContext('2d');
      if (fxCtx) fxCtx.imageSmoothingEnabled = false;
    }
    const c2 = document.getElementById('c2canvas');
    if (c2 && c2.getBoundingClientRect) {
      const r = c2.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        fxCanvas.style.left = `${r.left}px`;
        fxCanvas.style.top = `${r.top}px`;
        fxCanvas.style.width = `${r.width}px`;
        fxCanvas.style.height = `${r.height}px`;
      }
    }
    return fxCtx;
  }

  function clearFxCanvas() {
    if (!fxCtx || !fxCanvas) return;
    fxCtx.clearRect(0, 0, FX_W, FX_H);
    fxCanvas.style.visibility = 'hidden';
  }

  function toFxPoint(runtime, inst, fallbackX, fallbackY) {
    if (inst && inst.layer && typeof inst.layer.layerToCanvas === 'function' && runtime?.canvas?.getBoundingClientRect) {
      const rect = runtime.canvas.getBoundingClientRect();
      let cx = inst.layer.layerToCanvas(inst.x, inst.y, true);
      let cy = inst.layer.layerToCanvas(inst.x, inst.y, false);
      if (rect.width > 0 && rect.height > 0 && Number.isFinite(cx) && Number.isFinite(cy)) {
        // Guard HiDPI backing-store coordinates vs CSS pixels across HD/UHD DPR modes.
        const probe0 = inst.layer.layerToCanvas(0, 290, true);
        const probe1 = inst.layer.layerToCanvas(542, 290, true);
        const isBacking = Number.isFinite(probe1 - probe0) && Math.abs(probe1 - probe0) > rect.width * 0.6 && runtime.canvas.width > 0;
        const w = isBacking ? runtime.canvas.width : rect.width;
        const h = isBacking ? runtime.canvas.height : rect.height;
        return {
          x: Math.max(20, Math.min(FX_W - 20, Math.round((cx / w) * FX_W))),
          y: Math.max(24, Math.min(FX_H - 18, Math.round((cy / h) * FX_H)))
        };
      }
    }
    return { x: fallbackX, y: fallbackY };
  }

  function getFighters(runtime) {
    const player = runtime?.types_by_index?.find(t => t && t.name === 't403')?.instances?.[0] || null;
    const pHitbox = runtime?.types_by_index?.find(t => t && t.name === 't384')?.instances?.[0] || null;
    const enemy = runtime?.types_by_index?.find(t => t && t.name === 't404')?.instances?.[0] || null;
    return { player, pHitbox, enemy };
  }

  function restoreTimescale(runtime) {
    if (savedTimescale !== null && runtime) {
      runtime.timescale = savedTimescale >= 0.9 ? savedTimescale : 1;
      savedTimescale = null;
    } else if (runtime && typeof runtime.timescale === 'number' && runtime.timescale < 0.9 && !state) {
      runtime.timescale = 1;
    }
  }

  function applyUltimateImpact(runtime, cur) {
    if (!runtime || cur.impactDone) return;
    cur.impactDone = true;
    const { player, enemy } = getFighters(runtime);
    const hitsVar = getGlobalObj(runtime, 'ContadorDeHits');
    if (hitsVar && typeof hitsVar.data === 'number' && Number.isFinite(hitsVar.data)) {
      hitsVar.data += cur.cine.ultHits || 8;
    }
    // Damage boost is applied non-compoundingly via mod-movesets.js reading getUltBonus().
    // Gogito fusion climax swaps Gogeta Blue (2) <-> Vegito Blue (3)
    if (cur.cine.swapOnClimax && !cur.swapDone) {
      cur.swapDone = true;
      const jogVar = getGlobalObj(runtime, 'Jogador');
      if (jogVar && (jogVar.data === 2 || jogVar.data === 3)) {
        jogVar.data = jogVar.data === 2 ? 3 : 2;
      }
    }
    // Real enemy knockback & HP decrement if an enemy instance exists.
    if (enemy) {
      const dir = (player && player.x > enemy.x) ? -1 : 1;
      const layoutW = runtime.running_layout?.width || 1708;
      enemy.x = Math.max(40, Math.min(layoutW - 40, enemy.x + dir * (cur.cine.ultPush || 135)));
      enemy.set_bbox_changed?.();
      if (Array.isArray(enemy.instance_vars)) {
        for (let i = 0; i < enemy.instance_vars.length; i++) {
          const val = enemy.instance_vars[i];
          const name = enemy.type?.instvar_names?.[i] || '';
          if (typeof val === 'number' && val > 25 && /(vida|hp|life)/i.test(name)) {
            enemy.instance_vars[i] = Math.max(1, Math.round(val * 0.72));
          }
        }
      }
    }
    runtime.redraw = true;
  }

  function startSequence(kind, opts = {}) {
    const runtime = window.cr_getC2Runtime?.();
    const info = activeInfo();
    if (!info) return false;
    if (!opts.force && (!runtime || runtime.running_layout?.name !== BATTLE_LAYOUT)) return false;
    const t = now();
    if (kind === 'burst' && state && state.kind !== 'burst') return false;
    if (kind === 'ultimate' && !opts.force && t < ultReadyAt) return false;
    if (kind === 'intro' && !opts.force && t < introReadyAt) return false;

    if (runtime) restoreTimescale(runtime);
    const dur = kind === 'intro' ? INTRO_MS : (kind === 'ultimate' ? ULT_MS : (kind === 'victory' ? VICTORY_MS : BURST_MS));
    state = {
      kind,
      modId: info.id,
      cine: info.cine,
      profile: info.profile,
      startAt: t,
      dur,
      impactDone: false,
      swapDone: false,
      lastShake: 0
    };
    loadPortrait(info.id);
    if (kind === 'ultimate') {
      ultReadyAt = t + ULT_CD_MS;
      if (runtime && !runtime.isloading) {
        if (savedTimescale === null && typeof runtime.timescale === 'number' && runtime.timescale >= 0.9) savedTimescale = runtime.timescale;
        runtime.timescale = 0.22;
        const ultFlag = getGlobalObj(runtime, 'UltimateDoJogador');
        if (ultFlag) ultFlag.data = 1;
      }
      playSound(info.cine.ultSound, 0.72);
    } else if (kind === 'intro') {
      introReadyAt = t + 1200;
      playSound(info.cine.introSound, 0.60);
    } else if (kind === 'victory') {
      playSound(info.cine.winSound, 0.70);
    }
    if (!rafId && typeof requestAnimationFrame === 'function') rafId = requestAnimationFrame(loop);
    return true;
  }

  function triggerIntro(opts) { return startSequence('intro', opts); }
  function triggerUltimate(opts) { return startSequence('ultimate', opts); }
  function triggerVictory(opts) { return startSequence('victory', opts); }
  function triggerBurst(opts) { return startSequence('burst', { force: true, ...(opts || {}) }); }

  // ---- Crisp Pixel-Art Drawing Primitives (542x290 arcade buffer) ----
  function pxRect(ctx, x, y, w, h, color, alpha = 1) {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  function drawSpeedLines(ctx, tSec, primary, secondary, count = 22) {
    ctx.save();
    for (let i = 0; i < count; i++) {
      const y = ((i * 29 + Math.floor(tSec * 220)) % FX_H);
      const len = 70 + (i % 5) * 34;
      const x = ((i * 97 + Math.floor(tSec * 980 * (i % 2 === 0 ? 1 : 1.35))) % (FX_W + len)) - len;
      pxRect(ctx, x, y, len, i % 3 === 0 ? 2 : 1, i % 2 === 0 ? primary : secondary, 0.36 + (i % 3) * 0.14);
    }
    ctx.restore();
  }

  function drawLightningBolt(ctx, x0, y0, x1, y1, color, seed, width = 2) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(Math.round(x0), Math.round(y0));
    const steps = 6;
    for (let i = 1; i < steps; i++) {
      const f = i / steps;
      const jitter = Math.sin(seed * 13.7 + i * 7.3) * 16;
      ctx.lineTo(Math.round(x0 + (x1 - x0) * f + jitter), Math.round(y0 + (y1 - y0) * f));
    }
    ctx.lineTo(Math.round(x1), Math.round(y1));
    ctx.stroke();
    ctx.restore();
  }

  function drawShockRing(ctx, cx, cy, rx, ry, color, alpha, width = 2) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.ellipse(Math.round(cx), Math.round(cy), Math.max(2, Math.round(rx)), Math.max(1, Math.round(ry)), 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function drawBanner(ctx, portraitEntry, title, subtitle, primary, secondary, yTop, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    const h = 44;
    const x = 18;
    const w = FX_W - 36;
    // Skewed arcade dark plate
    ctx.fillStyle = 'rgba(7,12,24,0.88)';
    ctx.fillRect(x, yTop, w, h);
    ctx.fillStyle = primary;
    ctx.fillRect(x, yTop, w, 2);
    ctx.fillRect(x, yTop + h - 2, w, 2);
    ctx.fillStyle = secondary;
    ctx.fillRect(x, yTop + 2, 4, h - 4);
    ctx.fillRect(x + w - 4, yTop + 2, 4, h - 4);
    // Real baked pixel-art portrait stamp (40x56 cropped crisp)
    if (portraitEntry?.ready) {
      ctx.drawImage(portraitEntry.img, 0, 0, 40, 56, x + 8, yTop - 6, 36, 50);
    }
    ctx.font = 'bold 13px monospace';
    ctx.fillStyle = '#080e1c';
    ctx.fillText(title, x + 54, yTop + 21);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(title, x + 53, yTop + 20);
    ctx.font = 'bold 9px monospace';
    ctx.fillStyle = primary;
    ctx.fillText(subtitle, x + 53, yTop + 34);
    ctx.restore();
  }

  function drawCutIn(ctx, p, cine, modId, profile) {
    // Slide-in dramatic dark anime cut-in band with diagonal rays & real baked pixel portrait
    const ease = Math.min(1, p / 0.35);
    const bandY = 74;
    const bandH = 122;
    pxRect(ctx, 0, 0, FX_W, FX_H, '#050812', 0.56 * ease);
    pxRect(ctx, 0, bandY, FX_W, bandH, cine.accent || '#12182b', 0.90 * ease);
    drawSpeedLines(ctx, p * 4, cine.primary, cine.secondary, 26);
    pxRect(ctx, 0, bandY, FX_W, 3, cine.primary, 0.95);
    pxRect(ctx, 0, bandY + bandH - 3, FX_W, 3, cine.secondary, 0.95);
    // Big crisp pixel-art portrait slamming in from the left
    const entry = loadPortrait(modId);
    const px = Math.round(-60 + ease * 118);
    if (entry?.ready) {
      ctx.save();
      ctx.globalAlpha = 0.28;
      ctx.drawImage(entry.img, px - 14, bandY - 12, 118, 165);
      ctx.globalAlpha = 1;
      ctx.drawImage(entry.img, px, bandY - 18, 110, 154);
      ctx.restore();
    }
    // Name + Ultimate title
    ctx.save();
    ctx.globalAlpha = Math.min(1, p * 2.5);
    ctx.font = 'bold 11px monospace';
    ctx.fillStyle = cine.secondary;
    ctx.fillText(profile.name.toUpperCase(), 196, bandY + 42);
    ctx.font = 'bold 18px monospace';
    ctx.fillStyle = '#080e1c';
    ctx.fillText(cine.ultName, 198, bandY + 72);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(cine.ultName, 196, bandY + 70);
    pxRect(ctx, 196, bandY + 80, Math.round(290 * ease), 3, cine.primary, 0.95);
    ctx.font = 'bold 9px monospace';
    ctx.fillStyle = cine.primary;
    ctx.fillText(`${cine.ultHits} HIT FINISHER · ${Math.round((cine.ultDmgMult || 1.4) * 100)}% POWER`, 196, bandY + 98);
    // White flash pulse on cut-in peak
    if (p > 0.85) pxRect(ctx, 0, 0, FX_W, FX_H, '#ffffff', (p - 0.85) * 4.5);
    ctx.restore();
  }

  function drawAura(ctx, px, py, cine, tSec, intensity = 1) {
    ctx.save();
    const baseR = Math.round((24 + Math.sin(tSec * 24) * 4) * intensity);
    // Flickering layered pixel flame tongues
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI + Math.PI;
      const spread = Math.cos(ang) * baseR;
      const h = Math.round((28 + ((i * 19 + Math.floor(tSec * 40)) % 24)) * intensity);
      const col = i % 2 === 0 ? cine.primary : cine.secondary;
      pxRect(ctx, px + spread - 3, py - h, 6, h, col, 0.34);
      pxRect(ctx, px + spread - 1, py - h - 6, 3, 10, '#ffffff', 0.25);
    }
    drawShockRing(ctx, px, py - 4, baseR * 1.15, 7, cine.primary, 0.55, 2);
    // Rising 2px pixel ki sparks
    for (let s = 0; s < 8; s++) {
      const sy = py - ((Math.floor(tSec * 140) + s * 17) % Math.round(76 * intensity));
      const sx = px + Math.round(Math.sin(tSec * 9 + s * 2.1) * baseR * 1.1);
      pxRect(ctx, sx, sy, 2, 2, s % 2 === 0 ? '#ffffff' : cine.secondary, 0.88);
    }
    ctx.restore();
  }

  function drawIntro(ctx, cur, runtime, p) {
    const { player } = getFighters(runtime);
    const pos = toFxPoint(runtime, player, 150, 212);
    const { cine, modId, profile } = cur;
    const tSec = (now() - cur.startAt) / 1000;
    const fade = p < 0.14 ? p / 0.14 : (p > 0.82 ? (1 - p) / 0.18 : 1);

    // Subtle dark stage tint so the aura pops
    pxRect(ctx, 0, 0, FX_W, FX_H, '#050914', 0.34 * fade);

    // Unique per-fighter start animation choreography
    if (cine.introStyle === 'fusion-split') {
      drawLightningBolt(ctx, pos.x - 105, 0, pos.x, pos.y - 24, cine.primary, tSec * 11, 3);
      drawLightningBolt(ctx, pos.x + 105, 0, pos.x, pos.y - 24, cine.secondary, tSec * 13 + 2, 3);
      const colW = Math.round(32 + Math.sin(p * Math.PI) * 34);
      pxRect(ctx, pos.x - colW, 0, colW, FX_H, cine.primary, 0.28 * fade);
      pxRect(ctx, pos.x, 0, colW, FX_H, cine.secondary, 0.28 * fade);
      if (p > 0.30 && p < 0.48) pxRect(ctx, 0, 0, FX_W, FX_H, '#ffffff', (0.48 - p) * 2.8);
    } else if (cine.introStyle === 'imperial-flash') {
      pxRect(ctx, 0, 0, FX_W, FX_H, '#07040f', 0.55 * fade);
      pxRect(ctx, pos.x - 42, pos.y - 38, 84, 2, cine.secondary, fade);
      pxRect(ctx, pos.x - 16, pos.y - 42, 32, 10, cine.primary, 0.65 * fade);
      drawShockRing(ctx, pos.x, pos.y - 10, 20 + p * 185, 8 + p * 44, cine.primary, 0.85 * fade, 3);
    } else if (cine.introStyle === 'scythe-rift' || cine.introStyle === 'eclipse-slash') {
      ctx.save();
      ctx.globalAlpha = 0.88 * fade;
      ctx.strokeStyle = cine.primary;
      ctx.lineWidth = Math.max(2, Math.round(14 * Math.sin(p * Math.PI)));
      ctx.beginPath();
      ctx.moveTo(pos.x - 110, pos.y - 110);
      ctx.lineTo(pos.x + 140, pos.y + 40);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    } else if (cine.introStyle === 'kaioken-triple') {
      const pulse = 1 + (Math.floor(p * 6) % 3) * 0.45;
      drawAura(ctx, pos.x, pos.y, cine, tSec * 1.6, pulse);
      pxRect(ctx, 0, 0, FX_W, FX_H, cine.primary, 0.16 * (Math.floor(p * 6) % 2));
    } else if (cine.introStyle === 'berserk-quake' || cine.introStyle === 'gravity-slam') {
      const pillarW = Math.round(28 + Math.sin(p * Math.PI) * 52);
      pxRect(ctx, pos.x - pillarW / 2, 0, pillarW, FX_H, cine.primary, 0.36 * fade);
      drawLightningBolt(ctx, pos.x - 45, FX_H, pos.x - 10, 0, cine.secondary, tSec * 9, 2);
      drawLightningBolt(ctx, pos.x + 45, FX_H, pos.x + 10, 0, cine.primary, tSec * 10 + 4, 2);
    } else {
      const colW = Math.round(18 + Math.sin(p * Math.PI) * 40);
      pxRect(ctx, pos.x - colW / 2, 0, colW, FX_H, cine.primary, 0.30 * fade);
      drawShockRing(ctx, pos.x, pos.y - 4, 20 + p * 120, 6 + p * 22, cine.secondary, 0.72 * fade, 2);
    }

    drawAura(ctx, pos.x, pos.y, cine, tSec, 1.15);
    drawShockRing(ctx, pos.x, pos.y, 18 + p * 95, 5 + p * 18, cine.primary, 0.8 * fade, 2);

    // Classic arcade intro title strip near bottom
    drawBanner(
      ctx,
      loadPortrait(modId),
      `${profile.name.toUpperCase()} — ${cine.introName}`,
      cine.introQuote,
      cine.primary,
      cine.secondary,
      FX_H - 58,
      Math.min(1, fade * 1.15)
    );
  }

  function drawUltimateAttack(ctx, cur, runtime, pAttack) {
    const { player, enemy } = getFighters(runtime);
    const p1 = toFxPoint(runtime, player, 120, 190);
    const p2 = toFxPoint(runtime, enemy, 420, 190);
    const dir = p2.x >= p1.x ? 1 : -1;
    const { cine } = cur;
    const tSec = (now() - cur.startAt) / 1000;
    const reach = Math.min(1, pAttack * 2.1);
    const ex = p1.x + (p2.x - p1.x) * reach;
    const ey = p1.y + (p2.y - p1.y) * reach;
    const thickness = Math.round((22 + Math.sin(tSec * 42) * 5) * (pAttack > 0.75 ? (1 - (pAttack - 0.75) * 3.5) : 1));

    pxRect(ctx, 0, 0, FX_W, FX_H, '#040711', 0.45);
    drawSpeedLines(ctx, tSec * 3.5, cine.primary, cine.secondary, 18);

    const style = cine.ultStyle || 'beam';
    if (style === 'dual-beam-prism' || style === 'beam' || style === 'beam-flare' || style === 'drill-beam' || style === 'dragon-beam') {
      const startX = Math.min(p1.x, ex);
      const beamW = Math.max(8, Math.abs(ex - p1.x) + (pAttack > 0.45 ? 110 : 0));
      const beamY = p1.y - 26;
      // Outer energy sheath + white hot core
      pxRect(ctx, startX, beamY - thickness / 2, beamW, Math.max(4, thickness), cine.primary, 0.90);
      pxRect(ctx, startX, beamY - thickness / 4, beamW, Math.max(2, thickness / 2), '#ffffff', 0.92);
      if (style === 'dual-beam-prism') {
        for (let x = startX; x < startX + beamW; x += 12) {
          const wave = Math.sin((x - tSec * 500) * 0.09) * (thickness * 0.45);
          pxRect(ctx, x, beamY + wave - 3, 10, 6, cine.secondary, 0.92);
          pxRect(ctx, x, beamY - wave - 3, 10, 6, cine.accent || '#9b6bff', 0.75);
        }
      } else if (style === 'drill-beam') {
        for (let x = startX; x < startX + beamW; x += 14) {
          const ringY = beamY + Math.sin((x - tSec * 700) * 0.14) * thickness * 0.7;
          pxRect(ctx, x, ringY - 2, 6, 4, cine.secondary, 0.95);
        }
      } else if (style === 'dragon-beam') {
        drawShockRing(ctx, ex, beamY, 16 + Math.sin(tSec * 25) * 6, thickness * 1.15, cine.secondary, 0.95, 3);
      }
      drawShockRing(ctx, p1.x + dir * 8, beamY, 8, Math.max(10, thickness), '#ffffff', 0.92, 2);
    } else if (style === 'blade-pillar' || style === 'nova-pillar') {
      const colW = Math.max(10, Math.round((34 + pAttack * 26) * (pAttack > 0.78 ? (1 - pAttack) * 4.5 : 1)));
      pxRect(ctx, p2.x - colW / 2, 0, colW, FX_H, cine.primary, 0.85);
      pxRect(ctx, p2.x - colW / 4, 0, Math.max(4, colW / 2), FX_H, '#ffffff', 0.92);
      drawLightningBolt(ctx, p2.x - 40, 0, p2.x + 8, p2.y, cine.secondary, tSec * 14, 3);
      drawLightningBolt(ctx, p2.x + 40, 0, p2.x - 8, p2.y, cine.secondary, tSec * 16 + 3, 3);
    } else if (style === 'giant-sphere' || style === 'sphere-rain' || style === 'meteor-rain') {
      const r = style === 'giant-sphere' ? Math.round(28 + pAttack * 44) : 14;
      const sx = style === 'giant-sphere' ? ex : p2.x;
      const sy = style === 'giant-sphere' ? Math.round(45 + pAttack * (p2.y - 65)) : p2.y - 16;
      if (style === 'giant-sphere') {
        ctx.save();
        ctx.fillStyle = cine.primary;
        ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = cine.secondary;
        ctx.beginPath(); ctx.arc(sx, sy, Math.round(r * 0.72), 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(sx - Math.round(r * 0.2), sy - Math.round(r * 0.2), Math.round(r * 0.35), 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      } else {
        for (let m = 0; m < 7; m++) {
          const prog = (pAttack * 2.2 + m * 0.16) % 1;
          const mx = p2.x - 75 + m * 24 - prog * 30;
          const my = -20 + prog * (p2.y + 20);
          pxRect(ctx, mx - r / 2, my - r / 2, r, r, m % 2 === 0 ? cine.primary : cine.secondary, 0.92);
          pxRect(ctx, mx - 3, my - 3, 6, 6, '#ffffff', 0.95);
        }
      }
    } else if (style === 'rift-slashes') {
      // Giant glowing X-shaped dimensional scythe tears across the enemy
      const span = Math.round(52 + pAttack * 68);
      ctx.save();
      for (const sign of [-1, 1]) {
        ctx.strokeStyle = cine.secondary;
        ctx.lineWidth = Math.max(4, Math.round(14 * (1 - pAttack * 0.45)));
        ctx.beginPath();
        ctx.moveTo(p2.x - span, p2.y - 20 + sign * span * 0.65);
        ctx.lineTo(p2.x + span, p2.y - 20 - sign * span * 0.65);
        ctx.stroke();
        ctx.strokeStyle = cine.primary;
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.restore();
    } else if (style === 'dash-flurry') {
      // Rapid silver phantom criss-cross rushes orbiting the enemy
      for (let i = 0; i < 7; i++) {
        const ang = (i / 7) * Math.PI * 2 + tSec * 6;
        const rx = Math.cos(ang) * 78;
        const ry = Math.sin(ang) * 46;
        ctx.save();
        ctx.strokeStyle = i % 2 === 0 ? cine.primary : '#ffffff';
        ctx.lineWidth = i % 2 === 0 ? 3 : 2;
        ctx.beginPath();
        ctx.moveTo(p2.x + rx, p2.y - 20 + ry);
        ctx.lineTo(p2.x - rx, p2.y - 20 - ry);
        ctx.stroke();
        pxRect(ctx, p2.x + rx * 0.7 - 4, p2.y - 28 + ry * 0.7, 8, 16, cine.primary, 0.35);
        ctx.restore();
      }
    } else {
      // slash-blitz (Black Frieza): rapid razor speed cuts + obsidian crush flash
      for (let i = 0; i < 8; i++) {
        const yOff = -70 + i * 20;
        const xShift = Math.sin(tSec * 22 + i) * 18;
        ctx.save();
        ctx.strokeStyle = i % 3 === 0 ? '#0d0618' : (i % 2 === 0 ? cine.primary : '#ffffff');
        ctx.lineWidth = i % 2 === 0 ? 4 : 2;
        ctx.beginPath();
        ctx.moveTo(p2.x - 108 + xShift, p2.y + yOff);
        ctx.lineTo(p2.x + 108 + xShift, p2.y - yOff * 0.55);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Impact shockwave & pixel explosion once attack reaches enemy!
    if (pAttack >= 0.42) {
      const imp = (pAttack - 0.42) / 0.58;
      const rad = Math.round(18 + imp * 92);
      drawShockRing(ctx, p2.x, p2.y - 20, rad, Math.round(rad * 0.72), '#ffffff', (1 - imp) * 0.95, 4);
      drawShockRing(ctx, p2.x, p2.y - 20, Math.round(rad * 1.32), Math.round(rad * 0.9), cine.primary, (1 - imp) * 0.85, 3);
      for (let s = 0; s < 12; s++) {
        const a = (s / 12) * Math.PI * 2 + tSec * 3;
        pxRect(ctx, p2.x + Math.cos(a) * rad * 0.8, p2.y - 20 + Math.sin(a) * rad * 0.6, 4, 4, s % 2 === 0 ? cine.secondary : '#ffffff', 1 - imp);
      }
      if (imp > 0.25 && imp < 0.42) pxRect(ctx, 0, 0, FX_W, FX_H, '#ffffff', 0.45);
    }

    drawAura(ctx, p1.x, p1.y, cine, tSec, 1.35);
    // Compact top Ultimate tag
    ctx.save();
    ctx.fillStyle = 'rgba(7,12,24,0.85)';
    ctx.fillRect(14, 18, 280, 20);
    ctx.fillStyle = cine.primary;
    ctx.fillRect(14, 18, 3, 20);
    ctx.font = 'bold 10px monospace';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(cine.ultName, 24, 32);
    ctx.restore();
  }

  function drawVictory(ctx, cur, runtime, p) {
    const { player } = getFighters(runtime);
    const pos = toFxPoint(runtime, player, 271, 200);
    const { cine, modId, profile } = cur;
    const tSec = (now() - cur.startAt) / 1000;
    const fade = p < 0.12 ? p / 0.12 : (p > 0.85 ? (1 - p) / 0.15 : 1);
    drawAura(ctx, pos.x, pos.y, cine, tSec, 1.3);
    drawSpeedLines(ctx, tSec * 0.8, cine.primary, cine.secondary, 10);
    drawBanner(
      ctx,
      loadPortrait(modId),
      `VICTORY — ${profile.name.toUpperCase()}`,
      cine.winQuote,
      cine.secondary,
      cine.primary,
      FX_H - 64,
      fade
    );
  }

  function tick() {
    const runtime = window.cr_getC2Runtime?.();
    const info = activeInfo();
    const layout = runtime?.running_layout?.name || '';

    if (layout !== BATTLE_LAYOUT || !info) {
      if (state) {
        restoreTimescale(runtime);
        state = null;
      }
      clearFxCanvas();
      lastLayout = layout;
      return;
    }

    const { player } = getFighters(runtime);
    // Wait until the actual player fighter exists in Cena De Luta before firing the Start Intro
    // so the aura, lightning, and portrait anchor directly onto the spawned character.
    if (player && (lastLayout !== BATTLE_LAYOUT || lastModId !== info.id)) {
      if (lastModId && lastModId !== info.id) clearCutsceneCache();
      lastLayout = layout;
      lastModId = info.id;
      lastNativeIntro = 0;
      lastNativeUlt = 0;
      lastNativeWin = 0;
      lastNativeFinish = 0;
      startSequence('intro', { force: true });
    }

    // Detect native Construct 2 flags so built-in buttons/events also trigger custom cinematics!
    const nIntro = Number(getGlobalObj(runtime, 'INTRO_DOS_PERSONAGENS')?.data || 0);
    const nUlt = Number(getGlobalObj(runtime, 'UltimateDoJogador')?.data || 0);
    const nWin = Number(getGlobalObj(runtime, 'INTRO_DE_VITORIA_DOS_PERSONAGENS')?.data || 0);
    const nFinish = (Number(getGlobalObj(runtime, 'INICIAR_DRAMATIC_FINISH')?.data || 0) === 1 ||
      Number(getGlobalObj(runtime, 'INICIAR_DESTRUCT_FINISH')?.data || 0) === 1) ? 1 : 0;
    if (nIntro === 1 && lastNativeIntro !== 1 && (!state || state.kind !== 'intro')) startSequence('intro', { force: true });
    if (nUlt === 1 && lastNativeUlt !== 1 && (!state || state.kind !== 'ultimate')) startSequence('ultimate');
    if (nWin === 1 && lastNativeWin !== 1 && (!state || state.kind !== 'victory')) startSequence('victory', { force: true });
    if (nFinish === 1 && lastNativeFinish !== 1 && (!state || state.kind !== 'victory')) startSequence('victory', { force: true });
    lastNativeIntro = nIntro;
    lastNativeUlt = nUlt;
    lastNativeWin = nWin;
    lastNativeFinish = nFinish;

    // Detect active Ki charging animation or Spacebar hold
    const animName = String(player?.cur_animation?.name || '');
    const isCharging = chargingKi || /CarregamentoDeKi|CarregandoKi/i.test(animName);

    if (!state && !isCharging) {
      clearFxCanvas();
      return;
    }

    const ctx = ensureFxCanvas();
    if (!ctx) return;
    fxCanvas.style.visibility = 'visible';
    ctx.clearRect(0, 0, FX_W, FX_H);

    // Subtle live Ki charge aura hugging the fighter whenever charging Ki!
    if (!state && isCharging && player) {
      const pos = toFxPoint(runtime, player, 180, 200);
      drawAura(ctx, pos.x, pos.y, info.cine, now() / 1000, 1.05);
      return;
    }

    if (!state) return;
    const elapsed = now() - state.startAt;
    const p = Math.min(1, elapsed / state.dur);

    if (state.kind === 'ultimate') {
      if (p < CUTIN_END) {
        drawCutIn(ctx, p / CUTIN_END, state.cine, state.modId, state.profile);
      } else {
        restoreTimescale(runtime);
        const pAtk = (p - CUTIN_END) / (1 - CUTIN_END);
        if (p >= IMPACT_AT) applyUltimateImpact(runtime, state);
        drawUltimateAttack(ctx, state, runtime, pAtk);
      }
      // Subtle screen shake jolt during impact window
      if (p >= IMPACT_AT && p <= IMPACT_AT + 0.16 && fxCanvas) {
        const j = Math.round(Math.sin(elapsed * 0.45) * 4);
        fxCanvas.style.transform = `translate(${j}px,${-j}px)`;
      } else if (fxCanvas) {
        fxCanvas.style.transform = '';
      }
    } else if (state.kind === 'intro') {
      drawIntro(ctx, state, runtime, p);
    } else if (state.kind === 'victory') {
      drawVictory(ctx, state, runtime, p);
    } else if (state.kind === 'burst' && player) {
      const pos = toFxPoint(runtime, player, 180, 200);
      drawShockRing(ctx, pos.x, pos.y - 14, 18 + p * 85, 8 + p * 34, state.cine.primary, 1 - p, 3);
      drawAura(ctx, pos.x, pos.y, state.cine, now() / 1000, 1.25 * (1 - p * 0.5));
    }

    if (p >= 1) {
      const wasUlt = state.kind === 'ultimate';
      restoreTimescale(runtime);
      if (wasUlt && runtime) {
        const ultFlag = getGlobalObj(runtime, 'UltimateDoJogador');
        if (ultFlag && ultFlag.data === 1) ultFlag.data = 0;
      }
      if (fxCanvas) fxCanvas.style.transform = '';
      state = null;
      if (!isCharging) clearFxCanvas();
    }
  }

  function loop() {
    rafId = 0;
    tick();
    if (state || chargingKi) {
      rafId = requestAnimationFrame(loop);
    }
  }

  // ---- Real-time GPU-filtered recoloring of Construct 2's native t267 Intro & Victory cutscene sprite ----
  function clearCutsceneCache() {
    const runtime = window.cr_getC2Runtime?.();
    if (runtime?.glwrap) {
      for (const entry of t267Cache.values()) {
        if (entry.texture) runtime.glwrap.deleteTexture(entry.texture);
        if (entry.canvas) { entry.canvas.width = 0; entry.canvas.height = 0; }
      }
    }
    t267Cache.clear();
  }

  function getRecoloredT267(instance) {
    if (!instance || instance.type?.name !== 't267') return null;
    if (instance.runtime?.running_layout?.name !== BATTLE_LAYOUT) return null;
    const info = activeInfo();
    if (!info) return null;
    const filter = getT267Filter(info.id);
    if (!filter) return null;
    const animName = String(instance.cur_animation?.name || '');
    if (!matchesCutsceneAnim(info.id, animName)) return null;
    const frame = instance.curFrame;
    const srcImg = frame?.texture_img;
    if (!frame || !srcImg || srcImg.complete === false || !(srcImg.naturalWidth || srcImg.width)) return null;
    const key = `${info.id}|${frame.texture_file}`;
    let entry = t267Cache.get(key);
    if (entry?.failed) return null;
    if (!entry) {
      if (typeof document === 'undefined' || !document.createElement) return null;
      const canvas = document.createElement('canvas');
      canvas.width = srcImg.naturalWidth || srcImg.width;
      canvas.height = srcImg.naturalHeight || srcImg.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      try {
        if ('filter' in ctx) ctx.filter = filter;
        ctx.drawImage(srcImg, 0, 0, canvas.width, canvas.height);
      } catch (_) {
        canvas.width = 0;
        canvas.height = 0;
        return null;
      }
      // Keep peak offscreen RGBA footprint modest (2 x 2048x2048 max = ~32 MB instead of ~64 MB).
      if (t267Cache.size >= 2) {
        const oldestKey = t267Cache.keys().next().value;
        const old = t267Cache.get(oldestKey);
        if (old?.texture && instance.runtime?.glwrap) instance.runtime.glwrap.deleteTexture(old.texture);
        if (old?.canvas) { old.canvas.width = 0; old.canvas.height = 0; }
        t267Cache.delete(oldestKey);
      }
      entry = { canvas, texture: null, failed: false };
      t267Cache.set(key, entry);
    }
    return entry;
  }

  const spriteProto = window.cr?.plugins_?.Sprite?.prototype?.Instance?.prototype ||
    (typeof cr !== 'undefined' ? cr?.plugins_?.Sprite?.prototype?.Instance?.prototype : null);
  if (spriteProto && typeof spriteProto.drawGL === 'function') {
    const origDrawGL = spriteProto.drawGL;
    spriteProto.drawGL = function (glw) {
      const entry = getRecoloredT267(this);
      if (!entry) return origDrawGL.call(this, glw);
      if (!entry.texture) {
        try {
          entry.texture = glw.loadTexture(entry.canvas, false, this.runtime.linearSampling, this.curFrame.pixelformat);
        } catch (err) {
          entry.failed = true;
          console.warn('Cutscene t267 WebGL upload failed, using base texture:', err);
          return origDrawGL.call(this, glw);
        }
        if (!entry.texture) return origDrawGL.call(this, glw);
      }
      const oldTex = this.curWebGLTexture;
      this.curWebGLTexture = entry.texture;
      try { return origDrawGL.call(this, glw); }
      finally { this.curWebGLTexture = oldTex; }
    };
  }
  if (spriteProto && typeof spriteProto.draw === 'function') {
    const origDraw = spriteProto.draw;
    spriteProto.draw = function (ctx) {
      const entry = getRecoloredT267(this);
      if (!entry) return origDraw.call(this, ctx);
      const oldImg = this.curFrame.texture_img;
      this.curFrame.texture_img = entry.canvas;
      try { return origDraw.call(this, ctx); }
      finally { this.curFrame.texture_img = oldImg; }
    };
  }

  function editable(target) {
    return !!(target?.closest && target.closest('button,input,select,textarea,[contenteditable="true"]'));
  }

  function handleKeyDown(code) {
    if (code === 'Space') {
      chargingKi = true;
      if (!rafId && typeof requestAnimationFrame === 'function') rafId = requestAnimationFrame(loop);
      return false; // Let Construct 2 keep native Spacebar Ki Charge!
    }
    if (code === 'KeyE' || code === 'KeyX') return triggerUltimate();
    if (code === 'KeyO') { triggerUltimate(); return false; } // Fire BOTH native Ultimate & custom cut-in!
    if (code === 'KeyT') return triggerIntro();
    if (code === 'KeyV') return triggerVictory();
    if (code === 'KeyF') { triggerBurst(); return false; }
    return false;
  }

  function handleKeyUp(code) {
    if (code === 'Space') chargingKi = false;
  }

  if (typeof window.addEventListener === 'function') {
    window.addEventListener('keydown', e => {
      if (e.ctrlKey || e.altKey || e.metaKey || editable(e.target)) return;
      if (handleKeyDown(e.code)) e.preventDefault();
    }, true);
    window.addEventListener('keyup', e => handleKeyUp(e.code), true);
    window.addEventListener('blur', () => { chargingKi = false; });
  }
  if (typeof document !== 'undefined' && document.getElementById) {
    document.getElementById('c2canvas')?.addEventListener?.('webglcontextlost', () => {
      for (const entry of t267Cache.values()) entry.texture = null;
    });
  }
  if (typeof setInterval === 'function') setInterval(tick, 140);

  function getUltBonus() {
    if (!state || state.kind !== 'ultimate') return 1;
    return state.cine?.ultDmgMult || 1.4;
  }

  window.ZLModCinematics = {
    CINEMATICS,
    triggerIntro,
    triggerUltimate,
    triggerVictory,
    triggerBurst,
    handleKeyDown,
    handleKeyUp,
    tick,
    getUltBonus,
    matchesCutsceneAnim,
    getT267Filter,
    clearCutsceneCache,
    getState: () => state ? { ...state } : null
  };
})();

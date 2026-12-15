/* Custom playable movesets, stats, combo scaling, Overdrive [F], Vanish Dash [R], and WebGL afterimages for all 15 modded fighters. */
(() => {
  'use strict';
  const BATTLE_LAYOUT = 'Cena De Luta';
  const OVERDRIVE_MS = 5000;
  const OVERDRIVE_CD_MS = 10000;
  const DASH_CD_MS = 2200;
  const DASH_STEP_PX = 148;
  const MAX_GHOSTS = 4;
  const GHOST_TTL_MS = 260;

  const MOVESETS = {
    gogito: {
      title: 'Potara × Metamoru Fusion',
      sigName: 'Fusion Overdrive',
      speed: 1.40, jump: 1.18, gravity: 0.88, animSpeed: 1.28,
      beamDmg: 1.35, beamPush: 1.45, sphereDmg: 1.35, comboScale: 0.03,
      dashStep: 175, trailColor: '#6ef2ff', trailAlt: '#ffd24d',
      swapFusion: true
    },
    lol: {
      title: 'Final Violet Combo',
      sigName: 'Violet Surge',
      speed: 1.12, jump: 1.06, gravity: 0.96, animSpeed: 1.12,
      beamDmg: 1.18, beamPush: 1.15, sphereDmg: 1.15, comboScale: 0.015,
      dashStep: 135, trailColor: '#b97aff'
    },
    ndx: {
      title: 'Violet Stardust Combo',
      sigName: 'Stardust Burst',
      speed: 1.12, jump: 1.06, gravity: 0.96, animSpeed: 1.12,
      beamDmg: 1.15, beamPush: 1.20, sphereDmg: 1.20, comboScale: 0.015,
      dashStep: 135, trailColor: '#b272ff'
    },
    'ue-vegito': {
      title: 'Hakai Sovereign',
      sigName: 'Destruction Escalation',
      speed: 1.22, jump: 1.10, gravity: 0.94, animSpeed: 1.18,
      beamDmg: 1.32, beamPush: 1.28, sphereDmg: 1.28, comboScale: 0.035,
      dashStep: 150, trailColor: '#c06bff'
    },
    'ue-gogeta': {
      title: 'Stardust Destroyer',
      sigName: 'Hakai Blitz',
      speed: 1.26, jump: 1.12, gravity: 0.92, animSpeed: 1.20,
      beamDmg: 1.30, beamPush: 1.40, sphereDmg: 1.36, comboScale: 0.03,
      dashStep: 156, trailColor: '#d05cff'
    },
    'black-frieza': {
      title: 'One-Punch Imperial',
      sigName: 'Death Blitz',
      speed: 1.34, jump: 1.14, gravity: 0.90, animSpeed: 1.25,
      beamDmg: 1.45, beamPush: 1.38, sphereDmg: 1.45, comboScale: 0.025,
      dashStep: 170, trailColor: '#a389ff'
    },
    'golden-cooler': {
      title: 'Supernova Tyrant',
      sigName: 'Golden Supernova',
      speed: 1.20, jump: 1.06, gravity: 1.12, animSpeed: 1.10,
      beamDmg: 1.30, beamPush: 1.42, sphereDmg: 1.50, comboScale: 0.02,
      dashStep: 140, trailColor: '#ffd24d'
    },
    'shadow-ui-goku': {
      title: 'Autonomous Void',
      sigName: 'Ultra Instinct Flow',
      speed: 1.36, jump: 1.22, gravity: 0.82, animSpeed: 1.26,
      beamDmg: 1.28, beamPush: 1.22, sphereDmg: 1.25, comboScale: 0.03,
      dashStep: 180, trailColor: '#99d8ff'
    },
    'ssj5-goku': {
      title: 'Primal Infinity',
      sigName: 'Silver Dragon Surge',
      speed: 1.28, jump: 1.18, gravity: 0.90, animSpeed: 1.20,
      beamDmg: 1.32, beamPush: 1.34, sphereDmg: 1.32, comboScale: 0.025,
      dashStep: 155, trailColor: '#e8edf7'
    },
    'broly-ssj4-berserk': {
      title: 'Omega Juggernaut',
      sigName: 'Berserk Rampage',
      speed: 1.16, jump: 1.10, gravity: 1.18, animSpeed: 1.10,
      beamDmg: 1.36, beamPush: 1.55, sphereDmg: 1.42, comboScale: 0.04,
      dashStep: 145, trailColor: '#ff5252'
    },
    'xeno-goku-black': {
      title: 'Crimson Scythe',
      sigName: 'Time-Breaker Rosé',
      speed: 1.30, jump: 1.12, gravity: 0.92, animSpeed: 1.22,
      beamDmg: 1.34, beamPush: 1.26, sphereDmg: 1.30, comboScale: 0.03,
      dashStep: 162, trailColor: '#ff6ec7'
    },
    'gohan-beast-max': {
      title: 'Special Beam Ascended',
      sigName: 'Makankosappo Hyper',
      speed: 1.28, jump: 1.16, gravity: 0.90, animSpeed: 1.22,
      beamDmg: 1.48, beamPush: 1.40, sphereDmg: 1.35, comboScale: 0.025,
      dashStep: 158, trailColor: '#ff7a8a'
    },
    'kaioken-100': {
      title: 'Limitless Overdrive',
      sigName: 'Kaioken ×100',
      speed: 1.44, jump: 1.18, gravity: 0.88, animSpeed: 1.35,
      beamDmg: 1.38, beamPush: 1.36, sphereDmg: 1.34, comboScale: 0.03,
      dashStep: 185, trailColor: '#ff3b3b', trailAlt: '#ffb840'
    },
    'void-jiren': {
      title: 'Absolute Pressure',
      sigName: 'Gravity Wall',
      speed: 1.20, jump: 1.12, gravity: 1.15, animSpeed: 1.12,
      beamDmg: 1.32, beamPush: 1.60, sphereDmg: 1.38, comboScale: 0.025,
      dashStep: 148, trailColor: '#ff6b9d'
    },
    'shadow-trunks': {
      title: 'Spirit Sword Eclipse',
      sigName: 'Phantom Slash',
      speed: 1.32, jump: 1.20, gravity: 0.88, animSpeed: 1.25,
      beamDmg: 1.32, beamPush: 1.28, sphereDmg: 1.28, comboScale: 0.025,
      dashStep: 168, trailColor: '#54e6ff'
    }
  };

  let overdriveUntil = 0;
  let overdriveReadyAt = 0;
  let dashReadyAt = 0;
  let lastGhostAt = 0;
  let lastModId = '';
  let gogitoBattleForm = 2; // 2 = Gogeta Blue, 3 = Vegito Blue
  const savedBeh = new Map();
  const savedGlobals = new Map();
  const savedAnims = new Map();
  const ghosts = [];

  function now() { return Date.now(); }

  function getGlobalObj(runtime, name) {
    const vars = runtime?.all_global_vars;
    if (!Array.isArray(vars)) return null;
    return vars.find(v => v && v.name === name) || null;
  }

  function activeInfo() {
    const st = window.ZLFanSkins?.status?.();
    if (!st || !st.selected || st.selected === 'original' || !st.profile) return null;
    const ms = MOVESETS[st.selected] || {
      title: 'Custom Fighter',
      sigName: 'Overdrive',
      speed: st.profile.speed || 1,
      jump: st.profile.jump || 1,
      gravity: 1,
      animSpeed: Math.max(0.85, Math.min(1.3, st.profile.speed || 1)),
      beamDmg: 1 + Math.max(0, (st.profile.speed || 1) - 1) * 0.6,
      beamPush: 1.1,
      sphereDmg: 1 + Math.max(0, (st.profile.jump || 1) - 1) * 0.6,
      comboScale: 0.02,
      dashStep: 140,
      trailColor: st.profile.badge || '#6ef2ff'
    };
    return { id: st.selected, profile: st.profile, moveset: ms };
  }

  function restoreAll() {
    for (const [beh, orig] of savedBeh) {
      if (orig.maxspeed !== undefined) beh.maxspeed = orig.maxspeed;
      if (orig.acc !== undefined) beh.acc = orig.acc;
      if (orig.dec !== undefined) beh.dec = orig.dec;
      if (orig.jumpstrength !== undefined) beh.jumpstrength = orig.jumpstrength;
      if (orig.g !== undefined) beh.g = orig.g;
    }
    savedBeh.clear();
    for (const [gVar, state] of savedGlobals) {
      if (typeof gVar.data === 'number' && Math.abs(gVar.data - state.applied) < 0.001) {
        gVar.data = state.base;
      }
    }
    savedGlobals.clear();
    for (const [anim, origSpeed] of savedAnims) {
      anim.speed = origSpeed;
    }
    savedAnims.clear();
    ghosts.length = 0;
  }

  function comboBonus(runtime, ms) {
    const hits = Number(getGlobalObj(runtime, 'ContadorDeHits')?.data || 0);
    if (!Number.isFinite(hits) || hits <= 0) return 0;
    return Math.min(0.35, hits * (ms.comboScale || 0));
  }

  function applyGlobalScale(runtime, name, mult) {
    const gVar = getGlobalObj(runtime, name);
    if (!gVar || typeof gVar.data !== 'number' || !Number.isFinite(gVar.data) || gVar.data <= 0) return;
    let state = savedGlobals.get(gVar);
    if (!state || Math.abs(gVar.data - state.applied) > 0.01) {
      // Game wrote a fresh base damage/knockback value; capture it before scaling once.
      state = { base: gVar.data, applied: gVar.data };
      savedGlobals.set(gVar, state);
    }
    const next = Math.round(state.base * mult * 100) / 100;
    if (Math.abs(gVar.data - next) > 0.001) {
      gVar.data = next;
      state.applied = next;
    }
  }

  function getPlayerObjects(runtime) {
    const sprite = runtime?.types_by_index?.find(t => t && t.name === 't403')?.instances?.[0] || null;
    const hitbox = runtime?.types_by_index?.find(t => t && t.name === 't384')?.instances?.[0] || null;
    return { sprite, hitbox };
  }

  function pushGhost(sprite, color) {
    if (!sprite || !sprite.curFrame) return;
    const t = now();
    // Do not capture sprite.curWebGLTexture here — fan-skins.js restores the unmodded handle after drawGL,
    // so storing curFrame only lets fan-skins.js supply the live modded texture when ghosts render.
    ghosts.push({
      x: sprite.x,
      y: sprite.y,
      width: sprite.width,
      height: sprite.height,
      angle: sprite.angle || 0,
      opacity: sprite.opacity ?? 1,
      curFrame: sprite.curFrame,
      born: t,
      color
    });
    while (ghosts.length > MAX_GHOSTS) ghosts.shift();
  }

  function tick() {
    const runtime = window.cr_getC2Runtime?.();
    const info = activeInfo();
    if (!runtime || !info || runtime.running_layout?.name !== BATTLE_LAYOUT) {
      if (savedBeh.size || savedGlobals.size || savedAnims.size || ghosts.length) restoreAll();
      lastModId = '';
      return;
    }
    if (info.id !== lastModId) {
      restoreAll();
      lastModId = info.id;
      overdriveUntil = 0;
      overdriveReadyAt = 0;
      dashReadyAt = 0;
    }
    const { sprite, hitbox } = getPlayerObjects(runtime);
    if (!sprite || !info.profile.types?.includes(sprite.type?.name)) return;

    const t = now();
    const ms = info.moveset;
    const odActive = t < overdriveUntil;
    const odMult = odActive ? 1.24 : 1.0;
    const combo = comboBonus(runtime, ms);

    // 1) Scale player Platform behavior physics safely (non-compounding via savedBeh originals).
    const behaviors = hitbox?.behavior_insts;
    if (Array.isArray(behaviors)) {
      for (const beh of behaviors) {
        if (!beh || typeof beh !== 'object') continue;
        let orig = savedBeh.get(beh);
        if (!orig) {
          orig = {};
          if (typeof beh.maxspeed === 'number' && Number.isFinite(beh.maxspeed)) orig.maxspeed = beh.maxspeed;
          if (typeof beh.acc === 'number' && Number.isFinite(beh.acc)) orig.acc = beh.acc;
          if (typeof beh.dec === 'number' && Number.isFinite(beh.dec)) orig.dec = beh.dec;
          if (typeof beh.jumpstrength === 'number' && Number.isFinite(beh.jumpstrength)) orig.jumpstrength = beh.jumpstrength;
          if (typeof beh.g === 'number' && Number.isFinite(beh.g)) orig.g = beh.g;
          savedBeh.set(beh, orig);
        }
        const spd = (ms.speed || 1) * (1 + combo * 0.35) * odMult;
        const jmp = (ms.jump || 1) * (odActive ? 1.08 : 1);
        const grav = (ms.gravity || 1) * (odActive ? 0.92 : 1);
        if (orig.maxspeed !== undefined) beh.maxspeed = orig.maxspeed * spd;
        if (orig.acc !== undefined) beh.acc = orig.acc * spd;
        if (orig.dec !== undefined) beh.dec = orig.dec * Math.max(1, spd * 0.92);
        if (orig.jumpstrength !== undefined) beh.jumpstrength = orig.jumpstrength * jmp;
        if (orig.g !== undefined) beh.g = orig.g * grav;
      }
    }

    // 2) Scale beam/sphere damage & knockback globals cleanly without compounding.
    const ultBonus = window.ZLModCinematics?.getUltBonus?.() || 1;
    const dmgBoost = (1 + combo) * (odActive ? 1.25 : 1) * ultBonus;
    applyGlobalScale(runtime, 'Kamehameha_Dano', (ms.beamDmg || 1) * dmgBoost);
    applyGlobalScale(runtime, 'Kamehameha_Empurrar', (ms.beamPush || 1) * (odActive ? 1.15 : 1));
    applyGlobalScale(runtime, 'EsferaDeKiGigante_Dano', (ms.sphereDmg || 1) * dmgBoost);

    // 3) Scale current fighter animation speed for snappier combos.
    const anim = sprite.cur_animation;
    if (anim && typeof anim.speed === 'number' && anim.speed > 0) {
      if (!savedAnims.has(anim)) savedAnims.set(anim, anim.speed);
      anim.speed = savedAnims.get(anim) * (ms.animSpeed || 1) * (odActive ? 1.18 : 1);
    }

    // 4) Prune expired ghosts & emit crisp afterimages during Overdrive or fast attacks/specials.
    while (ghosts.length && t - ghosts[0].born > GHOST_TTL_MS) ghosts.shift();
    const animName = String(anim?.name || '');
    const isAttacking = /Special|Ultimate|Attack_Heavy|Dash|Kamehameha/i.test(animName);
    if ((odActive || isAttacking) && t - lastGhostAt >= (odActive ? 65 : 105)) {
      lastGhostAt = t;
      pushGhost(sprite, (odActive && ms.trailAlt && Math.floor(t / 120) % 2 === 0) ? ms.trailAlt : ms.trailColor);
    }

    // 5) Update sleek battle badge with live moveset name, combo boost & [F]/[R] cooldowns.
    updateBattleBadge(info, odActive, t, combo);
  }

  function updateBattleBadge(info, odActive, t, combo) {
    if (typeof document === 'undefined') return;
    const badge = document.getElementById('zl-mod-badge');
    if (!badge || badge.hidden) return;
    const span = badge.firstChild;
    if (!span) return;
    const ms = info.moveset;
    const odLabel = odActive
      ? `${ms.sigName.toUpperCase()} ${((overdriveUntil - t) / 1000).toFixed(1)}s`
      : (t >= overdriveReadyAt ? `[F] ${ms.sigName}` : `[F] ${Math.ceil((overdriveReadyAt - t) / 1000)}s`);
    const dashLabel = t >= dashReadyAt ? '[R] Dash' : `[R] ${((dashReadyAt - t) / 1000).toFixed(1)}s`;
    const comboStr = combo > 0 ? ` · +${Math.round(combo * 100)}% DMG` : '';
    span.textContent = `${info.profile.name} · ${ms.title}${comboStr} · [E] Ult · ${odLabel} · ${dashLabel} · [T] Intro`;
  }

  function triggerOverdrive() {
    const runtime = window.cr_getC2Runtime?.();
    const info = activeInfo();
    if (!runtime || !info || runtime.running_layout?.name !== BATTLE_LAYOUT) return false;
    const t = now();
    if (t < overdriveReadyAt) return false;
    overdriveUntil = t + OVERDRIVE_MS;
    overdriveReadyAt = t + OVERDRIVE_CD_MS;
    // Gogito special: live swap between Gogeta Blue (2) and Vegito Blue (3) base variable!
    if (info.moveset.swapFusion) {
      gogitoBattleForm = gogitoBattleForm === 2 ? 3 : 2;
      const gVar = getGlobalObj(runtime, 'Jogador');
      if (gVar) gVar.data = gogitoBattleForm;
    }
    const { sprite } = getPlayerObjects(runtime);
    if (sprite) pushGhost(sprite, info.moveset.trailAlt || info.moveset.trailColor);
    const fxProfile = window.ZLModVFX?.FIGHTER_FX?.[info.id];
    if (fxProfile) {
      window.ZLModVFX.emitOverdrive(150, 200, fxProfile, !!info.moveset.swapFusion);
    } else {
      window.ZLModAudio?.play?.(info.moveset.swapFusion ? 'fusionSwap' : 'overdrive', { modId: info.id });
    }
    window.ZLModCinematics?.triggerBurst?.();
    tick();
    runtime.redraw = true;
    return true;
  }

  function triggerDash() {
    const runtime = window.cr_getC2Runtime?.();
    const info = activeInfo();
    if (!runtime || !info || runtime.running_layout?.name !== BATTLE_LAYOUT) return false;
    const t = now();
    if (t < dashReadyAt) return false;
    const { sprite, hitbox } = getPlayerObjects(runtime);
    if (!sprite || !hitbox) return false;
    dashReadyAt = t + DASH_CD_MS;
    // Push 3 crisp spaced afterimages across the vanish path.
    const dir = sprite.width < 0 ? -1 : 1;
    const step = info.moveset.dashStep || DASH_STEP_PX;
    const layoutW = runtime.running_layout?.width || 1708;
    const startX = hitbox.x;
    const targetX = Math.max(40, Math.min(layoutW - 40, startX + dir * step));
    for (let i = 0; i < 3; i++) {
      ghosts.push({
        x: startX + (targetX - startX) * (i / 3),
        y: sprite.y,
        width: sprite.width,
        height: sprite.height,
        angle: sprite.angle || 0,
        opacity: 0.42 - i * 0.10,
        curFrame: sprite.curFrame,
        born: t - i * 40,
        color: info.moveset.trailColor
      });
    }
    while (ghosts.length > MAX_GHOSTS) ghosts.shift();
    hitbox.x = targetX;
    sprite.x = targetX;
    hitbox.set_bbox_changed?.();
    sprite.set_bbox_changed?.();
    const fxProfile = window.ZLModVFX?.FIGHTER_FX?.[info.id];
    if (fxProfile) {
      const toFx = inst => {
        if (inst?.layer?.layerToCanvas && runtime?.canvas?.getBoundingClientRect) {
          const r = runtime.canvas.getBoundingClientRect();
          if (r.width > 0 && r.height > 0) {
            const p0 = inst.layer.layerToCanvas(0, 290, true);
            const p1 = inst.layer.layerToCanvas(542, 290, true);
            const backing = Number.isFinite(p1 - p0) && Math.abs(p1 - p0) > r.width * 0.6 && runtime.canvas.width > 0;
            const w = backing ? runtime.canvas.width : r.width;
            const h = backing ? runtime.canvas.height : r.height;
            const cx = inst.layer.layerToCanvas(inst.x, inst.y, true);
            const cy = inst.layer.layerToCanvas(inst.x, inst.y, false);
            if (Number.isFinite(cx) && Number.isFinite(cy)) return { x: Math.round((cx / w) * 542), y: Math.round((cy / h) * 290) };
          }
        }
        return null;
      };
      const endPt = toFx(hitbox) || { x: Math.round(dir > 0 ? 220 : 120), y: 205 };
      const startPt = { x: Math.max(16, Math.min(526, Math.round(endPt.x - dir * 70))), y: endPt.y };
      window.ZLModVFX.emitVanish(startPt.x, startPt.y, endPt.x, endPt.y, fxProfile);
    } else {
      window.ZLModAudio?.play?.('vanish', { modId: info.id });
    }
    runtime.redraw = true;
    return true;
  }

  // Render crisp WebGL afterimage ghosts directly behind the modded player sprite (no DOM overlays).
  const spriteProto = window.cr?.plugins_?.Sprite?.prototype?.Instance?.prototype ||
    (typeof cr !== 'undefined' ? cr?.plugins_?.Sprite?.prototype?.Instance?.prototype : null);
  let drawingGhosts = false;
  if (spriteProto && typeof spriteProto.drawGL === 'function') {
    const origDrawGL = spriteProto.drawGL;
    spriteProto.drawGL = function (glw) {
      if (!drawingGhosts && ghosts.length && this.runtime?.running_layout?.name === BATTLE_LAYOUT) {
        const info = activeInfo();
        if (info && info.profile.types?.includes(this.type?.name)) {
          const p1 = this.runtime.types_by_index?.find(t => t && t.name === 't403')?.instances?.[0];
          if (p1 === this) {
            drawingGhosts = true;
            const ox = this.x, oy = this.y, ow = this.width, oh = this.height;
            const oa = this.opacity, ofr = this.curFrame;
            const t = now();
            try {
              for (const g of ghosts) {
                const age = (t - g.born) / GHOST_TTL_MS;
                if (age >= 1) continue;
                this.x = g.x; this.y = g.y; this.width = g.width; this.height = g.height;
                this.opacity = Math.max(0.06, (1 - age) * 0.42);
                this.curFrame = g.curFrame;
                origDrawGL.call(this, glw);
              }
            } finally {
              this.x = ox; this.y = oy; this.width = ow; this.height = oh;
              this.opacity = oa; this.curFrame = ofr;
              drawingGhosts = false;
            }
          }
        }
      }
      return origDrawGL.call(this, glw);
    };
  }

  function editable(target) {
    return !!(target?.closest && target.closest('button,input,select,textarea,[contenteditable="true"]'));
  }

  if (typeof window.addEventListener === 'function') {
    window.addEventListener('keydown', e => {
      if (e.ctrlKey || e.altKey || e.metaKey || editable(e.target)) return;
      if (e.code === 'KeyF') {
        if (triggerOverdrive()) e.preventDefault();
      } else if (e.code === 'KeyR') {
        if (triggerDash()) e.preventDefault();
      }
    }, true);
  }

  if (typeof setInterval === 'function') setInterval(tick, 120);

  window.ZLModMovesets = {
    MOVESETS,
    tick,
    triggerOverdrive,
    triggerDash,
    restoreAll,
    getGhosts: () => ghosts.slice()
  };
})();

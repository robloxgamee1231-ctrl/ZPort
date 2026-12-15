/* Native gameplay tuning for all 15 modded fighters using ONLY Z Legends 3's real moves.
   No invented attacks, no fake blink dashes, no fake canvas beams, no custom key overrides.
   Modifies the active player's real Construct 2 Platform physics, animation cadence, and
   real projectile/beam globals (Kamehameha_Dano, Kamehameha_Empurrar, EsferaDeKiGigante_Dano)
   non-compoundingly, and restores base values cleanly when switching back to Original. */
(() => {
  'use strict';
  const BATTLE_LAYOUT = 'Cena De Luta';

  // Authentic per-fighter balance profiles layered on top of each fighter's real Construct 2 moveset.
  const MOVESETS = {
    gogito: {
      title: 'Gogeta × Vegito',
      speed: 1.38, jump: 1.16, gravity: 0.96,
      beamDmg: 1.36, beamPush: 1.34, sphereDmg: 1.32,
      comboScale: 0.032, comboCap: 0.45, animSpeed: 1.15
    },
    lol: {
      title: 'Violet Vegito',
      speed: 1.06, jump: 1.03, gravity: 1.00,
      beamDmg: 1.12, beamPush: 1.08, sphereDmg: 1.10,
      comboScale: 0.018, comboCap: 0.25, animSpeed: 1.06
    },
    ndx: {
      title: 'Violet Gogeta',
      speed: 1.06, jump: 1.03, gravity: 1.00,
      beamDmg: 1.10, beamPush: 1.14, sphereDmg: 1.12,
      comboScale: 0.018, comboCap: 0.25, animSpeed: 1.06
    },
    'ue-vegito': {
      title: 'Destruction Vegito',
      speed: 1.20, jump: 1.08, gravity: 1.02,
      beamDmg: 1.28, beamPush: 1.22, sphereDmg: 1.30,
      comboScale: 0.035, comboCap: 0.50, animSpeed: 1.12
    },
    'ue-gogeta': {
      title: 'Destruction Gogeta',
      speed: 1.24, jump: 1.10, gravity: 0.98,
      beamDmg: 1.26, beamPush: 1.32, sphereDmg: 1.28,
      comboScale: 0.032, comboCap: 0.45, animSpeed: 1.14
    },
    'black-frieza': {
      title: 'Imperial Frieza',
      speed: 1.32, jump: 1.14, gravity: 0.95,
      beamDmg: 1.42, beamPush: 1.28, sphereDmg: 1.45,
      comboScale: 0.028, comboCap: 0.40, animSpeed: 1.16
    },
    'golden-cooler': {
      title: 'Supernova Cooler',
      speed: 1.16, jump: 1.06, gravity: 1.05,
      beamDmg: 1.34, beamPush: 1.36, sphereDmg: 1.50,
      comboScale: 0.022, comboCap: 0.32, animSpeed: 1.08
    },
    'shadow-ui-goku': {
      title: 'Shadow UI',
      speed: 1.36, jump: 1.18, gravity: 0.90,
      beamDmg: 1.18, beamPush: 1.12, sphereDmg: 1.16,
      comboScale: 0.030, comboCap: 0.42, animSpeed: 1.18
    },
    'ssj5-goku': {
      title: 'SSJ5 Primal',
      speed: 1.24, jump: 1.14, gravity: 0.96,
      beamDmg: 1.30, beamPush: 1.26, sphereDmg: 1.32,
      comboScale: 0.026, comboCap: 0.38, animSpeed: 1.12
    },
    'broly-ssj4-berserk': {
      title: 'Berserk Broly',
      speed: 1.14, jump: 1.08, gravity: 1.08,
      beamDmg: 1.32, beamPush: 1.55, sphereDmg: 1.38,
      comboScale: 0.040, comboCap: 0.55, animSpeed: 1.05
    },
    'xeno-goku-black': {
      title: 'Xeno Rosé',
      speed: 1.28, jump: 1.12, gravity: 0.94,
      beamDmg: 1.28, beamPush: 1.20, sphereDmg: 1.26,
      comboScale: 0.030, comboCap: 0.40, animSpeed: 1.15
    },
    'gohan-beast-max': {
      title: 'Beast Max',
      speed: 1.25, jump: 1.14, gravity: 0.96,
      beamDmg: 1.48, beamPush: 1.30, sphereDmg: 1.32,
      comboScale: 0.028, comboCap: 0.38, animSpeed: 1.14
    },
    'kaioken-100': {
      title: 'Kaioken ×100',
      speed: 1.42, jump: 1.18, gravity: 0.92,
      beamDmg: 1.34, beamPush: 1.26, sphereDmg: 1.28,
      comboScale: 0.035, comboCap: 0.48, animSpeed: 1.22
    },
    'void-jiren': {
      title: 'Void Jiren',
      speed: 1.18, jump: 1.10, gravity: 1.06,
      beamDmg: 1.36, beamPush: 1.46, sphereDmg: 1.40,
      comboScale: 0.030, comboCap: 0.42, animSpeed: 1.08
    },
    'shadow-trunks': {
      title: 'Shadow Trunks',
      speed: 1.30, jump: 1.14, gravity: 0.95,
      beamDmg: 1.24, beamPush: 1.22, sphereDmg: 1.22,
      comboScale: 0.028, comboCap: 0.38, animSpeed: 1.16
    }
  };

  let lastModId = '';
  const savedBeh = new Map();
  const savedGlobals = new Map();
  const savedAnims = new Map();

  function activeInfo() {
    const st = window.ZLFanSkins?.status?.();
    if (!st || !st.selected || st.selected === 'original' || !st.profile) return null;
    const ms = MOVESETS[st.selected] || {
      title: st.profile.baseLabel || 'Custom Mod',
      speed: st.profile.speed || 1,
      jump: st.profile.jump || 1,
      gravity: 1,
      beamDmg: 1 + Math.max(0, (st.profile.speed || 1) - 1) * 0.6,
      beamPush: 1 + Math.max(0, (st.profile.speed || 1) - 1) * 0.4,
      sphereDmg: 1 + Math.max(0, (st.profile.jump || 1) - 1) * 0.5,
      comboScale: 0.02,
      comboCap: 0.30,
      animSpeed: Math.min(1.2, Math.max(0.95, st.profile.speed || 1))
    };
    return { id: st.selected, profile: st.profile, moveset: ms };
  }

  function getGlobalObj(runtime, name) {
    const vars = runtime?.all_global_vars;
    if (!Array.isArray(vars)) return null;
    return vars.find(v => v && v.name === name) || null;
  }

  function getPlayerObjects(runtime) {
    const sprite = runtime?.types_by_index?.find(t => t && t.name === 't403')?.instances?.[0] || null;
    const hitbox = runtime?.types_by_index?.find(t => t && t.name === 't384')?.instances?.[0] || null;
    return { sprite, hitbox };
  }

  function comboBonus(runtime, ms) {
    const hits = Number(getGlobalObj(runtime, 'ContadorDeHits')?.data || 0);
    if (!(hits > 0)) return 0;
    return Math.min(ms.comboCap || 0.35, hits * (ms.comboScale || 0.02));
  }

  function applyGlobalScale(runtime, name, mult) {
    const g = getGlobalObj(runtime, name);
    if (!g || typeof g.data !== 'number' || !Number.isFinite(g.data)) return;
    let state = savedGlobals.get(g);
    if (!state) {
      state = { base: g.data, applied: g.data };
      savedGlobals.set(g, state);
    } else if (g.data !== state.applied) {
      // Construct 2 updated the base value for a new move — adopt the fresh base before scaling.
      state.base = g.data;
    }
    const next = state.base === 0 ? 0 : state.base * mult;
    if (g.data !== next) {
      g.data = next;
      state.applied = next;
    }
  }

  function restoreAll() {
    for (const [beh, orig] of savedBeh.entries()) {
      if (orig.maxspeed !== undefined) beh.maxspeed = orig.maxspeed;
      if (orig.acc !== undefined) beh.acc = orig.acc;
      if (orig.dec !== undefined) beh.dec = orig.dec;
      if (orig.jumpstrength !== undefined) beh.jumpstrength = orig.jumpstrength;
      if (orig.g !== undefined) beh.g = orig.g;
    }
    savedBeh.clear();
    for (const [g, state] of savedGlobals.entries()) {
      if (g.data === state.applied) g.data = state.base;
    }
    savedGlobals.clear();
    for (const [anim, speed] of savedAnims.entries()) {
      anim.speed = speed;
    }
    savedAnims.clear();
  }

  function updateBattleBadge(info, combo) {
    if (typeof document === 'undefined') return;
    const badge = document.getElementById('zl-mod-badge');
    if (!badge || badge.hidden || !badge.firstChild) return;
    const ms = info.moveset;
    const stats = [`${ms.speed.toFixed(2)}× SPD`, `${ms.beamDmg.toFixed(2)}× DMG`];
    if (combo > 0) stats.push(`+${Math.round(combo * 100)}% COMBO`);
    badge.firstChild.textContent = `${info.profile.name} · ${stats.join(' · ')}`;
  }

  function tick() {
    const runtime = window.cr_getC2Runtime?.();
    const info = activeInfo();
    if (!runtime || !info || runtime.running_layout?.name !== BATTLE_LAYOUT) {
      if (savedBeh.size || savedGlobals.size || savedAnims.size) restoreAll();
      lastModId = '';
      return;
    }
    if (info.id !== lastModId) {
      restoreAll();
      lastModId = info.id;
    }
    const { sprite, hitbox } = getPlayerObjects(runtime);
    if (!sprite || !info.profile.types?.includes(sprite.type?.name)) return;

    const ms = info.moveset;
    const combo = comboBonus(runtime, ms);

    // 1) Scale native Construct 2 Platform behavior stats non-compoundingly.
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
        const spd = (ms.speed || 1) * (1 + combo * 0.25);
        if (orig.maxspeed !== undefined) beh.maxspeed = orig.maxspeed * spd;
        if (orig.acc !== undefined) beh.acc = orig.acc * spd;
        if (orig.dec !== undefined) beh.dec = orig.dec * Math.max(1, spd * 0.92);
        if (orig.jumpstrength !== undefined) beh.jumpstrength = orig.jumpstrength * (ms.jump || 1);
        if (orig.g !== undefined) beh.g = orig.g * (ms.gravity || 1);
      }
    }

    // 2) Scale the game's REAL beam & ki sphere globals without compounding.
    const dmgBoost = 1 + combo;
    applyGlobalScale(runtime, 'Kamehameha_Dano', (ms.beamDmg || 1) * dmgBoost);
    applyGlobalScale(runtime, 'Kamehameha_Empurrar', ms.beamPush || 1);
    applyGlobalScale(runtime, 'EsferaDeKiGigante_Dano', (ms.sphereDmg || 1) * dmgBoost);

    // 3) Slightly crisp up the real fighter animation cadence.
    const anim = sprite.cur_animation;
    if (anim && typeof anim.speed === 'number' && anim.speed > 0) {
      if (!savedAnims.has(anim)) savedAnims.set(anim, anim.speed);
      anim.speed = savedAnims.get(anim) * (ms.animSpeed || 1);
    }

    updateBattleBadge(info, combo);
  }

  if (typeof setInterval === 'function') setInterval(tick, 110);

  window.ZLModMovesets = {
    MOVESETS,
    tick,
    restoreAll,
    getState: () => {
      const info = activeInfo();
      return {
        modId: info?.id || 'original',
        moveset: info?.moveset || null,
        savedBehaviors: savedBeh.size,
        savedGlobals: savedGlobals.size,
        savedAnims: savedAnims.size
      };
    }
  };
})();

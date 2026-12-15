/* Real-move custom moveset & Ultimate overdrive engine for ALL 45 Z Legends 3 fighters x 3 forms (135 forms).
   Finds the REAL active P1 sprite instance inside family t403, scales combat globals, movement/dash/air-float
   physics, and animation frame-data speed cleanly, and triggers the custom Ultimate cut-in flash on any
   real Ultimate, Beam, or Dramatic Finish animation. */
(() => {
  'use strict';

  const BATTLE_LAYOUT = 'Cena De Luta';
  const savedBeh = new WeakMap();
  const savedAnims = new WeakMap();
  const savedGlobals = new Map();
  let lastAnimName = '';
  let lastWasUlt = false;

  const MOVE_PATTERNS = [
    ['ultimate', /^(Ultimate|Dramatic|Destruct|Supernova|Spirit.?Bomb|Final.?Flash|Big.?Bang)/i],
    ['beam', /(Kamehameha|Galick|Beam|Laser|Makanko|Masenko|Tri.?Beam|Flash)/i],
    ['sphere', /(Esfera|Sphere|Ball|Nova|Planet|Death.?Ball)/i],
    ['special', /^(Special|Soco.*Especial|Tele|Vanish|Kaioken)/i],
    ['heavy', /(Heavy|Forte|Smash|Slam|Combo.*Final|Sword|Scythe|Slash)/i],
    ['dash', /(Dash|Rush|Zanzoken)/i],
    ['charge', /(Charge|Carreg|Aura|Ki_?Up)/i],
    ['light', /(Light|Soco|Punch|Attack|Combo|Kick|Chute|Jab)/i],
  ];

  function classifyMove(animName) {
    const s = String(animName || '');
    for (const [cat, re] of MOVE_PATTERNS) {
      if (re.test(s)) return cat;
    }
    return 'neutral';
  }

  function buildMovesetFromProfile(profile) {
    if (!profile || !profile.id || profile.id === 'original') return null;
    const spd = Number(profile.speed) || 1;
    const jmp = Number(profile.jump) || 1;
    const bdmg = Number(profile.beamDmg) || 1;
    const umult = Number(profile.ultMult) || 1.35;
    const formIdx = Number(profile.formIdx) || 1;
    const ultName = profile.ultName || 'OVERDRIVE FINALE';
    return {
      id: profile.id,
      title: profile.name || 'Modded Form',
      archetype: profile.archetype || `Form ${formIdx}`,
      summary: `${ultName} · ${spd.toFixed(2)}× speed · ${umult.toFixed(2)}× Ultimate power`,
      speed: spd,
      jump: jmp,
      beamDmg: bdmg,
      beamPush: 1.0 + (bdmg - 1) * 0.6,
      sphereDmg: bdmg * 1.04,
      ultimateMult: umult,
      comboCap: 0.40 + formIdx * 0.12,
      clashSpeed: 1.12 + formIdx * 0.08,
      airFloat: formIdx === 3 ? 0.88 : 0.94,
      dashBurst: 1.14 + formIdx * 0.06,
      animProfile: {
        neutral: 1.0,
        light: 1.06 + formIdx * 0.04,
        heavy: 1.04 + formIdx * 0.04,
        dash: 1.14 + formIdx * 0.04,
        charge: 1.22 + formIdx * 0.08,
        special: 1.08 + formIdx * 0.04,
        beam: 1.10 + formIdx * 0.05,
        sphere: 1.10 + formIdx * 0.05,
        ultimate: 1.12 + formIdx * 0.06,
      },
      signatures: [
        { key: 'O', label: ultName, category: 'ultimate', dmg: umult, push: 1.25 },
        { key: 'P', label: `${profile.name} Super`, category: 'special', dmg: bdmg, push: 1.15 },
        { key: 'U', label: 'Overdrive Rush', category: 'dash', dmg: 1.12, speed: 1.16 },
        { key: 'SPACE', label: 'Rapid Ki Surge', category: 'charge', speed: 1.25 },
      ],
    };
  }

  function applyGlobalScale(runtime, name, mult) {
    const vars = runtime?.all_global_vars;
    if (!Array.isArray(vars) || !Number.isFinite(mult)) return;
    const target = vars.find(v => v && v.name === name);
    if (!target || typeof target.data !== 'number' || !Number.isFinite(target.data) || target.data <= 0) return;
    if (!savedGlobals.has(name)) savedGlobals.set(name, target.data);
    target.data = savedGlobals.get(name) * mult;
  }

  function restoreGlobals(runtime) {
    const vars = runtime?.all_global_vars;
    if (!Array.isArray(vars)) return;
    for (const [name, val] of savedGlobals.entries()) {
      const target = vars.find(v => v && v.name === name);
      if (target) target.data = val;
    }
    savedGlobals.clear();
  }

  function getGlobalNum(runtime, name) {
    const vars = runtime?.all_global_vars;
    if (!Array.isArray(vars)) return 0;
    const target = vars.find(v => v && v.name === name);
    return target ? Number(target.data || 0) : 0;
  }

  function findPlayerInst(runtime, profile) {
    if (window.ZLFanSkins?.findPlayerInst) return window.ZLFanSkins.findPlayerInst(runtime, profile);
    const fam = runtime?.types_by_index?.find(t => t && t.name === 't403');
    if (!fam || !Array.isArray(fam.instances)) return null;
    return fam.instances.find(inst => inst?.type?.name && profile.types?.includes(inst.type.name)) || fam.instances[0] || null;
  }

  function tick() {
    const runtime = window.cr_getC2Runtime?.();
    if (!runtime || runtime.running_layout?.name !== BATTLE_LAYOUT) {
      lastWasUlt = false;
      lastAnimName = '';
      if (runtime && savedGlobals.size) restoreGlobals(runtime);
      return;
    }
    const status = window.ZLFanSkins?.status?.();
    const profile = status?.profile;
    if (!profile || profile.id === 'original') {
      lastWasUlt = false;
      if (savedGlobals.size) restoreGlobals(runtime);
      return;
    }
    const spriteInst = findPlayerInst(runtime, profile);
    if (!spriteInst || !profile.types?.includes(spriteInst.type?.name)) return;

    const ms = buildMovesetFromProfile(profile);
    if (!ms) return;

    const anim = spriteInst.cur_animation;
    const animName = anim?.name || '';
    const category = classifyMove(animName);
    const hits = getGlobalNum(runtime, 'ContadorDeHits');
    const inUlt = category === 'ultimate' || getGlobalNum(runtime, 'UltimateDoJogador') > 0 || getGlobalNum(runtime, 'INICIAR_DRAMATIC_FINISH') > 0;
    const inClash = getGlobalNum(runtime, 'DISPUTA_DE_SOCOS') > 0;
    const combo = Math.min(ms.comboCap, Math.max(0, hits * 0.02));

    if (inUlt && !lastWasUlt && profile.formIdx > 0 && window.ZLGameMod?.triggerUltimate) {
      window.ZLGameMod.triggerUltimate(profile);
    }
    lastWasUlt = inUlt;
    lastAnimName = animName;

    const hitbox = runtime.types_by_index?.find(t => t.name === 't384')?.instances?.[0];
    const behaviors = hitbox?.behavior_insts;
    if (Array.isArray(behaviors)) {
      const speedMult = category === 'dash' ? ms.speed * ms.dashBurst : ms.speed;
      const gravMult = category === 'light' || category === 'heavy' || category === 'special' ? ms.airFloat : 1;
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
        if (orig.maxspeed !== undefined) beh.maxspeed = orig.maxspeed * speedMult;
        if (orig.acc !== undefined) beh.acc = orig.acc * speedMult;
        if (orig.dec !== undefined) beh.dec = orig.dec * ms.speed;
        if (orig.jumpstrength !== undefined) beh.jumpstrength = orig.jumpstrength * ms.jump;
        if (orig.g !== undefined) beh.g = orig.g * gravMult;
      }
    }

    const ultBoost = inUlt ? ms.ultimateMult : 1;
    applyGlobalScale(runtime, 'Kamehameha_Dano', ms.beamDmg * ultBoost * (1 + combo));
    applyGlobalScale(runtime, 'Kamehameha_Empurrar', ms.beamPush);
    applyGlobalScale(runtime, 'EsferaDeKiGigante_Dano', ms.sphereDmg * ultBoost * (1 + combo));

    if (anim && typeof anim.speed === 'number' && Number.isFinite(anim.speed) && anim.speed > 0) {
      if (!savedAnims.has(anim)) savedAnims.set(anim, anim.speed);
      const cls = ms.animProfile[category] || 1;
      const clash = inClash ? ms.clashSpeed : 1;
      anim.speed = savedAnims.get(anim) * cls * clash;
    }
  }

  function getMoveList(modId) {
    const preset = window.ZLFanSkins?.PRESETS?.[modId];
    if (preset) return buildMovesetFromProfile(preset);
    const active = window.ZLFanSkins?.status?.()?.profile;
    if (active && active.id === modId) return buildMovesetFromProfile(active);
    return null;
  }

  if (typeof setInterval === 'function') setInterval(() => { try { tick(); } catch (_) {} }, 90);

  window.ZLModMovesets = {
    classifyMove,
    buildMovesetFromProfile,
    getMoveList,
    tick,
    lastAnim: () => lastAnimName,
  };
})();

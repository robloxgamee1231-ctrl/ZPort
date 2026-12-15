/* True custom movesets engine for ALL 45 Z Legends 3 fighters x 3 forms (135 modded movesets).
   Loads real C2 animations from mod-moves.json, maps each form to a distinct archetype passive
   (TIME-SKIP, HAKAI/SIPHON, AUTO-DODGE, TWIN SLASH, SUPER-ARMOR, FUSION OVERDRIVE), launches real
   C2 Special/Ultimate/Dramatic animations on [E] / [R] / [T] with cooldowns + custom VFX +
   archetype combat effects, triggers passive VFX on J/K/L/Q/U/P/O/SPACE, and renders a sleek
   clickable in-battle Move HUD (#zl-moves-hud). */
(() => {
  'use strict';

  const BATTLE_LAYOUT = 'Cena De Luta';
  const savedBeh = new WeakMap();
  const savedAnims = new WeakMap();
  const savedGlobals = new Map();
  let moveManifest = null;
  let manifestPromise = null;
  let lastAnimName = '';
  let lastWasUlt = false;
  let hudEl = null;
  let lastHudProfileId = '';
  let timeSkipTimer = 0;

  // Per-slot cooldown expiry timestamps (ms)
  const cooldowns = { E: 0, R: 0, T: 0 };
  const CD_MS = { E: 3000, R: 4500, T: 8000 };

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

  function cacheBust(url) {
    const v = typeof window !== 'undefined' ? window.ZLBuildId : '';
    if (!v) return url;
    return url + (url.includes('?') ? '&' : '?') + 'v=' + encodeURIComponent(String(v));
  }

  function loadMoveManifest() {
    if (manifestPromise) return manifestPromise;
    if (typeof fetch !== 'function') return Promise.resolve(null);
    manifestPromise = fetch(cacheBust('mod-moves.json'))
      .then(r => (r.ok ? r.json() : null))
      .then(json => { if (json && json.fighters) moveManifest = json; return json; })
      .catch(() => null);
    return manifestPromise;
  }

  function registerMoveManifest(data) {
    if (data && data.fighters) moveManifest = data;
    return !!moveManifest;
  }

  function classifyMove(animName) {
    const s = String(animName || '');
    for (const [cat, re] of MOVE_PATTERNS) {
      if (re.test(s)) return cat;
    }
    return 'neutral';
  }

  function detectArchetype(profile) {
    const hay = `${profile?.name || ''} ${profile?.archetype || ''} ${profile?.paletteMode || ''} ${profile?.ultName || ''}`.toLowerCase();
    if (/time|hitto|assassin|phantom|shadow|clock|eclipse/.test(hay)) {
      return { id: 'timeskip', label: 'TIME-SKIP', style: 'timeskip', desc: '[R] briefly freezes time & warps forward' };
    }
    if (/scythe|sword|excalibur|blade|slash|trunks|vegito|gogito/.test(hay)) {
      return { id: 'slash', label: 'TWIN SLASH', style: 'slash', desc: 'Twin energy slash arcs + rapid dash cancel' };
    }
    if (/counter|instinct|mui|omni|dodge/.test(hay)) {
      return { id: 'counter', label: 'AUTO-DODGE', style: 'counter', desc: '[R] vanish burst + glowing counter ring' };
    }
    if (/hakai|ego|drain|siphon|moro|destroy|bills|beerus|frieza|cooler|cell|buu/.test(hay)) {
      return { id: 'hakai', label: 'HAKAI SIPHON', style: 'hakai', desc: '[R] inward vortex + rapid Ki refill' };
    }
    if (/berserk|wrath|broly|jiren|juggernaut|crusher|max|titan|nappa/.test(hay)) {
      return { id: 'armor', label: 'SUPER-ARMOR', style: 'shock', desc: 'Heavy seismic shockwaves + peak Ultimate force' };
    }
    return { id: 'fusion', label: 'OVERDRIVE', style: 'shock', desc: 'Boosted beam speed, combo scaling & rush bursts' };
  }

  function cleanMoveLabel(animName, fallback) {
    if (!animName) return fallback;
    const stripped = String(animName)
      .replace(/^(Special|UltimateAttack|Ultimate|DramaticFinish)_?/i, '')
      .replace(/_?(Pt\d+|Start|Chao|Ar|Final|Acertou|Errou|Variacao\d+|\d+)$/gi, '')
      .replace(/_/g, ' ')
      .trim();
    const spaced = stripped.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/\s+/g, ' ').trim();
    return spaced.length >= 3 ? spaced.slice(0, 22) : fallback;
  }

  function pickRealAnims(typeName, profile) {
    const entry = moveManifest?.fighters?.[typeName];
    const cats = entry?.categories || {};
    const specials = (cats.specials || []).filter(n => !/(Errou|Pt2|Pt3|Pt4|Pt5|Final|Agachado|Aereo)$/i.test(n));
    const uniqueSpecials = specials.filter(n => !/^Special(_Pt1)?$/i.test(n));
    const ultList = (cats.ultimates || []).filter(n => !/(Pt2|Pt3|Pt4|Pt5|Pt6|Pt7|Pt8|Pt9|Pt10|Final)$/i.test(n));
    const sig1 = uniqueSpecials[0] || specials[0] || (cats.specials || [])[0] || '';
    const sig2 = uniqueSpecials.find(n => n !== sig1 && !n.startsWith(sig1.split('_')[0] + '_' + (sig1.split('_')[1] || ''))) ||
      uniqueSpecials[1] || specials[1] || sig1;
    const ult = ultList[0] || (cats.ultimates || [])[0] || sig2 || sig1 || '';
    return {
      sig1,
      sig2,
      ult,
      sig1Label: cleanMoveLabel(sig1, `${(profile?.name || 'Mod').split(' ')[0]} Rush`),
      sig2Label: cleanMoveLabel(sig2, `${detectArchetype(profile).label}`),
      ultLabel: profile?.ultName || cleanMoveLabel(ult, 'Overdrive Finale'),
    };
  }

  function buildMovesetFromProfile(profile) {
    if (!profile || !profile.id || profile.id === 'original') return null;
    const spd = Number(profile.speed) || 1;
    const jmp = Number(profile.jump) || 1;
    const bdmg = Number(profile.beamDmg) || 1;
    const umult = Number(profile.ultMult) || 1.35;
    const formIdx = Number(profile.formIdx) || 1;
    const arch = detectArchetype(profile);
    const picked = pickRealAnims(profile.type, profile);
    return {
      id: profile.id,
      title: profile.name || 'Modded Form',
      archetype: `${arch.label} · ${profile.archetype || `Form ${formIdx}`}`,
      passive: arch,
      summary: `${picked.ultLabel} · ${arch.desc}`,
      speed: spd,
      jump: jmp,
      beamDmg: bdmg,
      beamPush: 1.0 + (bdmg - 1) * 0.65,
      sphereDmg: bdmg * 1.06,
      ultimateMult: umult,
      comboCap: 0.42 + formIdx * 0.14,
      clashSpeed: 1.14 + formIdx * 0.08,
      airFloat: formIdx === 3 ? 0.87 : 0.93,
      dashBurst: 1.16 + formIdx * 0.06,
      animProfile: {
        neutral: 1.0,
        light: 1.08 + formIdx * 0.04,
        heavy: 1.06 + formIdx * 0.04,
        dash: 1.16 + formIdx * 0.04,
        charge: 1.24 + formIdx * 0.08,
        special: 1.10 + formIdx * 0.05,
        beam: 1.12 + formIdx * 0.05,
        sphere: 1.12 + formIdx * 0.05,
        ultimate: 1.14 + formIdx * 0.06,
      },
      realAnims: picked,
      signatures: [
        { key: 'E', label: picked.sig1Label, anim: picked.sig1, category: 'special', dmg: bdmg, push: 1.16 },
        { key: 'R', label: picked.sig2Label, anim: picked.sig2, category: 'special', dmg: bdmg * 1.08, push: 1.22 },
        { key: 'T', label: picked.ultLabel, anim: picked.ult, category: 'ultimate', dmg: umult, push: 1.32 },
        { key: 'SPACE', label: 'Rapid Ki Surge', category: 'charge', dmg: 1.0, speed: 1.26 },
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

  function playRealAnim(inst, animName) {
    if (!inst || !animName) return false;
    const setAnim = inst.type?.plugin?.acts?.SetAnim || window.cr?.plugins_?.Sprite?.prototype?.acts?.SetAnim;
    if (typeof setAnim === 'function') {
      try { setAnim.call(inst, animName, 1); return true; } catch (_) {}
    }
    if (Array.isArray(inst.type?.animations)) {
      const found = inst.type.animations.find(a => a && a.name === animName);
      if (found) {
        inst.cur_animation = found;
        inst.cur_frame = 0;
        inst.curFrame = found.frames?.[0] || inst.curFrame;
        if (inst.runtime) inst.runtime.redraw = true;
        return true;
      }
    }
    return false;
  }

  function nudgePlayerForward(runtime, profile, dist) {
    const hitbox = runtime?.types_by_index?.find(t => t.name === 't384')?.instances?.[0];
    const p1 = findPlayerInst(runtime, profile);
    const facing = (p1 && typeof p1.width === 'number' && p1.width < 0) ? -1 : 1;
    if (hitbox && typeof hitbox.x === 'number') {
      hitbox.x = Math.max(40, Math.min((runtime.running_layout?.width || 1708) - 40, hitbox.x + facing * dist));
      hitbox.set_bbox_changed?.();
    }
  }

  function triggerSignature(slot) {
    const key = String(slot || '').toUpperCase();
    if (!Object.prototype.hasOwnProperty.call(cooldowns, key)) return false;
    const runtime = window.cr_getC2Runtime?.();
    if (!runtime || runtime.running_layout?.name !== BATTLE_LAYOUT) return false;
    const profile = window.ZLFanSkins?.status?.()?.profile;
    if (!profile || profile.id === 'original' || !profile.formIdx) return false;
    if (getGlobalNum(runtime, 'INTRO_DOS_PERSONAGENS') === 1 || getGlobalNum(runtime, 'INTRO_DE_VITORIA_DOS_PERSONAGENS') === 1) return false;

    const now = Date.now();
    if (now < cooldowns[key]) return false;
    cooldowns[key] = now + CD_MS[key];

    const ms = buildMovesetFromProfile(profile);
    const p1 = findPlayerInst(runtime, profile);
    const arch = ms.passive;

    if (key === 'E') {
      if (p1 && ms.realAnims.sig1) playRealAnim(p1, ms.realAnims.sig1);
      nudgePlayerForward(runtime, profile, arch.id === 'slash' ? 68 : 48);
      applyGlobalScale(runtime, 'Kamehameha_Dano', ms.beamDmg * 1.15);
      applyGlobalScale(runtime, 'Kamehameha_Empurrar', ms.beamPush * 1.12);
      window.ZLModVFX?.trigger?.('special', profile, { style: arch.style, forward: true });
      window.ZLGameMod?.triggerFlash?.(profile.badge || '#6ef2ff');
    } else if (key === 'R') {
      if (p1 && ms.realAnims.sig2) playRealAnim(p1, ms.realAnims.sig2);
      if (arch.id === 'timeskip') {
        nudgePlayerForward(runtime, profile, 96);
        const oldScale = typeof runtime.timescale === 'number' ? runtime.timescale : 1;
        runtime.timescale = 0.28;
        if (timeSkipTimer) clearTimeout(timeSkipTimer);
        timeSkipTimer = setTimeout(() => {
          const rt = window.cr_getC2Runtime?.();
          if (rt && rt.running_layout?.name === BATTLE_LAYOUT && rt.timescale < 0.5) rt.timescale = oldScale || 1;
        }, 170);
      } else if (arch.id === 'counter') {
        nudgePlayerForward(runtime, profile, 84);
      } else if (arch.id === 'hakai') {
        if (p1 && Array.isArray(p1.instance_vars) && p1.type?.instvar_names) {
          p1.type.instvar_names.forEach((n, idx) => {
            if (typeof n === 'string' && /^(Energia|Ki)$/i.test(n) && typeof p1.instance_vars[idx] === 'number') {
              p1.instance_vars[idx] = Math.min(300, p1.instance_vars[idx] + 35);
            }
          });
        }
      } else {
        nudgePlayerForward(runtime, profile, 58);
      }
      applyGlobalScale(runtime, 'EsferaDeKiGigante_Dano', ms.sphereDmg * 1.18);
      window.ZLModVFX?.trigger?.('special', profile, { style: arch.style, forward: true });
      window.ZLGameMod?.triggerFlash?.(profile.badge || '#6ef2ff');
    } else if (key === 'T') {
      if (p1 && ms.realAnims.ult) playRealAnim(p1, ms.realAnims.ult);
      applyGlobalScale(runtime, 'Kamehameha_Dano', ms.beamDmg * ms.ultimateMult);
      applyGlobalScale(runtime, 'EsferaDeKiGigante_Dano', ms.sphereDmg * ms.ultimateMult);
      window.ZLModVFX?.trigger?.('ultimate', profile, { style: arch.style, forward: true });
      window.ZLGameMod?.triggerUltimate?.(profile, ms.realAnims.ultLabel);
    }
    updateHud(runtime, profile, ms);
    return true;
  }

  function ensureHudStyles() {
    if (typeof document === 'undefined' || !document.head || document.getElementById('zl-moves-hud-style')) return;
    const st = document.createElement('style');
    st.id = 'zl-moves-hud-style';
    st.textContent = `
      #zl-moves-hud {
        position: fixed; bottom: 8px; right: 10px; z-index: 7;
        display: flex; align-items: center; gap: 6px;
        font-family: system-ui, sans-serif; color: #f2f7ff;
      }
      #zl-moves-hud[hidden] { display: none; }
      .zl-mh-tag {
        padding: 4px 8px; border-radius: 7px; font-size: 9px; font-weight: 900; letter-spacing: .09em;
        background: rgba(10,18,32,0.88); border: 1px solid #6ef2ff; color: #6ef2ff; text-transform: uppercase;
        pointer-events: none;
      }
      .zl-mh-btn {
        position: relative; overflow: hidden; display: flex; align-items: center; gap: 5px;
        padding: 5px 9px; border-radius: 8px; border: 1px solid rgba(110,242,255,0.65);
        background: rgba(12,20,38,0.88); color: #fff; font: 700 10px system-ui, sans-serif;
        cursor: pointer; backdrop-filter: blur(4px); box-shadow: 0 3px 12px rgba(0,0,0,0.48);
      }
      .zl-mh-btn:hover { background: rgba(28,44,76,0.95); }
      .zl-mh-btn kbd {
        display: inline-flex; align-items: center; justify-content: center; min-width: 17px; height: 17px;
        border-radius: 4px; background: #1d3556; border: 1px solid #7ec6f2; font: 800 10px system-ui; color: #fff;
      }
      .zl-mh-btn.cooling { opacity: 0.6; }
      .zl-mh-cd {
        position: absolute; left: 0; bottom: 0; height: 3px; background: #6ef2ff; pointer-events: none;
      }
      @media(max-width:680px){ #zl-moves-hud { bottom: 34px; right: 6px; gap: 4px; } .zl-mh-tag { display: none; } .zl-mh-btn { padding: 4px 6px; font-size: 9px; } }
    `;
    document.head.appendChild(st);
  }

  function updateHud(runtime, profile, ms) {
    if (typeof document === 'undefined' || !document.createElement || !document.body) return;
    if (!runtime || runtime.running_layout?.name !== BATTLE_LAYOUT || !profile || !ms || !profile.formIdx) {
      if (hudEl) hudEl.hidden = true;
      return;
    }
    ensureHudStyles();
    if (!hudEl) {
      hudEl = document.createElement('div');
      hudEl.id = 'zl-moves-hud';
      document.body.appendChild(hudEl);
    }
    const now = Date.now();
    const accent = profile.badge || '#6ef2ff';
    if (lastHudProfileId !== profile.id || !hudEl.firstChild) {
      lastHudProfileId = profile.id;
      while (hudEl.firstChild) hudEl.removeChild(hudEl.firstChild);
      const tag = document.createElement('div');
      tag.className = 'zl-mh-tag';
      tag.textContent = ms.passive.label;
      tag.style.borderColor = accent;
      tag.style.color = accent;
      hudEl.appendChild(tag);

      for (const slot of ['E', 'R', 'T']) {
        const sig = ms.signatures.find(s => s.key === slot);
        if (!sig) continue;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'zl-mh-btn';
        btn.setAttribute('data-slot', slot);
        btn.style.borderColor = accent;
        const kbd = document.createElement('kbd'); kbd.textContent = slot;
        const lbl = document.createElement('span'); lbl.textContent = sig.label;
        const cd = document.createElement('div'); cd.className = 'zl-mh-cd'; cd.style.background = accent;
        btn.appendChild(kbd); btn.appendChild(lbl); btn.appendChild(cd);
        btn.addEventListener('click', e => { e.stopPropagation(); triggerSignature(slot); });
        hudEl.appendChild(btn);
      }
    }
    for (const btn of hudEl.querySelectorAll?.('.zl-mh-btn') || []) {
      const slot = btn.getAttribute('data-slot');
      const rem = Math.max(0, (cooldowns[slot] || 0) - now);
      const pct = rem > 0 ? Math.min(100, (rem / CD_MS[slot]) * 100) : 0;
      btn.classList?.toggle?.('cooling', rem > 0);
      const bar = btn.querySelector?.('.zl-mh-cd');
      if (bar?.style) bar.style.width = `${pct.toFixed(1)}%`;
    }
    hudEl.hidden = false;
  }

  function tick() {
    const runtime = window.cr_getC2Runtime?.();
    if (!runtime || runtime.running_layout?.name !== BATTLE_LAYOUT) {
      lastWasUlt = false;
      lastAnimName = '';
      if (hudEl) hudEl.hidden = true;
      if (runtime && savedGlobals.size) restoreGlobals(runtime);
      return;
    }
    const status = window.ZLFanSkins?.status?.();
    const profile = status?.profile;
    if (!profile || profile.id === 'original') {
      lastWasUlt = false;
      if (hudEl) hudEl.hidden = true;
      if (savedGlobals.size) restoreGlobals(runtime);
      return;
    }
    const spriteInst = findPlayerInst(runtime, profile);
    if (!spriteInst || !profile.types?.includes(spriteInst.type?.name)) {
      if (hudEl) hudEl.hidden = true;
      return;
    }

    const ms = buildMovesetFromProfile(profile);
    if (!ms) return;
    updateHud(runtime, profile, ms);

    const anim = spriteInst.cur_animation;
    const animName = anim?.name || '';
    const category = classifyMove(animName);
    const hits = getGlobalNum(runtime, 'ContadorDeHits');
    const inUlt = category === 'ultimate' || getGlobalNum(runtime, 'UltimateDoJogador') > 0 || getGlobalNum(runtime, 'INICIAR_DRAMATIC_FINISH') > 0;
    const inClash = getGlobalNum(runtime, 'DISPUTA_DE_SOCOS') > 0;
    const combo = Math.min(ms.comboCap, Math.max(0, hits * 0.02));

    if (inUlt && !lastWasUlt && profile.formIdx > 0) {
      window.ZLModVFX?.trigger?.('ultimate', profile, { style: ms.passive.style, forward: true });
      window.ZLGameMod?.triggerUltimate?.(profile, ms.realAnims.ultLabel);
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

  function onKeyDown(e) {
    if (e.repeat || e.ctrlKey || e.altKey || e.metaKey) return false;
    const runtime = window.cr_getC2Runtime?.();
    if (!runtime || runtime.running_layout?.name !== BATTLE_LAYOUT) return false;
    const profile = window.ZLFanSkins?.status?.()?.profile;
    if (!profile || profile.id === 'original' || !profile.formIdx) return false;

    if (e.code === 'KeyE') { e.preventDefault?.(); return triggerSignature('E'); }
    if (e.code === 'KeyR') { e.preventDefault?.(); return triggerSignature('R'); }
    if (e.code === 'KeyT') { e.preventDefault?.(); return triggerSignature('T'); }

    // Non-blocking passive VFX triggers matching standard fight controls
    const ms = buildMovesetFromProfile(profile);
    const style = ms?.passive?.style || 'shock';
    if (e.code === 'KeyJ' || e.code === 'KeyK') window.ZLModVFX?.trigger?.('light', profile, { style, forward: true });
    else if (e.code === 'KeyL') window.ZLModVFX?.trigger?.('heavy', profile, { style, forward: true });
    else if (e.code === 'KeyQ' || e.code === 'KeyU') window.ZLModVFX?.trigger?.('dash', profile, { style });
    else if (e.code === 'Space') window.ZLModVFX?.trigger?.('charge', profile, { style });
    else if (e.code === 'KeyP') window.ZLModVFX?.trigger?.('special', profile, { style, forward: true });
    else if (e.code === 'KeyO') window.ZLModVFX?.trigger?.('ultimate', profile, { style, forward: true });
    return false;
  }

  function getMoveList(modId) {
    const preset = window.ZLFanSkins?.PRESETS?.[modId];
    if (preset) return buildMovesetFromProfile(preset);
    const active = window.ZLFanSkins?.status?.()?.profile;
    if (active && active.id === modId) return buildMovesetFromProfile(active);
    return null;
  }

  if (typeof window.addEventListener === 'function') window.addEventListener('keydown', onKeyDown, true);
  loadMoveManifest();
  if (typeof setInterval === 'function') setInterval(() => { try { tick(); } catch (_) {} }, 90);

  window.ZLModMovesets = {
    classifyMove,
    detectArchetype,
    buildMovesetFromProfile,
    registerMoveManifest,
    loadMoveManifest,
    triggerSignature,
    handleKey: code => onKeyDown({ code, preventDefault() {} }),
    getMoveList,
    tick,
    lastAnim: () => lastAnimName,
  };
})();

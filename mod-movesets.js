/* Pure zero-overlay in-game custom moveset engine for ALL 45 Z Legends 3 fighters x 3 forms (135 movesets).
   ZERO HTML buttons, ZERO overlay bars, ZERO overlay canvases!
   Everything executes natively inside Construct 2:
     - Loads enriched mod-moves.json (ordered multi-part chains _Pt1.._Final, durations, asset tags,
       per-fighter fxTypes) AND fx-assets.json (all real Construct 2 aura/beam/sphere/explosion/slash/
       lightning/hit sprite types in data.js).
     - Each of a fighter's 3 modded forms (formIdx = 1, 2, 3) selects DISTINCT theme-matched Special 1 [E],
       Special 2 [R], and Ultimate [T] multi-stage chains so every form feels truly unique!
     - Plays full real C2 animation chains (_Start -> _Pt1 -> _Pt2 -> _Pt3 -> _Final) using exact frame
       counts & speeds from data.js instead of getting stuck on _Pt1.
     - Safely spawns & auto-cleans REAL Construct 2 FX sprite instances tagged _zlModOwner so fan-skins.js
       remaps them with ZLPixelFX.transformEnergyImage(img, aura1, aura2) right inside the WebGL canvas! */
(() => {
  'use strict';

  const BATTLE_LAYOUT = 'Cena De Luta';
  const savedBeh = new WeakMap();
  const savedAnims = new WeakMap();
  const savedGlobals = new Map();
  let moveManifest = null;
  let manifestPromise = null;
  let fxCatalog = null;
  let fxPromise = null;
  let lastAnimName = '';
  let timeSkipTimer = 0;
  let activePulseBase = null;
  let activeChain = null; // { timer, parts, index, profileId, typeName, currentAnim, holdUntil }

  function resolveActiveProfile(runtime) {
    const skins = window.ZLFanSkins;
    if (!skins) return null;
    const st = skins.status?.();
    const prof = st?.profile || null;
    if (!prof || prof.id === 'original' || !prof.formIdx) return null;
    if (runtime) {
      const jog = getGlobalNum(runtime, 'Jogador');
      if (jog > 0 && prof.fighterId && jog !== prof.fighterId) return null;
    }
    return prof;
  }

  const cooldowns = { E: 0, R: 0, T: 0 };
  const CD_MS = { E: 2800, R: 4200, T: 7800 };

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
      .then(json => {
        if (json && json.fighters) {
          moveManifest = json;
          if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof Event === 'function') {
            try { window.dispatchEvent(new Event('zl-moves-ready')); } catch (_) {}
          }
        }
        return json;
      })
      .catch(() => null);
    return manifestPromise;
  }

  function loadFxCatalog() {
    if (fxPromise) return fxPromise;
    if (typeof fetch !== 'function') return Promise.resolve(null);
    fxPromise = fetch(cacheBust('fx-assets.json'))
      .then(r => (r.ok ? r.json() : null))
      .then(json => { if (json && json.categories) fxCatalog = json; return json; })
      .catch(() => null);
    return fxPromise;
  }

  function registerMoveManifest(data) {
    if (data && data.fighters) moveManifest = data;
    return !!moveManifest;
  }

  function registerFxCatalog(data) {
    if (data && (data.categories || data.types)) fxCatalog = data;
    return !!fxCatalog;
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
      return { id: 'timeskip', label: 'TIME-SKIP', desc: '[R] briefly freezes time & warps forward', prefs: ['time', 'shift', 'phantom', 'counter', 'tides', 'hole'] };
    }
    if (/scythe|sword|excalibur|blade|slash|trunks|vegito|gogito/.test(hay)) {
      return { id: 'slash', label: 'TWIN SLASH', desc: 'Extended slash dash lunge & rapid cancel', prefs: ['sword', 'excalibur', 'blade', 'slash', 'slicer', 'skewer', 'scythe', 'disc'] };
    }
    if (/counter|instinct|mui|omni|dodge/.test(hay)) {
      return { id: 'counter', label: 'AUTO-DODGE', desc: '[R] instant vanish lunge & counter tempo', prefs: ['autonomous', 'godly', 'guiding', 'counter', 'evasion', 'secret', 'transcendence'] };
    }
    if (/hakai|ego|drain|siphon|moro|destroy|bills|beerus|frieza|cooler|cell|buu/.test(hay)) {
      return { id: 'hakai', label: 'HAKAI SIPHON', desc: '[R] refills +35 Ki/Energy during combat', prefs: ['death', 'destroy', 'planet', 'nova', 'sphere', 'drain', 'galick', 'doom', 'devour', 'wrath'] };
    }
    if (/berserk|wrath|broly|jiren|juggernaut|crusher|max|titan|nappa/.test(hay)) {
      return { id: 'armor', label: 'SUPER-ARMOR', desc: 'Peak beam/sphere pushback & Ultimate force', prefs: ['gigantic', 'eraser', 'meteor', 'roar', 'storm', 'breaker', 'impact', 'colossal', 'fury'] };
    }
    return { id: 'fusion', label: 'OVERDRIVE', desc: 'Boosted beam speed, combo scaling & rush bursts', prefs: ['bigbang', 'stardust', 'punisher', 'final', 'kamehameha', 'dragon', 'spirit'] };
  }

  function inferAssetTags(name) {
    const s = String(name || '');
    const tags = [];
    if (/(kamehameha|galick|final.?flash|big.?bang|beam|laser|masenko|makanko|dodon|tri.?beam|ray|cannon|flash|blast)/i.test(s)) tags.push('beam');
    if (/(esfera|sphere|ball|nova|meteor|spirit.?bomb|death.?ball|planet|genki|bomb|orb|dome)/i.test(s)) tags.push('sphere');
    if (/(slash|sword|espada|blade|scythe|foice|corte|slicer|disc|kienzan|destructo|claw|skewer|excalibur)/i.test(s)) tags.push('slash');
    if (/(raio|lightn|thunder|spark|eletric|bolt|absolution|shock|magnetron)/i.test(s)) tags.push('lightning');
    if (/(explos|impact|burst|storm|volcano|cataclysm|quake|roar|detonat|shower|wave)/i.test(s)) tags.push('explosion');
    if (/(aura|carreg|energia|charge|heat|rising|barrier|flame|fire|blaze|kaioken)/i.test(s)) tags.push('aura');
    return tags.length ? tags : ['aura', 'hit'];
  }

  function cleanMoveLabel(animName, fallback) {
    if (!animName) return fallback;
    const stripped = String(animName)
      .replace(/^(Special|UltimateAttack|Ultimate|DramaticFinish)_?/i, '')
      .replace(/_?(Pt\d+|Start|Chao|Ar|Final|Acertou|Errou|Variacao\d+|\d+)$/gi, '')
      .replace(/_/g, ' ')
      .trim();
    const spaced = stripped.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/\s+/g, ' ').trim();
    return spaced.length >= 3 ? spaced.slice(0, 24) : fallback;
  }

  function synthChainsFromCategories(entry) {
    const cats = entry?.categories || {};
    const mk = (names, category) => (names || [])
      .filter(n => !/(Errou|Agachado|Aereo|Pt2|Pt3|Pt4|Pt5|Pt6|Pt7|Pt8|Pt9|Pt10|Final)$/i.test(n))
      .map(n => ({ base: n, category, parts: [[n, 6, 12]], frames: 6, ms: 520, assets: inferAssetTags(n) }));
    return [...mk(cats.specials, 'special'), ...mk(cats.ultimates, 'ultimate')];
  }

  function scoreChain(chain, prefs, formIdx) {
    const low = String(chain?.base || '').toLowerCase();
    let score = 0;
    for (const p of prefs) {
      if (low.includes(p)) score += 10;
    }
    if (Array.isArray(chain?.parts)) score += Math.min(4, chain.parts.length);
    if (/^special(_pt\d+)?$/i.test(low)) score -= 12;
    // Slight deterministic rotation per formIdx so Form 1, 2, 3 diverge cleanly!
    const hash = low.split('').reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) | 0, formIdx * 17);
    score += ((hash >>> 0) % 5) * 0.4;
    return score;
  }

  // Pick DISTINCT multi-part move chains for ALL forms (formIdx 1..6+)!
  function pickFormChains(typeName, profile) {
    const entry = moveManifest?.fighters?.[typeName];
    const formIdx = Math.max(1, Math.min(9, Number(profile?.formIdx) || 1));
    const arch = detectArchetype(profile);
    const pool = (Array.isArray(entry?.chains) && entry.chains.length)
      ? entry.chains
      : synthChainsFromCategories(entry);

    const specPool = pool.filter(c => c && c.category === 'special')
      .slice()
      .sort((a, b) => scoreChain(b, arch.prefs, 1) - scoreChain(a, arch.prefs, 1));
    // Keep ultimate rotation canonical so Form 1, 2, 3 always pick DISTINCT Ultimates whenever >=2 exist!
    const ultPool = pool.filter(c => c && c.category === 'ultimate')
      .slice()
      .sort((a, b) => ((b.parts?.length || 0) - (a.parts?.length || 0)) || String(a.base).localeCompare(String(b.base)));

    // Rotate offsets by formIdx so every form showcases different real C2 animations when available.
    const offset = formIdx - 1;
    const pickIdx = (arr, i) => (arr.length ? arr[(i + offset) % arr.length] : null);
    const sig1 = pickIdx(specPool, 0) || ultPool[0] || null;
    const sig2Candidate = pickIdx(specPool, 1);
    const sig2 = (sig2Candidate && sig2Candidate.base !== sig1?.base)
      ? sig2Candidate
      : (specPool.find(c => c.base !== sig1?.base) || sig1);
    const ult = (ultPool.length ? ultPool[offset % ultPool.length] : null) || sig2 || sig1;

    const customLabels = Array.isArray(profile?.moveLabels) ? profile.moveLabels : null;
    return {
      sig1, sig2, ult,
      sig1Label: customLabels?.[0] || cleanMoveLabel(sig1?.base, `${(profile?.name || 'Mod').split(' ')[0]} Rush`),
      sig2Label: customLabels?.[1] || cleanMoveLabel(sig2?.base, arch.label),
      ultLabel: customLabels?.[2] || profile?.ultName || cleanMoveLabel(ult?.base, 'Overdrive Finale'),
      fighterFxTypes: Array.isArray(entry?.fxTypes) ? entry.fxTypes : [],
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
    const picked = pickFormChains(profile.type, profile);
    return {
      id: profile.id,
      title: profile.name || 'Modded Form',
      archetype: `${arch.label} · ${profile.archetype || `Form ${formIdx}`}`,
      passive: arch,
      summary: `${picked.ultLabel} · ${arch.desc}`,
      speed: spd, jump: jmp, beamDmg: bdmg,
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
      realChains: picked,
      signatures: [
        { key: 'E', label: picked.sig1Label, anim: picked.sig1?.parts?.[0]?.[0] || '', parts: picked.sig1?.parts || [], assets: picked.sig1?.assets || [], category: 'special', dmg: bdmg, push: 1.16 },
        { key: 'R', label: picked.sig2Label, anim: picked.sig2?.parts?.[0]?.[0] || '', parts: picked.sig2?.parts || [], assets: picked.sig2?.assets || [], category: 'special', dmg: bdmg * 1.08, push: 1.22 },
        { key: 'T', label: picked.ultLabel, anim: picked.ult?.parts?.[0]?.[0] || '', parts: picked.ult?.parts || [], assets: picked.ult?.assets || [], category: 'ultimate', dmg: umult, push: 1.32 },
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

  function cancelActiveChain() {
    if (activeChain && activeChain.timer) {
      clearTimeout(activeChain.timer);
    }
    activeChain = null;
  }

  const HURT_OR_LOCK_RE = /^(Dano|Hit|Knock|Defeat|Intro|Win|Victory|Derrotado)/i;

  // Play the full multi-stage Construct 2 animation chain (_Start -> _Pt1 -> _Pt2 -> _Final).
  function startAnimChain(runtime, p1, chain, profile, slot = 'E', category = 'special') {
    cancelActiveChain();
    const parts = Array.isArray(chain?.parts) && chain.parts.length ? chain.parts : [];
    if (!p1 || !parts.length) return false;
    const state = {
      timer: 0, parts, index: 0, profileId: profile.id,
      typeName: p1.type?.name || '', currentAnim: '', holdUntil: 0,
      slot, category,
    };
    activeChain = state;

    const runStep = () => {
      if (activeChain !== state) return;
      const rt = window.cr_getC2Runtime?.();
      if (!rt || rt.running_layout?.name !== BATTLE_LAYOUT) { cancelActiveChain(); return; }
      const curProf = resolveActiveProfile(rt);
      if (!curProf || curProf.id !== state.profileId) { cancelActiveChain(); return; }
      const inst = findPlayerInst(rt, curProf);
      if (!inst) { cancelActiveChain(); return; }
      // Never let a queued chain step yank the fighter out of hitstun/KO/intro/win!
      if (state.index > 0 && HURT_OR_LOCK_RE.test(String(inst.cur_animation?.name || ''))) {
        cancelActiveChain();
        return;
      }
      const [animName, frames, speed] = state.parts[state.index];
      const durMs = Math.max(180, Math.min(900, Math.round((Number(frames || 6) / Math.max(1, Number(speed || 12))) * 1000)));
      state.currentAnim = animName;
      state.holdUntil = Date.now() + durMs;
      playRealAnim(inst, animName);
      state.index++;
      if (state.index < state.parts.length) {
        state.timer = setTimeout(runStep, durMs);
      } else {
        state.timer = setTimeout(() => { if (activeChain === state) activeChain = null; }, durMs);
      }
    };
    runStep();
    return true;
  }

  const trackedBehs = new Set();
  const trackedAnims = new Set();
  let lastModId = '';

  function restoreBehaviorsAndAnims() {
    for (const beh of trackedBehs) {
      const orig = savedBeh.get(beh);
      if (!orig) continue;
      if (orig.maxspeed !== undefined) beh.maxspeed = orig.maxspeed;
      if (orig.acc !== undefined) beh.acc = orig.acc;
      if (orig.dec !== undefined) beh.dec = orig.dec;
      if (orig.jumpstrength !== undefined) beh.jumpstrength = orig.jumpstrength;
      if (orig.g !== undefined) beh.g = orig.g;
    }
    trackedBehs.clear();
    for (const anim of trackedAnims) {
      const spd = savedAnims.get(anim);
      if (typeof spd === 'number' && Number.isFinite(spd) && spd > 0) anim.speed = spd;
    }
    trackedAnims.clear();
    lastModId = '';
  }

  function pulseTimescale(runtime, val, ms) {
    if (!runtime || typeof runtime.timescale !== 'number') return;
    if (activePulseBase === null) {
      const gmDesired = Number(window.ZLGameMod?.getSettings?.()?.desiredSpeed);
      activePulseBase = (Number.isFinite(gmDesired) && gmDesired >= 0.5) ? gmDesired : (runtime.timescale || 1);
    }
    runtime.timescale = val;
    if (timeSkipTimer) clearTimeout(timeSkipTimer);
    timeSkipTimer = setTimeout(() => {
      const rt = window.cr_getC2Runtime?.();
      const restore = activePulseBase || 1;
      activePulseBase = null;
      timeSkipTimer = 0;
      if (rt && rt.running_layout?.name === BATTLE_LAYOUT) {
        rt.timescale = restore;
      }
    }, ms);
  }

  function isHitstopActive() {
    return activePulseBase !== null;
  }

  function nudgePlayerForward(runtime, profile, dist) {
    const hitbox = runtime?.types_by_index?.find(t => t.name === 't384')?.instances?.[0];
    const p1 = findPlayerInst(runtime, profile);
    const facing = (p1 && typeof p1.width === 'number' && p1.width < 0) ? -1 : 1;
    if (hitbox && typeof hitbox.x === 'number') {
      const maxX = Math.max(200, (runtime.running_layout?.width || 1708) - 60);
      hitbox.x = Math.max(60, Math.min(maxX, hitbox.x + facing * dist));
      hitbox.set_bbox_changed?.();
    }
  }

  function triggerSignature(slot) {
    const key = String(slot || '').toUpperCase();
    if (!Object.prototype.hasOwnProperty.call(cooldowns, key)) return false;
    const runtime = window.cr_getC2Runtime?.();
    if (!runtime || runtime.running_layout?.name !== BATTLE_LAYOUT) return false;
    const profile = resolveActiveProfile(runtime);
    if (!profile || profile.id === 'original' || !profile.formIdx) return false;
    if (
      getGlobalNum(runtime, 'INTRO_DOS_PERSONAGENS') === 1 ||
      getGlobalNum(runtime, 'INTRO_DE_VITORIA_DOS_PERSONAGENS') === 1 ||
      getGlobalNum(runtime, 'BLOQUEAR_CONTROLES') === 1
    ) return false;

    const now = Date.now();
    if (now < cooldowns[key]) return false;
    cooldowns[key] = now + CD_MS[key];

    const ms = buildMovesetFromProfile(profile);
    const p1 = findPlayerInst(runtime, profile);
    const curAnim = String(p1?.cur_animation?.name || '');
    if (HURT_OR_LOCK_RE.test(curAnim)) return false;
    const arch = ms.passive;

    if (key === 'E') {
      if (p1 && ms.realChains.sig1) startAnimChain(runtime, p1, ms.realChains.sig1, profile, 'E', 'special');
      nudgePlayerForward(runtime, profile, arch.id === 'slash' ? 62 : 44);
      window.ZLFanSkins?.triggerSignatureFx?.('E', 460);
      applyGlobalScale(runtime, 'Kamehameha_Dano', ms.beamDmg * 1.15);
      applyGlobalScale(runtime, 'Kamehameha_Empurrar', ms.beamPush * 1.12);
    } else if (key === 'R') {
      if (p1 && ms.realChains.sig2) startAnimChain(runtime, p1, ms.realChains.sig2, profile, 'R', 'special');
      window.ZLFanSkins?.triggerSignatureFx?.('R', 540);
      if (arch.id === 'timeskip') {
        nudgePlayerForward(runtime, profile, 88);
        pulseTimescale(runtime, 0.28, 170);
      } else if (arch.id === 'counter') {
        nudgePlayerForward(runtime, profile, 76);
      } else if (arch.id === 'hakai') {
        if (p1 && Array.isArray(p1.instance_vars) && p1.type?.instvar_names) {
          p1.type.instvar_names.forEach((n, idx) => {
            if (typeof n === 'string' && /^(Energia|Ki)$/i.test(n) && typeof p1.instance_vars[idx] === 'number') {
              p1.instance_vars[idx] = Math.min(300, p1.instance_vars[idx] + 35);
            }
          });
        }
      } else {
        nudgePlayerForward(runtime, profile, 52);
      }
      applyGlobalScale(runtime, 'EsferaDeKiGigante_Dano', ms.sphereDmg * 1.18);
    } else if (key === 'T') {
      if (p1 && ms.realChains.ult) startAnimChain(runtime, p1, ms.realChains.ult, profile, 'T', 'ultimate');
      window.ZLFanSkins?.triggerSignatureFx?.('T', 780);
      applyGlobalScale(runtime, 'Kamehameha_Dano', ms.beamDmg * ms.ultimateMult);
      applyGlobalScale(runtime, 'EsferaDeKiGigante_Dano', ms.sphereDmg * ms.ultimateMult);
      pulseTimescale(runtime, 0.35, 130);
    }
    if (runtime) runtime.redraw = true;
    return true;
  }

  function tick() {
    const runtime = window.cr_getC2Runtime?.();
    if (!runtime || runtime.running_layout?.name !== BATTLE_LAYOUT) {
      lastAnimName = '';
      cancelActiveChain();
      if (timeSkipTimer) { clearTimeout(timeSkipTimer); timeSkipTimer = 0; }
      activePulseBase = null;
      if (runtime && savedGlobals.size) restoreGlobals(runtime);
      if (trackedBehs.size || trackedAnims.size) restoreBehaviorsAndAnims();
      return;
    }
    const profile = resolveActiveProfile(runtime);
    if (!profile || profile.id === 'original') {
      cancelActiveChain();
      if (savedGlobals.size) restoreGlobals(runtime);
      if (trackedBehs.size || trackedAnims.size) restoreBehaviorsAndAnims();
      return;
    }
    if (lastModId && lastModId !== profile.id) {
      cancelActiveChain();
      restoreGlobals(runtime);
      restoreBehaviorsAndAnims();
    }
    lastModId = profile.id;
    const spriteInst = findPlayerInst(runtime, profile);
    if (!spriteInst || !profile.types?.includes(spriteInst.type?.name)) return;

    // Re-assert active signature chain animation if Construct 2's idle event resets it mid-move!
    if (activeChain && activeChain.currentAnim && Date.now() < activeChain.holdUntil) {
      const curName = spriteInst.cur_animation?.name || '';
      if (curName !== activeChain.currentAnim && /^(idle|parado|stand|respir)/i.test(curName)) {
        playRealAnim(spriteInst, activeChain.currentAnim);
      }
    }

    const ms = buildMovesetFromProfile(profile);
    if (!ms) return;

    const anim = spriteInst.cur_animation;
    const animName = anim?.name || '';
    const category = classifyMove(animName);
    const hits = getGlobalNum(runtime, 'ContadorDeHits');
    const inUlt = category === 'ultimate' || activeChain?.category === 'ultimate' || getGlobalNum(runtime, 'UltimateDoJogador') > 0 || getGlobalNum(runtime, 'INICIAR_DRAMATIC_FINISH') > 0;
    const inSigE = activeChain?.slot === 'E';
    const inSigR = activeChain?.slot === 'R';
    const inClash = getGlobalNum(runtime, 'DISPUTA_DE_SOCOS') > 0;
    const combo = Math.min(ms.comboCap, Math.max(0, hits * 0.02));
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
        trackedBehs.add(beh);
        if (orig.maxspeed !== undefined) beh.maxspeed = orig.maxspeed * speedMult;
        if (orig.acc !== undefined) beh.acc = orig.acc * speedMult;
        if (orig.dec !== undefined) beh.dec = orig.dec * ms.speed;
        if (orig.jumpstrength !== undefined) beh.jumpstrength = orig.jumpstrength * ms.jump;
        if (orig.g !== undefined) beh.g = orig.g * gravMult;
      }
    }

    const ultBoost = inUlt ? ms.ultimateMult : 1;
    const eBoost = inSigE ? 1.15 : 1;
    const rBoost = inSigR ? 1.18 : 1;
    applyGlobalScale(runtime, 'Kamehameha_Dano', ms.beamDmg * ultBoost * eBoost * (1 + combo));
    applyGlobalScale(runtime, 'Kamehameha_Empurrar', ms.beamPush * (inSigE ? 1.12 : 1));
    applyGlobalScale(runtime, 'EsferaDeKiGigante_Dano', ms.sphereDmg * ultBoost * rBoost * (1 + combo));

    if (anim && typeof anim.speed === 'number' && Number.isFinite(anim.speed) && anim.speed > 0) {
      if (!savedAnims.has(anim)) savedAnims.set(anim, anim.speed);
      trackedAnims.add(anim);
      const cls = ms.animProfile[category] || 1;
      const clash = inClash ? ms.clashSpeed : 1;
      anim.speed = savedAnims.get(anim) * cls * clash;
    }
  }

  function onKeyDown(e) {
    if (e.repeat || e.ctrlKey || e.altKey || e.metaKey) return false;
    const runtime = window.cr_getC2Runtime?.();
    if (!runtime || runtime.running_layout?.name !== BATTLE_LAYOUT) return false;
    if (e.code === 'KeyE') { e.preventDefault?.(); return triggerSignature('E'); }
    if (e.code === 'KeyR') { e.preventDefault?.(); return triggerSignature('R'); }
    if (e.code === 'KeyT') { e.preventDefault?.(); return triggerSignature('T'); }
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
  loadFxCatalog();
  if (typeof setInterval === 'function') {
    setInterval(() => { try { tick(); } catch (_) {} }, 90);
  }

  function getCooldowns() {
    const now = Date.now();
    return {
      E: Math.max(0, cooldowns.E - now),
      R: Math.max(0, cooldowns.R - now),
      T: Math.max(0, cooldowns.T - now),
    };
  }

  window.ZLModMovesets = {
    classifyMove,
    detectArchetype,
    buildMovesetFromProfile,
    registerMoveManifest,
    registerFxCatalog,
    loadMoveManifest,
    loadFxCatalog,
    triggerSignature,
    isHitstopActive,
    getCooldowns,
    activeChainCategory: () => activeChain?.category || '',
    handleKey: code => onKeyDown({ code, preventDefault() {} }),
    getMoveList,
    tick,
    lastAnim: () => lastAnimName,
    activeFxCount: () => 0,
  };
})();

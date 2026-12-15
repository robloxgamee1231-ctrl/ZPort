/* Whole-game Overdrive & Game Modes controller for Z Legends 3: NDX Overdrive Edition.
   Exposes live controls straight into Construct 2's real layouts & globals:
     - Layout/Mode jumps: Menu Inicial, Nova Selecao De Personagens, Torneio, Loja, Hud Config
     - Team Battles: Quantidade_De_Jogadores x Quantidade_De_Inimigos (1v1, 2v2, 3v3, 1v3, 3v1)
     - CPU Difficulty (DIFICULDADE 1..5), Game Speed (runtime.timescale), Stage Atmosphere lighting
     - Training/Overdrive toggles: Infinite Ki (EnergiaSempreCheio_Treino), CPU Guard (DefesaDoInimigo_Treino)
     - Shop Coins (999,999 QUANTIDADE_DE_MOEDAS) & Battle Points (9,999 PONTOS_DE_LUTA)
     - Title emblem, Ultimate Cut-In Flash with modded portrait + custom move name + "Made and ported by ndx". */
(() => {
  'use strict';

  const MENU_LAYOUT = 'Menu Inicial';
  const BATTLE_LAYOUT = 'Cena De Luta';
  const SELECT_LAYOUT = 'Nova Selecao De Personagens';
  const VALID_LAYOUTS = new Set([MENU_LAYOUT, SELECT_LAYOUT, 'Torneio', 'Loja', 'Hud Config']);
  const STAGE_FILTERS = {
    normal: '',
    hyper: 'contrast(1.12) saturate(1.22) brightness(1.04)',
    tournament: 'contrast(1.10) sepia(0.18) saturate(1.28) brightness(1.03)',
    void: 'contrast(1.22) brightness(0.84) saturate(1.30)',
  };

  let stageMode = 'normal';
  let desiredSpeed = 1.0;
  let infiniteKi = false;
  let cpuGuard = false;
  let titleEl = null;
  let ultEl = null;
  let ultTimer = 0;
  let lastUltAt = 0;
  let lastDramatic = 0;
  let lastUltimateVar = 0;
  let lastComboMilestone = 0;
  let flashEl = null;

  function cacheBust(url) {
    const v = typeof window !== 'undefined' ? window.ZLBuildId : '';
    if (!v) return url;
    return url + (url.includes('?') ? '&' : '?') + 'v=' + encodeURIComponent(String(v));
  }

  function getGlobalObj(runtime, name) {
    const vars = runtime?.all_global_vars;
    if (!Array.isArray(vars)) return null;
    return vars.find(v => v && v.name === name) || null;
  }

  function setGlobal(runtime, name, val) {
    const hit = getGlobalObj(runtime, name);
    if (!hit) return false;
    hit.data = val;
    return true;
  }

  function getGlobal(runtime, name) {
    const hit = getGlobalObj(runtime, name);
    return hit ? Number(hit.data || 0) : 0;
  }

  function goToLayout(name) {
    if (!VALID_LAYOUTS.has(name)) return false;
    const runtime = window.cr_getC2Runtime?.();
    if (!runtime || !runtime.layouts) return false;
    const target = runtime.layouts[name];
    if (!target) return false;
    runtime.changelayout = target;
    return true;
  }

  function setTeamSize(players, enemies) {
    const p = Math.max(1, Math.min(3, Math.round(Number(players) || 1)));
    const e = Math.max(1, Math.min(3, Math.round(Number(enemies) || 1)));
    const runtime = window.cr_getC2Runtime?.();
    if (runtime) {
      setGlobal(runtime, 'Quantidade_De_Jogadores', p);
      setGlobal(runtime, 'Quantidade_De_Inimigos', e);
    }
    try { localStorage.setItem('ZLegendsTeam', `${p}v${e}`); } catch (_) {}
    return { players: p, enemies: e };
  }

  function setDifficulty(level) {
    const d = Math.max(1, Math.min(5, Math.round(Number(level) || 2)));
    const runtime = window.cr_getC2Runtime?.();
    if (runtime) setGlobal(runtime, 'DIFICULDADE', d);
    try { localStorage.setItem('ZLegendsDiff', String(d)); } catch (_) {}
    return d;
  }

  function setGameSpeed(mult) {
    const s = Math.max(0.5, Math.min(1.75, Number(mult) || 1.0));
    desiredSpeed = s;
    const runtime = window.cr_getC2Runtime?.();
    if (runtime && runtime.running_layout?.name === BATTLE_LAYOUT) runtime.timescale = s;
    try { localStorage.setItem('ZLegendsSpeed', String(s)); } catch (_) {}
    return s;
  }

  function setInfiniteKi(on) {
    infiniteKi = !!on;
    try { localStorage.setItem('ZLegendsInfKi', infiniteKi ? '1' : '0'); } catch (_) {}
    return infiniteKi;
  }

  function setCpuGuard(on) {
    cpuGuard = !!on;
    try { localStorage.setItem('ZLegendsCpuGuard', cpuGuard ? '1' : '0'); } catch (_) {}
    return cpuGuard;
  }

  function grantMaxCoins() {
    const runtime = window.cr_getC2Runtime?.();
    if (!runtime) return false;
    const c = getGlobalObj(runtime, 'QUANTIDADE_DE_MOEDAS');
    const p = getGlobalObj(runtime, 'PONTOS_DE_LUTA');
    if (c && Number(c.data || 0) < 999999) c.data = 999999;
    if (p && Number(p.data || 0) < 9999) p.data = 9999;
    return true;
  }

  function applyStageMode(mode) {
    stageMode = Object.prototype.hasOwnProperty.call(STAGE_FILTERS, mode) ? mode : 'normal';
    try { localStorage.setItem('ZLegendsStageMode', stageMode); } catch (_) {}
    if (typeof document === 'undefined') return stageMode;
    const wrap = document.getElementById('c2canvasdiv');
    if (wrap) wrap.style.filter = STAGE_FILTERS[stageMode] || '';
    return stageMode;
  }

  function ensureStyles() {
    if (typeof document === 'undefined' || !document.head || document.getElementById('zl-mod-styles')) return;
    const st = document.createElement('style');
    st.id = 'zl-mod-styles';
    st.textContent = `
      @keyframes zlUltSlide {
        0% { transform: translate(-110%, -50%) skewX(-10deg); opacity: 0; }
        14% { transform: translate(-50%, -50%) skewX(-10deg); opacity: 1; }
        78% { transform: translate(-48%, -50%) skewX(-10deg); opacity: 1; }
        100% { transform: translate(18%, -50%) skewX(-10deg); opacity: 0; }
      }
      @keyframes zlEdgeFlash { 0% { opacity: 0.58; } 100% { opacity: 0; } }
      #zl-title-banner {
        position: fixed; top: 10px; left: 50%; transform: translateX(-50%); z-index: 6;
        pointer-events: none; text-align: center;
        background: linear-gradient(90deg, rgba(8,14,28,0.90), rgba(24,18,52,0.94), rgba(8,14,28,0.90));
        border: 1px solid rgba(110,242,255,0.62); border-radius: 999px;
        padding: 5px 18px; box-shadow: 0 6px 24px rgba(0,0,0,0.55), 0 0 18px rgba(110,242,255,0.22);
        font-family: system-ui, sans-serif; color: #f2f7ff; white-space: nowrap;
      }
      #zl-title-banner strong { letter-spacing: .10em; font-size: 12px; color: #6ef2ff; }
      #zl-title-banner span { font-size: 10px; color: #d8e8ff; margin-left: 8px; opacity: .94; }
      #zl-ult-cutin {
        position: fixed; top: 30%; left: 50%; z-index: 12; pointer-events: none;
        display: flex; align-items: center; gap: 14px; padding: 10px 26px 10px 14px;
        min-width: 310px; max-width: 88vw; border-radius: 10px;
        background: linear-gradient(100deg, rgba(6,10,22,0.94), rgba(26,20,48,0.90) 65%, rgba(6,10,22,0.75));
        border-top: 3px solid #6ef2ff; border-bottom: 3px solid #6ef2ff;
        box-shadow: 0 10px 42px rgba(0,0,0,0.72), 0 0 36px rgba(110,242,255,0.38);
        font-family: system-ui, sans-serif; color: #fff;
      }
      #zl-ult-cutin.play { animation: zlUltSlide 1.65s cubic-bezier(.16,.84,.24,1) forwards; }
      #zl-ult-cutin img {
        width: 56px; height: 78px; image-rendering: pixelated; border-radius: 6px;
        border: 2px solid #fff; flex: none; background: #0c1222;
      }
      #zl-ult-cutin .zl-u-kicker { font-size: 10px; font-weight: 800; letter-spacing: .14em; text-transform: uppercase; opacity: .9; }
      #zl-ult-cutin .zl-u-move { font-size: 19px; font-weight: 900; letter-spacing: .04em; line-height: 1.08; text-transform: uppercase; text-shadow: 0 2px 10px rgba(0,0,0,0.75); }
      #zl-ult-cutin .zl-u-sub { font-size: 10px; font-weight: 700; opacity: .88; margin-top: 3px; letter-spacing: .06em; }
      #zl-screen-flash { position: fixed; inset: 0; z-index: 11; pointer-events: none; opacity: 0; }
      #zl-screen-flash.play { animation: zlEdgeFlash 0.42s ease-out forwards; }
      @media(max-width:600px){
        #zl-title-banner { font-size: 10px; padding: 4px 12px; }
        #zl-ult-cutin .zl-u-move { font-size: 14px; }
        #zl-ult-cutin img { width: 42px; height: 58px; }
      }
    `;
    document.head.appendChild(st);
  }

  function triggerFlash(color) {
    if (typeof document === 'undefined' || !document.body) return;
    ensureStyles();
    if (!flashEl) {
      flashEl = document.createElement('div');
      flashEl.id = 'zl-screen-flash';
      document.body.appendChild(flashEl);
    }
    flashEl.style.background = `radial-gradient(circle, transparent 38%, ${color || 'rgba(110,242,255,0.65)'} 100%)`;
    flashEl.classList.remove('play');
    void flashEl.offsetWidth;
    flashEl.classList.add('play');
  }

  function triggerUltimate(profile, overrideLabel) {
    if (!profile || typeof document === 'undefined' || !document.body) return false;
    const now = Date.now();
    if (now - lastUltAt < 1800) return false;
    lastUltAt = now;
    ensureStyles();
    if (!ultEl) {
      ultEl = document.createElement('div');
      ultEl.id = 'zl-ult-cutin';
      document.body.appendChild(ultEl);
    }
    const accent = profile.badge || '#6ef2ff';
    while (ultEl.firstChild) ultEl.removeChild(ultEl.firstChild);
    if (profile.fighterId && profile.formIdx > 0) {
      const img = document.createElement('img');
      img.src = cacheBust(`mod-portraits/${profile.fighterId}-${profile.formIdx}.png`);
      img.alt = profile.name || 'Modded Fighter';
      img.style.borderColor = accent;
      ultEl.appendChild(img);
    }
    const txt = document.createElement('div');
    const kicker = document.createElement('div');
    kicker.className = 'zl-u-kicker'; kicker.style.color = accent;
    kicker.textContent = `${profile.name || 'OVERDRIVE'} · ULTIMATE`;
    const move = document.createElement('div');
    move.className = 'zl-u-move'; move.textContent = overrideLabel || profile.ultName || 'OVERDRIVE FINALE';
    const sub = document.createElement('div');
    sub.className = 'zl-u-sub'; sub.textContent = 'Made and ported by ndx';
    txt.appendChild(kicker); txt.appendChild(move); txt.appendChild(sub);
    ultEl.appendChild(txt);
    ultEl.style.borderColor = accent;
    ultEl.style.boxShadow = `0 10px 42px rgba(0,0,0,0.72), 0 0 36px ${accent}66`;
    ultEl.hidden = false;
    ultEl.classList.remove('play');
    void ultEl.offsetWidth;
    ultEl.classList.add('play');
    triggerFlash(accent);
    if (ultTimer) clearTimeout(ultTimer);
    ultTimer = setTimeout(() => { if (ultEl) ultEl.hidden = true; }, 1700);
    return true;
  }

  function updateTitleBanner(show) {
    if (typeof document === 'undefined' || !document.body) return;
    if (!show) { if (titleEl) titleEl.hidden = true; return; }
    ensureStyles();
    if (!titleEl) {
      titleEl = document.createElement('div');
      titleEl.id = 'zl-title-banner';
      const strong = document.createElement('strong');
      strong.textContent = 'Z LEGENDS 3 · NDX OVERDRIVE';
      const sub = document.createElement('span');
      sub.textContent = 'All Modes · 45×3 Real-Art Forms · Made and ported by ndx';
      titleEl.appendChild(strong); titleEl.appendChild(sub);
      document.body.appendChild(titleEl);
    }
    titleEl.hidden = false;
  }

  function applyPersistentFlags(runtime, layoutName) {
    if (layoutName === MENU_LAYOUT || layoutName === 'Loja') grantMaxCoins();
    if (layoutName === BATTLE_LAYOUT) {
      const inIntro = getGlobal(runtime, 'INTRO_DOS_PERSONAGENS') === 1;
      const inWin = getGlobal(runtime, 'INTRO_DE_VITORIA_DOS_PERSONAGENS') === 1;
      if (desiredSpeed !== 1.0 && !inIntro && !inWin && typeof runtime.timescale === 'number') {
        runtime.timescale = desiredSpeed;
      }
      if (infiniteKi) {
        const kiVar = getGlobalObj(runtime, 'EnergiaSempreCheio_Treino');
        if (kiVar) kiVar.data = 1;
        // Also gently keep any instance var named Ki/Energia topped up if player uses training-style Infinite Ki!
        const p1 = window.ZLFanSkins?.findPlayerInst?.(runtime, window.ZLFanSkins?.status?.()?.profile);
        if (p1 && Array.isArray(p1.instance_vars) && p1.type?.instvar_names) {
          p1.type.instvar_names.forEach((n, idx) => {
            if (typeof n === 'string' && /^(Energia|Ki)$/i.test(n) && typeof p1.instance_vars[idx] === 'number') {
              p1.instance_vars[idx] = Math.max(p1.instance_vars[idx], 100);
            }
          });
        }
      }
      if (cpuGuard) {
        const guardVar = getGlobalObj(runtime, 'DefesaDoInimigo_Treino');
        if (guardVar) guardVar.data = 1;
      }
    }
  }

  function tick() {
    const runtime = window.cr_getC2Runtime?.();
    if (!runtime || !runtime.running_layout) return;
    const layoutName = runtime.running_layout.name;
    updateTitleBanner(layoutName === MENU_LAYOUT);
    applyPersistentFlags(runtime, layoutName);

    if (layoutName !== BATTLE_LAYOUT) {
      lastDramatic = 0; lastUltimateVar = 0; lastComboMilestone = 0;
      return;
    }
    const profile = window.ZLFanSkins?.status?.()?.profile;
    const ult = getGlobal(runtime, 'UltimateDoJogador');
    const dramatic = getGlobal(runtime, 'INICIAR_DRAMATIC_FINISH');
    const hits = getGlobal(runtime, 'ContadorDeHits');

    if (ult > 0 && lastUltimateVar <= 0 && profile && profile.formIdx > 0) triggerUltimate(profile);
    if (dramatic > 0 && lastDramatic <= 0) {
      if (profile && profile.formIdx > 0) triggerUltimate(profile, `DRAMATIC FINISH — ${profile.ultName || profile.name}`);
      else triggerFlash('rgba(255,224,92,0.75)');
    }
    if (hits >= 15 && Math.floor(hits / 15) > lastComboMilestone) {
      lastComboMilestone = Math.floor(hits / 15);
      triggerFlash(profile?.badge || 'rgba(110,242,255,0.55)');
    } else if (hits === 0) {
      lastComboMilestone = 0;
    }
    lastUltimateVar = ult; lastDramatic = dramatic;
  }

  try {
    const savedStage = localStorage.getItem('ZLegendsStageMode');
    if (savedStage) applyStageMode(savedStage);
    const savedSpeed = Number(localStorage.getItem('ZLegendsSpeed') || '1');
    if (Number.isFinite(savedSpeed) && savedSpeed >= 0.5 && savedSpeed <= 1.75) desiredSpeed = savedSpeed;
    infiniteKi = localStorage.getItem('ZLegendsInfKi') === '1';
    cpuGuard = localStorage.getItem('ZLegendsCpuGuard') === '1';
  } catch (_) {}

  if (typeof setInterval === 'function') setInterval(() => { try { tick(); } catch (_) {} }, 120);

  window.ZLGameMod = {
    VALID_LAYOUTS: Array.from(VALID_LAYOUTS),
    STAGE_FILTERS,
    goToLayout,
    setTeamSize,
    setDifficulty,
    setGameSpeed,
    setInfiniteKi,
    setCpuGuard,
    grantMaxCoins,
    setStageMode: applyStageMode,
    getStageMode: () => stageMode,
    getSettings: () => ({ stageMode, desiredSpeed, infiniteKi, cpuGuard }),
    triggerUltimate,
    triggerFlash,
    tick,
  };
})();

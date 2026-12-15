/* DBZ Arcade Mod Hub ([M]): Fighter Encyclopedia (all 15 modded fighters with portraits, emblems & stat bars),
   Interactive Controls/Audio Soundboard, Training Lab Controls & Match History, and Live Diagnostics + One-Click Repair.
   Strictly hidden by default until opened with [M] or the sidebar button so it never covers menus or gameplay. */
(() => {
  'use strict';
  const KEYBINDS_KEY = 'ZLegendsKeybinds';
  const DEFAULT_KEYBINDS = {
    overdrive: 'KeyF',
    vanishDash: 'KeyR',
    ultimate: 'KeyE',
    replayIntro: 'KeyT',
    victoryPose: 'KeyV',
    trainingHud: 'KeyB',
    hitboxes: 'KeyH',
    modHub: 'KeyM'
  };

  const FIGHTER_CARDS = [
    { id: 'gogito', name: 'GOGITO', base: 'Gogeta Blue / Vegito Blue', badge: '#6ef2ff', secondary: '#ffd24d', role: 'Fusion Hybrid', passive: 'Live Gogeta↔Vegito base swap on Overdrive & Ultimate climax', intro: 'FUSION BORN', ult: 'STARDUST FINAL KAMEHAMEHA', stats: { spd: 96, jmp: 88, dmg: 92, push: 94, combo: 90, ult: 100 } },
    { id: 'lol', name: 'Lol', base: 'Vegito Blue', badge: '#c06bff', secondary: '#8f5cff', role: 'Balanced Rushdown', passive: 'Violet Potara combo cadence & clean neutral speed', intro: 'VIOLET POTARA', ult: 'FINAL VIOLET SWORD', stats: { spd: 76, jmp: 70, dmg: 76, push: 74, combo: 70, ult: 80 } },
    { id: 'ndx', name: 'Ndx', base: 'Gogeta Blue', badge: '#b474ff', secondary: '#754aff', role: 'Stardust Striker', passive: 'Extended Stardust pushback & fast burst dashes', intro: 'VIOLET STARDUST', ult: 'VIOLET PUNISHER', stats: { spd: 76, jmp: 70, dmg: 74, push: 78, combo: 70, ult: 82 } },
    { id: 'ue-vegito', name: 'Ultra Ego Vegito', base: 'Vegito Blue', badge: '#d05cff', secondary: '#ffe169', role: 'Snowball Brawler', passive: 'Top-tier Destruction combo scaling (+3.5% / hit)', intro: 'HAKAI SOVEREIGN', ult: 'HAKAI FINAL IMPACT', stats: { spd: 84, jmp: 76, dmg: 86, push: 82, combo: 94, ult: 90 } },
    { id: 'ue-gogeta', name: 'Ultra Ego Gogeta', base: 'Gogeta Blue', badge: '#e256ff', secondary: '#ffbc54', role: 'Pressure Specialist', passive: 'Heavy Hakai knockback + fast aerial cancels', intro: 'STARDUST DESTROYER', ult: 'HAKAI STARDUST FALL', stats: { spd: 88, jmp: 78, dmg: 86, push: 90, combo: 90, ult: 92 } },
    { id: 'black-frieza', name: 'Black Frieza', base: 'Frieza', badge: '#aa8cff', secondary: '#5e508a', role: 'Glass-Cannon Boss', passive: 'Explosive beam & sphere damage with blitz dash step', intro: 'IMPERIAL ECLIPSE', ult: 'BLACK IMPERIAL BLITZ', stats: { spd: 94, jmp: 82, dmg: 96, push: 90, combo: 84, ult: 95 } },
    { id: 'golden-cooler', name: 'Golden Cooler', base: 'Cooler', badge: '#ffd24d', secondary: '#ff9d26', role: 'Heavy Artillery', passive: 'Largest Ki sphere scaling (1.50×) + armored gravity', intro: 'MOLTEN TYRANT', ult: 'GOLDEN SUPERNOVA', stats: { spd: 80, jmp: 70, dmg: 92, push: 92, combo: 76, ult: 92 } },
    { id: 'shadow-ui-goku', name: 'Shadow UI Goku', base: 'Goku Ultra Instinct', badge: '#94daff', secondary: '#5c84ff', role: 'Mobility Trickster', passive: 'Longest Vanish Dash (180px) & feather-light gravity', intro: 'AUTONOMOUS VOID', ult: 'PHANTOM INSTINCT', stats: { spd: 95, jmp: 96, dmg: 82, push: 76, combo: 90, ult: 88 } },
    { id: 'ssj5-goku', name: 'SSJ5 Goku', base: 'Goku GT', badge: '#f2f6ff', secondary: '#a8bddb', role: 'All-Rounder Apex', passive: 'Strong silver-dragon balance across speed, air & beam', intro: 'PRIMAL INFINITY', ult: 'SILVER DRAGON FIST', stats: { spd: 88, jmp: 88, dmg: 88, push: 86, combo: 82, ult: 90 } },
    { id: 'broly-ssj4-berserk', name: 'Broly Berserk', base: 'Broly Z', badge: '#ff4c4c', secondary: '#ff983e', role: 'Juggernaut', passive: 'Highest knockback (1.55×) & rage scaling (+4% / hit)', intro: 'OMEGA RAMPAGE', ult: 'BERSERK ERASER', stats: { spd: 78, jmp: 74, dmg: 90, push: 100, combo: 98, ult: 94 } },
    { id: 'xeno-goku-black', name: 'Xeno Goku Black', base: 'Goku Black Rosé', badge: '#ff52b2', secondary: '#ff2a5c', role: 'Mixup Assassin', passive: 'Scythe rift slash ultimates & agile air combo speed', intro: 'CRIMSON SCYTHE', ult: 'TIME-BREAKER RIFT', stats: { spd: 90, jmp: 78, dmg: 88, push: 80, combo: 88, ult: 92 } },
    { id: 'gohan-beast-max', name: 'Gohan Beast Max', base: 'Gohan Beast', badge: '#ff6c80', secondary: '#f2f0ff', role: 'Beam Finisher', passive: 'Peak beam multiplier (1.48×) for lethal confirms', intro: 'BEAST ASCENDED', ult: 'HYPER MAKANKOSAPPO', stats: { spd: 88, jmp: 84, dmg: 98, push: 88, combo: 84, ult: 96 } },
    { id: 'kaioken-100', name: 'Kaioken ×100 Goku', base: 'Goku SSJ', badge: '#ff3a3a', secondary: '#ffb840', role: 'Hyper Rushdown', passive: 'Blistering frame speed + blazing solar fire aura', intro: 'LIMITLESS KAIOKEN', ult: 'KAIOKEN ×100 KAMEHAMEHA', stats: { spd: 98, jmp: 86, dmg: 90, push: 84, combo: 90, ult: 94 } },
    { id: 'void-jiren', name: 'Void Jiren', base: 'Jiren', badge: '#ff5c84', secondary: '#9066ff', role: 'Wallbreaker', passive: 'Crushing gravity pressure & explosive pillar finisher', intro: 'SINGULARITY GAZE', ult: 'VOID IMPACT PILLAR', stats: { spd: 80, jmp: 76, dmg: 92, push: 96, combo: 86, ult: 92 } },
    { id: 'shadow-trunks', name: 'Shadow Trunks', base: 'Future Trunks', badge: '#54e6ff', secondary: '#a8f8ff', role: 'Sword Specialist', passive: 'Crisp eclipse dash arcs & wide Spirit Blade arcs', intro: 'ECLIPSE BLADE', ult: 'SHADOW SPIRIT SWORD', stats: { spd: 90, jmp: 82, dmg: 86, push: 82, combo: 86, ult: 90 } }
  ];

  const TABS = [
    { id: 'fighters', label: 'Fighters (15)' },
    { id: 'controls', label: 'Controls & Audio' },
    { id: 'training', label: 'Training & Stats' },
    { id: 'diag', label: 'Diagnostics & Repair' }
  ];

  const KEY_ACTION_LABELS = [
    ['overdrive', 'Overdrive / Fusion Swap'],
    ['vanishDash', 'Vanish Dash'],
    ['ultimate', 'Mod Ultimate Cut-In'],
    ['replayIntro', 'Replay Intro Box'],
    ['victoryPose', 'Victory Finisher'],
    ['trainingHud', 'Training HUD Toggle'],
    ['hitboxes', 'Hitbox Overlay Toggle'],
    ['modHub', 'Open/Close Mod Hub']
  ];

  let isOpen = false;
  let activeTab = 'fighters';
  let selectedCardId = 'gogito';
  let listeningAction = '';
  let keybinds = loadKeybinds();
  let modal = null;
  let stylesInjected = false;
  let noticeText = '';

  function loadKeybinds() {
    try {
      const raw = window.localStorage?.getItem?.(KEYBINDS_KEY);
      if (!raw) return { ...DEFAULT_KEYBINDS };
      const parsed = JSON.parse(raw);
      return { ...DEFAULT_KEYBINDS, ...(parsed && typeof parsed === 'object' ? parsed : {}) };
    } catch (_) {
      return { ...DEFAULT_KEYBINDS };
    }
  }

  function saveKeybinds() {
    try { window.localStorage?.setItem?.(KEYBINDS_KEY, JSON.stringify(keybinds)); } catch (_) {}
  }

  function prettyKey(code) {
    if (!code) return '?';
    return String(code).replace(/^Key/, '').replace(/^Digit/, '');
  }

  function setKeybind(action, code) {
    if (!Object.prototype.hasOwnProperty.call(DEFAULT_KEYBINDS, action) || !code) return false;
    // Swap automatically if another action already uses this key so there are zero silent conflicts.
    const conflict = Object.keys(keybinds).find(k => k !== action && keybinds[k] === code);
    if (conflict) keybinds[conflict] = keybinds[action];
    keybinds[action] = code;
    saveKeybinds();
    noticeText = conflict ? `Swapped ${prettyKey(code)} between ${action} and ${conflict}.` : `Bound ${action} → ${prettyKey(code)}.`;
    return true;
  }

  function resetKeybinds() {
    keybinds = { ...DEFAULT_KEYBINDS };
    saveKeybinds();
    noticeText = 'Keybinds restored to defaults.';
    return { ...keybinds };
  }

  function injectStyles() {
    if (stylesInjected || typeof document === 'undefined' || !document.head || !document.createElement) return;
    stylesInjected = true;
    const style = document.createElement('style');
    style.id = 'zl-hub-styles';
    style.textContent = `
#zl-mod-hub{position:fixed;inset:18px;z-index:25;display:flex;flex-direction:column;background:rgba(8,13,24,0.97);border:2px solid #6ef2ff;border-radius:10px;color:#eef4ff;font:12px/1.45 system-ui,sans-serif;box-shadow:0 16px 60px rgba(0,0,0,0.75);overflow:hidden}
#zl-mod-hub[hidden]{display:none}
#zl-mod-hub *{box-sizing:border-box}
.zlh-top{display:flex;align-items:center;gap:10px;padding:10px 14px;background:linear-gradient(90deg,#122238,#0c1526);border-bottom:1px solid #2b4464}
.zlh-title{font:800 13px monospace;letter-spacing:.08em;color:#6ef2ff}
.zlh-tabs{display:flex;gap:6px;margin-left:10px;flex-wrap:wrap}
.zlh-tab{background:#17283e;color:#bfd3ea;border:1px solid #2f4969;border-radius:6px;padding:5px 10px;font:700 11px system-ui;cursor:pointer}
.zlh-tab.active{background:#6ef2ff;color:#08111e;border-color:#fff}
.zlh-close{margin-left:auto;background:#3a1f28;color:#ffd0d8;border:1px solid #8a4458;border-radius:6px;padding:5px 10px;font:700 11px system-ui;cursor:pointer}
.zlh-notice{padding:5px 14px;background:#162d47;color:#b8e7ff;font:600 11px monospace;border-bottom:1px solid #264568}
.zlh-body{flex:1;overflow:auto;padding:14px;display:grid;gap:12px}
.zlh-fighters{display:grid;grid-template-columns:230px 1fr;gap:14px;min-height:0}
.zlh-list{display:flex;flex-direction:column;gap:5px;max-height:100%;overflow:auto;padding-right:4px}
.zlh-row{display:flex;align-items:center;gap:8px;padding:6px 8px;border:1px solid #273e5a;border-radius:6px;background:#101c2e;color:#dce9f8;cursor:pointer;text-align:left}
.zlh-row.active{border-color:#ffd24d;background:#1a2c47}
.zlh-row img{width:22px;height:22px;image-rendering:pixelated;flex:none}
.zlh-detail{border:1px solid #2b4464;border-radius:8px;background:#0e1726;padding:14px;display:flex;flex-direction:column;gap:10px}
.zlh-hero{display:flex;gap:14px;align-items:center}
.zlh-hero img.portrait{width:80px;height:112px;image-rendering:pixelated;border:2px solid #6ef2ff;border-radius:4px;background:#070c16}
.zlh-hero img.emblem{width:36px;height:36px;image-rendering:pixelated}
.zlh-bars{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.zlh-bar label{display:flex;justify-content:space-between;font:700 10px monospace;color:#afc6df;margin-bottom:2px}
.zlh-track{height:8px;background:#1a273b;border-radius:2px;overflow:hidden}
.zlh-fill{height:100%}
.zlh-grid2{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px}
.zlh-card{border:1px solid #29415f;border-radius:8px;background:#0f192b;padding:12px;display:flex;flex-direction:column;gap:8px}
.zlh-card h3{margin:0;font:800 11px monospace;letter-spacing:.08em;color:#8dd0fa;text-transform:uppercase}
.zlh-btn{background:#223854;color:#eef4ff;border:1px solid #4e6f96;border-radius:6px;padding:6px 10px;font:700 11px system-ui;cursor:pointer}
.zlh-btn:hover{background:#2e4a6d}
.zlh-btn.primary{background:#6ef2ff;color:#08121f;border-color:#d8fbff}
.zlh-btn.danger{background:#3a1f28;color:#ffd0d8;border-color:#804452}
.zlh-kv{display:flex;justify-content:space-between;gap:8px;border-bottom:1px solid rgba(255,255,255,0.06);padding:4px 0;font:11px monospace}
.zlh-sfx{display:flex;flex-wrap:wrap;gap:6px}
.zlh-swatch{display:flex;gap:6px;align-items:center}
.zlh-dot{width:18px;height:18px;border-radius:3px;border:1px solid rgba(255,255,255,0.35)}
@media(max-width:720px){#zl-mod-hub{inset:6px}.zlh-fighters{grid-template-columns:1fr}.zlh-bars{grid-template-columns:1fr}}
`;
    document.head.appendChild(style);
  }

  function el(tag, props, children) {
    const node = document.createElement(tag);
    if (props) {
      for (const [k, v] of Object.entries(props)) {
        if (k === 'className') node.className = v;
        else if (k === 'id') node.id = v;
        else if (k === 'text') node.textContent = v;
        else if (k === 'onclick') node.addEventListener?.('click', v);
        else if (k === 'oninput') node.addEventListener?.('input', v);
        else if (k === 'onchange') node.addEventListener?.('change', v);
        else if (k === 'style' && typeof v === 'string') node.style.cssText = v;
        else if (v !== undefined && v !== null) node.setAttribute?.(k, String(v));
      }
    }
    if (Array.isArray(children)) {
      for (const ch of children) if (ch) node.appendChild(ch);
    }
    return node;
  }

  function equipFighter(modId) {
    const skins = window.ZLFanSkins;
    if (skins?.set) skins.set(modId);
    try {
      const selEl = window.parent?.document?.getElementById?.('fan-skin');
      if (selEl) selEl.value = modId;
      window.parent?.ZLUpdateModHelp?.(modId);
      window.localStorage?.setItem?.('ZLegendsFanSkin', modId);
    } catch (_) {}
    window.ZLModAudio?.play?.('selectConfirm', { modId });
    noticeText = `Equipped ${FIGHTER_CARDS.find(c => c.id === modId)?.name || modId}.`;
    render();
  }

  function renderFightersTab(body) {
    const card = FIGHTER_CARDS.find(c => c.id === selectedCardId) || FIGHTER_CARDS[0];
    const list = el('div', { className: 'zlh-list' }, FIGHTER_CARDS.map(fc =>
      el('button', {
        type: 'button',
        className: 'zlh-row' + (fc.id === card.id ? ' active' : ''),
        onclick: () => { selectedCardId = fc.id; window.ZLModAudio?.play?.('selectMove', { modId: fc.id }); render(); }
      }, [
        el('img', { src: `mod-emblems/${fc.id}.png`, alt: '' }),
        el('span', { text: fc.name })
      ])
    ));

    const statDefs = [
      ['SPEED', card.stats.spd],
      ['JUMP', card.stats.jmp],
      ['DAMAGE', card.stats.dmg],
      ['KNOCKBACK', card.stats.push],
      ['COMBO SCALE', card.stats.combo],
      ['ULTIMATE', card.stats.ult]
    ];
    const bars = el('div', { className: 'zlh-bars' }, statDefs.map(([label, val]) =>
      el('div', { className: 'zlh-bar' }, [
        el('label', null, [el('span', { text: label }), el('span', { text: `${val}` })]),
        el('div', { className: 'zlh-track' }, [
          el('div', { className: 'zlh-fill', style: `width:${val}%;background:linear-gradient(90deg,${card.badge},${card.secondary})` })
        ])
      ])
    ));

    const detail = el('div', { className: 'zlh-detail' }, [
      el('div', { className: 'zlh-hero' }, [
        el('img', { className: 'portrait', src: `mod-portraits/${card.id}.png`, alt: card.name, style: `border-color:${card.badge}` }),
        el('div', { style: 'flex:1;min-width:0' }, [
          el('div', { style: 'display:flex;align-items:center;gap:8px' }, [
            el('img', { className: 'emblem', src: `mod-emblems/${card.id}.png`, alt: '' }),
            el('strong', { style: `font-size:18px;color:${card.badge}`, text: card.name })
          ]),
          el('div', { style: 'color:#c4d6eb;font-size:12px;margin:2px 0', text: `${card.role} · Base: ${card.base}` }),
          el('div', { className: 'zlh-swatch', style: 'margin-top:6px' }, [
            el('span', { className: 'zlh-dot', style: `background:${card.badge}` }),
            el('span', { className: 'zlh-dot', style: `background:${card.secondary}` }),
            el('button', { type: 'button', className: 'zlh-btn primary', style: 'margin-left:auto', text: 'Equip Fighter', onclick: () => equipFighter(card.id) })
          ])
        ])
      ]),
      bars,
      el('div', { className: 'zlh-card' }, [
        el('h3', { text: 'Moveset & Cinematics' }),
        el('div', { className: 'zlh-kv' }, [el('span', { text: 'Passive' }), el('span', { text: card.passive })]),
        el('div', { className: 'zlh-kv' }, [el('span', { text: `Intro [${prettyKey(keybinds.replayIntro)}]` }), el('span', { text: `${card.intro} (still box)` })]),
        el('div', { className: 'zlh-kv' }, [el('span', { text: `Ultimate [${prettyKey(keybinds.ultimate)} / X / O]` }), el('span', { text: card.ult })]),
        el('div', { className: 'zlh-kv' }, [el('span', { text: `Overdrive [${prettyKey(keybinds.overdrive)}]` }), el('span', { text: '+24% SPD · +25% DMG · Burst FX' })]),
        el('div', { className: 'zlh-kv' }, [el('span', { text: `Vanish Dash [${prettyKey(keybinds.vanishDash)}]` }), el('span', { text: 'Instant blink + afterimages' })])
      ])
    ]);

    body.appendChild(el('div', { className: 'zlh-fighters' }, [list, detail]));
  }

  function renderControlsTab(body) {
    const audio = window.ZLModAudio;
    const prefs = audio?.getPrefs?.() || { enabled: true, volume: 0.45, uiSounds: true, combatSounds: true, shieldEnabled: true };

    const bindCard = el('div', { className: 'zlh-card' }, [
      el('h3', { text: 'Mod Keybind Remapper' }),
      ...KEY_ACTION_LABELS.map(([action, label]) =>
        el('div', { className: 'zlh-kv' }, [
          el('span', { text: label }),
          el('button', {
            type: 'button',
            className: 'zlh-btn' + (listeningAction === action ? ' primary' : ''),
            text: listeningAction === action ? 'Press any key…' : prettyKey(keybinds[action]),
            onclick: () => { listeningAction = listeningAction === action ? '' : action; render(); }
          })
        ])
      ),
      el('button', { type: 'button', className: 'zlh-btn danger', text: 'Reset Keybinds to Defaults', onclick: () => { resetKeybinds(); render(); } })
    ]);

    const sfxCard = el('div', { className: 'zlh-card' }, [
      el('h3', { text: 'Procedural Arcade Audio & Error Shield' }),
      el('div', { className: 'zlh-kv' }, [
        el('span', { text: 'Mod SFX Enabled' }),
        el('button', { type: 'button', className: 'zlh-btn', text: prefs.enabled ? 'ON' : 'OFF', onclick: () => { audio?.setPrefs?.({ enabled: !prefs.enabled }); render(); } })
      ]),
      el('div', { className: 'zlh-kv' }, [
        el('span', { text: 'Audio Decode Error Shield' }),
        el('button', { type: 'button', className: 'zlh-btn', text: prefs.shieldEnabled ? 'ACTIVE' : 'OFF', onclick: () => { audio?.setPrefs?.({ shieldEnabled: !prefs.shieldEnabled }); render(); } })
      ]),
      el('div', { className: 'zlh-kv' }, [
        el('span', { text: `Volume (${Math.round((prefs.volume || 0) * 100)}%)` }),
        el('input', {
          type: 'range', min: '0', max: '100', value: String(Math.round((prefs.volume || 0) * 100)),
          oninput: (e) => { audio?.setPrefs?.({ volume: Number(e.target.value) / 100 }); }
        })
      ]),
      el('h3', { text: 'Soundboard Test' }),
      el('div', { className: 'zlh-sfx' }, (audio?.listSfx?.() || []).map(name =>
        el('button', { type: 'button', className: 'zlh-btn', text: name, onclick: () => audio?.play?.(name) })
      ))
    ]);

    body.appendChild(el('div', { className: 'zlh-grid2' }, [bindCard, sfxCard]));
  }

  function renderTrainingTab(body) {
    const ai = window.ZLModAI;
    const report = ai?.getMatchReport?.() || { trainingEnabled: false, showHitboxes: false, infiniteKi: false, autoHealPlayer: false, autoHealEnemy: false, cpuStance: 'normal', session: {} };
    const history = ai?.getHistory?.() || [];

    const controlsCard = el('div', { className: 'zlh-card' }, [
      el('h3', { text: 'Training Mode Lab' }),
      el('div', { className: 'zlh-kv' }, [el('span', { text: 'Training HUD [B]' }), el('button', { type: 'button', className: 'zlh-btn', text: report.trainingEnabled ? 'ON' : 'OFF', onclick: () => { ai?.toggleTraining?.(); render(); } })]),
      el('div', { className: 'zlh-kv' }, [el('span', { text: 'Hitbox Overlay [H]' }), el('button', { type: 'button', className: 'zlh-btn', text: report.showHitboxes ? 'ON' : 'OFF', onclick: () => { ai?.toggleHitboxes?.(); render(); } })]),
      el('div', { className: 'zlh-kv' }, [el('span', { text: 'Infinite Ki' }), el('button', { type: 'button', className: 'zlh-btn', text: report.infiniteKi ? 'ON' : 'OFF', onclick: () => { ai?.setInfiniteKi?.(!report.infiniteKi); render(); } })]),
      el('div', { className: 'zlh-kv' }, [el('span', { text: 'Auto-Heal P1' }), el('button', { type: 'button', className: 'zlh-btn', text: report.autoHealPlayer ? 'ON' : 'OFF', onclick: () => { ai?.setAutoHealPlayer?.(!report.autoHealPlayer); render(); } })]),
      el('div', { className: 'zlh-kv' }, [el('span', { text: 'Auto-Heal CPU' }), el('button', { type: 'button', className: 'zlh-btn', text: report.autoHealEnemy ? 'ON' : 'OFF', onclick: () => { ai?.setAutoHealEnemy?.(!report.autoHealEnemy); render(); } })]),
      el('div', { className: 'zlh-kv' }, [
        el('span', { text: 'CPU Stance' }),
        el('div', { style: 'display:flex;gap:4px;flex-wrap:wrap' }, (ai?.STANCE_OPTIONS || ['normal', 'stand', 'aggressive']).map(st =>
          el('button', { type: 'button', className: 'zlh-btn' + (report.cpuStance === st ? ' primary' : ''), text: st, onclick: () => { ai?.setCpuStance?.(st); render(); } })
        ))
      ]),
      el('div', { className: 'zlh-kv' }, [
        el('span', { text: 'Stage Atmosphere' }),
        el('button', { type: 'button', className: 'zlh-btn', text: window.ZLModStages?.PRESETS?.[window.ZLModStages?.getPreset?.()]?.label || 'Auto', onclick: () => { window.ZLModStages?.cyclePreset?.(); render(); } })
      ]),
      el('div', { className: 'zlh-kv' }, [
        el('span', { text: `Combo Trials [N] (${window.ZLModCombos?.getProgress?.()?.completed || 0}/${window.ZLModCombos?.getProgress?.()?.total || 45})` }),
        el('button', { type: 'button', className: 'zlh-btn', text: window.ZLModCombos?.isVisible?.() ? 'ON' : 'OFF', onclick: () => { window.ZLModCombos?.toggle?.(); render(); } })
      ]),
      el('div', { className: 'zlh-kv' }, [
        el('span', { text: `Input Tape [G/Y] (${window.ZLModReplay?.getTape?.()?.length || 0} ev)` }),
        el('button', { type: 'button', className: 'zlh-btn', text: window.ZLModReplay?.getMode?.() === 'playing' ? 'Stop' : 'Play', onclick: () => { if (window.ZLModReplay?.getMode?.() === 'playing') window.ZLModReplay.stopAll(); else window.ZLModReplay?.playTape?.(); render(); } })
      ]),
      el('button', { type: 'button', className: 'zlh-btn danger', text: 'Reset Session Stats', onclick: () => { ai?.resetSession?.(); noticeText = 'Training session stats cleared.'; render(); } })
    ]);

    const histCard = el('div', { className: 'zlh-card' }, [
      el('h3', { text: `Recent Match History (${history.length})` }),
      ...(history.length ? history.slice(0, 8).map(h =>
        el('div', { className: 'zlh-kv' }, [
          el('span', { text: `${h.fighterName} (${h.durationSec}s)` }),
          el('span', { text: `${h.maxCombo} max combo · ${h.totalHits} hits · ${h.ultimates} ult` })
        ])
      ) : [el('div', { style: 'color:#95adc8', text: 'Play a match in Cena De Luta to record stats here.' })]),
      el('button', { type: 'button', className: 'zlh-btn danger', text: 'Clear Match History', onclick: () => { ai?.clearHistory?.(); render(); } })
    ]);

    body.appendChild(el('div', { className: 'zlh-grid2' }, [controlsCard, histCard]));
  }

  function renderDiagnosticsTab(body) {
    const rt = window.cr_getC2Runtime?.();
    const skins = window.ZLFanSkins?.status?.();
    const audioStats = window.ZLModAudio?.getStats?.();
    const vfxStats = window.ZLModVFX?.getStats?.();
    const aiReport = window.ZLModAI?.getMatchReport?.();
    const getVar = name => rt?.all_global_vars?.find(v => v && v.name === name)?.data;
    const countType = name => rt?.types_by_index?.find(t => t && t.name === name)?.instances?.length ?? 0;

    const statusCard = el('div', { className: 'zlh-card' }, [
      el('h3', { text: 'Live Runtime Diagnostics' }),
      el('div', { className: 'zlh-kv' }, [el('span', { text: 'Layout' }), el('span', { text: rt?.running_layout?.name || 'not ready' })]),
      el('div', { className: 'zlh-kv' }, [el('span', { text: 'Active Mod' }), el('span', { text: skins?.selected || 'original' })]),
      el('div', { className: 'zlh-kv' }, [el('span', { text: 'Jogador / Inimigo' }), el('span', { text: `${getVar('Jogador') ?? '-'} / ${getVar('Inimigo') ?? '-'}` })]),
      el('div', { className: 'zlh-kv' }, [el('span', { text: 'Controls Lock / Timescale' }), el('span', { text: `${getVar('BLOQUEAR_CONTROLES') ?? '-'} / ${rt?.timescale ?? '-'}` })]),
      el('div', { className: 'zlh-kv' }, [el('span', { text: 'Counts (t403/t404/t384/t240)' }), el('span', { text: `${countType('t403')} / ${countType('t404')} / ${countType('t384')} / ${countType('t240')}` })]),
      el('div', { className: 'zlh-kv' }, [el('span', { text: 'Audio Shield Caught Errors' }), el('span', { text: String(audioStats?.shieldHits ?? 0) })]),
      el('div', { className: 'zlh-kv' }, [el('span', { text: 'VFX Pool (P / R / Pop)' }), el('span', { text: `${vfxStats?.particles ?? 0} / ${vfxStats?.rings ?? 0} / ${vfxStats?.popups ?? 0}` })]),
      el('div', { className: 'zlh-kv' }, [el('span', { text: 'Auto-Recovery Events' }), el('span', { text: `${aiReport?.recoveryEvents ?? 0} (${aiReport?.lastRecoveryReason || 'none'})` })])
    ]);

    const repairCard = el('div', { className: 'zlh-card' }, [
      el('h3', { text: 'One-Click Repair Tools' }),
      el('button', { type: 'button', className: 'zlh-btn primary', text: 'Force Re-Apply Active Mod', onclick: () => {
        const cur = skins?.selected || 'original';
        window.ZLFanSkins?.set?.('original');
        window.ZLFanSkins?.set?.(cur);
        noticeText = `Re-applied mod: ${cur}.`;
        render();
      } }),
      el('button', { type: 'button', className: 'zlh-btn', text: 'Unlock Controls & Restore Speed 1.0×', onclick: () => {
        window.ZLModAI?.forceUnlockControls?.();
        noticeText = 'Controls unlocked and timescale reset to 1.0×.';
        render();
      } }),
      el('button', { type: 'button', className: 'zlh-btn', text: 'Clear VFX & Cutscene Texture Cache', onclick: () => {
        window.ZLModVFX?.clearAll?.();
        window.ZLModCinematics?.clearCutsceneCache?.();
        noticeText = 'Cleared VFX buffers and t267 cutscene cache.';
        render();
      } }),
      el('button', { type: 'button', className: 'zlh-btn danger', text: 'Reset Saved Mod & Keybind Preferences', onclick: () => {
        try {
          window.localStorage?.removeItem?.('ZLegendsFanSkin');
          window.localStorage?.removeItem?.(KEYBINDS_KEY);
          window.localStorage?.removeItem?.('ZLegendsModAudioPrefs');
        } catch (_) {}
        resetKeybinds();
        equipFighter('original');
        noticeText = 'Preferences cleared and reset to Original.';
        render();
      } })
    ]);

    body.appendChild(el('div', { className: 'zlh-grid2' }, [statusCard, repairCard]));
  }

  function ensureModal() {
    if (typeof document === 'undefined' || !document.createElement || !document.body) return null;
    injectStyles();
    if (!modal) {
      modal = el('div', { id: 'zl-mod-hub', role: 'dialog', 'aria-label': 'Z Legends 3 Mod Hub', hidden: 'true' });
      document.body.appendChild(modal);
    }
    return modal;
  }

  function render() {
    const root = ensureModal();
    if (!root) return;
    if (!isOpen) {
      root.hidden = true;
      return;
    }
    root.hidden = false;
    while (root.firstChild) root.removeChild(root.firstChild);

    const tabs = el('div', { className: 'zlh-tabs' }, TABS.map(tab =>
      el('button', {
        type: 'button',
        className: 'zlh-tab' + (activeTab === tab.id ? ' active' : ''),
        text: tab.label,
        onclick: () => { activeTab = tab.id; listeningAction = ''; render(); }
      })
    ));

    root.appendChild(el('div', { className: 'zlh-top' }, [
      el('span', { className: 'zlh-title', text: 'Z LEGENDS 3 · MOD HUB' }),
      tabs,
      el('button', { type: 'button', className: 'zlh-close', text: `Close [${prettyKey(keybinds.modHub)}]`, onclick: () => close() })
    ]));

    if (noticeText) {
      root.appendChild(el('div', { className: 'zlh-notice', text: noticeText }));
    }

    const body = el('div', { className: 'zlh-body' });
    if (activeTab === 'fighters') renderFightersTab(body);
    else if (activeTab === 'controls') renderControlsTab(body);
    else if (activeTab === 'training') renderTrainingTab(body);
    else renderDiagnosticsTab(body);
    root.appendChild(body);
  }

  function open(tab) {
    if (tab && TABS.some(t => t.id === tab)) activeTab = tab;
    const cur = window.ZLFanSkins?.status?.()?.selected;
    if (cur && FIGHTER_CARDS.some(c => c.id === cur)) selectedCardId = cur;
    isOpen = true;
    render();
    return true;
  }

  function close() {
    isOpen = false;
    listeningAction = '';
    if (modal) modal.hidden = true;
    return false;
  }

  function toggle(tab) {
    return isOpen ? close() : open(tab);
  }

  function handleKeyDown(code) {
    if (listeningAction && isOpen) {
      if (code === 'Escape') { listeningAction = ''; render(); return true; }
      setKeybind(listeningAction, code);
      listeningAction = '';
      render();
      return true;
    }
    if (code === keybinds.modHub) {
      toggle();
      return true;
    }
    if (code === 'Escape' && isOpen) {
      close();
      return true;
    }
    return false;
  }

  function editable(target) {
    return !!(target?.closest && target.closest('button,input,select,textarea,[contenteditable="true"]'));
  }

  if (typeof window.addEventListener === 'function') {
    window.addEventListener('keydown', e => {
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      if (!listeningAction && editable(e.target)) return;
      if (handleKeyDown(e.code)) e.preventDefault();
    }, true);
  }

  window.ZLModHUD = {
    FIGHTER_CARDS,
    DEFAULT_KEYBINDS,
    open,
    close,
    toggle,
    render,
    setTab(tab) { if (TABS.some(t => t.id === tab)) { activeTab = tab; render(); } return activeTab; },
    selectFighter(id) { if (FIGHTER_CARDS.some(c => c.id === id)) { selectedCardId = id; render(); } return selectedCardId; },
    equipFighter,
    getKeybinds: () => ({ ...keybinds }),
    setKeybind,
    resetKeybinds,
    handleKeyDown,
    isOpen: () => isOpen,
    getTab: () => activeTab
  };
})();

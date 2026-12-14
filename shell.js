(() => {
  'use strict';
  const frame = document.getElementById('game');
  const layout = document.getElementById('layout');
  const panelToggle = document.getElementById('panel-toggle');
  function controller() { try { return frame.contentWindow?.ZLControls; } catch (_) { return null; } }
  function interactive(target) { return !!(target?.closest && target.closest('button,input,select,textarea,[contenteditable="true"]')); }

  const reverseX = document.getElementById('reverse-x');
  const reverseY = document.getElementById('reverse-y');
  try {
    const preferences = JSON.parse(localStorage.getItem('ZLegendsPCDirections') || '{}');
    reverseX.checked = preferences.horizontal === true;
    reverseY.checked = preferences.vertical === true;
  } catch (_) { /* Storage may be unavailable in an embedded preview. */ }
  function applyDirections() {
    controller()?.setInversion(reverseX.checked, reverseY.checked);
    try { localStorage.setItem('ZLegendsPCDirections', JSON.stringify({horizontal: reverseX.checked, vertical: reverseY.checked})); } catch (_) {}
  }
  reverseX.addEventListener('change', applyDirections);
  reverseY.addEventListener('change', applyDirections);
  frame.addEventListener('load', applyDirections);

  const resolution = document.getElementById('resolution');
  const validResolutions = new Set(['hd', 'uhd', 'auto', 'balanced']);
  try {
    const savedRes = localStorage.getItem('ZLegendsResolution');
    if (savedRes === 'qhd') resolution.value = 'uhd';
    else resolution.value = (savedRes && validResolutions.has(savedRes)) ? savedRes : 'hd';
  } catch (_) {
    resolution.value = 'hd';
  }
  if (!resolution.value) resolution.value = 'hd';
  resolution.addEventListener('change', () => {
    try { localStorage.setItem('ZLegendsResolution', resolution.value); } catch (_) {}
    frame.contentWindow?.location.reload();
  });

  const textureFilter = document.getElementById('texture-filter');
  const validFilters = new Set(['smooth', 'crisp', 'retro']);
  try {
    const savedFilter = localStorage.getItem('ZLegendsFilter');
    textureFilter.value = (savedFilter && validFilters.has(savedFilter)) ? savedFilter : 'smooth';
  } catch (_) {
    textureFilter.value = 'smooth';
  }
  if (!textureFilter.value) textureFilter.value = 'smooth';
  textureFilter.addEventListener('change', () => {
    try { localStorage.setItem('ZLegendsFilter', textureFilter.value); } catch (_) {}
    try { frame.contentWindow?.ZLQuality?.setFilter(textureFilter.value); } catch (_) {}
    frame.contentWindow?.location.reload();
  });

  const fanSkin = document.getElementById('fan-skin');
  try { fanSkin.value = localStorage.getItem('ZLegendsFanSkin') || 'original'; } catch (_) {}
  if (!fanSkin.value) fanSkin.value = 'original';
  function applyFanSkin() {
    try { frame.contentWindow?.ZLFanSkins?.set(fanSkin.value); } catch (_) {}
    try { localStorage.setItem('ZLegendsFanSkin', fanSkin.value); } catch (_) {}
  }
  fanSkin.addEventListener('change', applyFanSkin);
  frame.addEventListener('load', applyFanSkin);

  function setPanelCollapsed(collapsed) {
    if (!layout || !panelToggle) return;
    layout.classList.toggle('panel-collapsed', collapsed);
    panelToggle.setAttribute('aria-expanded', String(!collapsed));
    panelToggle.textContent = collapsed ? 'Show panel' : 'Hide panel';
    try { localStorage.setItem('ZLegendsPanelCollapsed', collapsed ? '1' : '0'); } catch (_) {}
    try { frame.contentWindow?.dispatchEvent(new Event('resize')); } catch (_) {}
  }
  if (panelToggle) {
    let startCollapsed = false;
    try { startCollapsed = localStorage.getItem('ZLegendsPanelCollapsed') === '1'; } catch (_) {}
    if (startCollapsed) setPanelCollapsed(true);
    panelToggle.addEventListener('click', () => {
      setPanelCollapsed(!layout.classList.contains('panel-collapsed'));
      frame.contentWindow?.focus?.();
    });
  }

  window.addEventListener('keydown', e => {
    if (e.ctrlKey || e.altKey || e.metaKey || interactive(e.target)) return;
    if (controller()?.keyDown(e.code)) e.preventDefault();
  });
  window.addEventListener('keyup', e => { if (controller()?.keyUp(e.code)) e.preventDefault(); });
  window.addEventListener('blur', () => controller()?.releaseAll());
  document.addEventListener('visibilitychange', () => { if (document.hidden) controller()?.releaseAll(); });
  document.getElementById('fullscreen').addEventListener('click', () => {
    if (document.fullscreenElement) document.exitFullscreen?.().catch(console.error);
    else document.documentElement.requestFullscreen?.().catch(console.error);
  });
})();

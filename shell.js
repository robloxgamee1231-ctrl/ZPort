(() => {
  'use strict';
  const frame = document.getElementById('game');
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
  const validResolutions = new Set(['hd', 'qhd', 'auto', 'balanced']);
  try {
    const savedRes = localStorage.getItem('ZLegendsResolution');
    resolution.value = (savedRes && validResolutions.has(savedRes)) ? savedRes : 'hd';
  } catch (_) {
    resolution.value = 'hd';
  }
  if (!resolution.value) resolution.value = 'hd';
  resolution.addEventListener('change', () => {
    try { localStorage.setItem('ZLegendsResolution', resolution.value); } catch (_) {}
    frame.contentWindow?.location.reload();
  });
  const crispPixels = document.getElementById('crisp-pixels');
  try {
    const savedCrisp = localStorage.getItem('ZLegendsCrispPixels');
    crispPixels.checked = savedCrisp === null ? true : (savedCrisp !== '0' && savedCrisp !== 'false');
  } catch (_) {
    crispPixels.checked = true;
  }
  crispPixels.addEventListener('change', () => {
    try { localStorage.setItem('ZLegendsCrispPixels', crispPixels.checked ? '1' : '0'); } catch (_) {}
    try { frame.contentWindow?.ZLQuality?.setCrisp(crispPixels.checked); } catch (_) {}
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

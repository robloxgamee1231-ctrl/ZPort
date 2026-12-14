/* Optional 1080p-class render buffer while retaining the game's aspect ratio. */
(() => {
  'use strict';
  let mode = 'balanced';
  try { mode = localStorage.getItem('ZLegendsResolution') || 'balanced'; } catch (_) {}
  if (mode !== 'hd') return;
  const oldSetSize = cr.runtime.prototype.setSize;
  cr.runtime.prototype.setSize = function (w, h, force) {
    if (w > 0 && h > 0 && this.original_width > 0 && this.original_height > 0) {
      const aspect = this.original_width / this.original_height;
      const fitWidth = Math.min(w, h * aspect);
      // The letterboxed game is 1920 pixels wide: at the game's native aspect,
      // the height is about 1027; black bars fill the rest of a 1080p screen.
      this.devicePixelRatio = 1920 / fitWidth;
      this.isRetina = true;
      this.wantFullscreenScalingQuality = true;
    }
    return oldSetSize.call(this, w, h, force);
  };
})();

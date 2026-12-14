/* Display resolution and crisp pixel-art scaling controls. */
(() => {
  'use strict';
  const STORAGE_RES = 'ZLegendsResolution';
  const STORAGE_CRISP = 'ZLegendsCrispPixels';
  const DEFAULT_MODE = 'hd';
  const VALID_MODES = new Set(['balanced', 'auto', 'hd', 'qhd']);

  function readMode() {
    try {
      const value = localStorage.getItem(STORAGE_RES);
      if (value && VALID_MODES.has(value)) return value;
    } catch (_) {}
    return DEFAULT_MODE;
  }

  function readCrisp() {
    try {
      const value = localStorage.getItem(STORAGE_CRISP);
      if (value === '0' || value === 'false') return false;
      if (value === '1' || value === 'true') return true;
    } catch (_) {}
    return true;
  }

  const mode = readMode();
  let crisp = readCrisp();

  function applyCanvasStyle() {
    if (typeof document === 'undefined') return;
    const canvas = document.getElementById('c2canvas');
    if (canvas?.classList) canvas.classList.toggle('pixelated', crisp);
  }

  function patchTexParameter(Ctor) {
    if (typeof Ctor === 'undefined' || !Ctor.prototype?.texParameteri) return;
    const orig = Ctor.prototype.texParameteri;
    Ctor.prototype.texParameteri = function (target, pname, param) {
      if (crisp && target === this.TEXTURE_2D && pname === this.TEXTURE_MAG_FILTER && param === this.LINEAR) {
        param = this.NEAREST;
      }
      return orig.call(this, target, pname, param);
    };
  }

  patchTexParameter(typeof WebGLRenderingContext !== 'undefined' ? WebGLRenderingContext : undefined);
  patchTexParameter(typeof WebGL2RenderingContext !== 'undefined' ? WebGL2RenderingContext : undefined);
  applyCanvasStyle();

  const oldSetSize = cr.runtime.prototype.setSize;
  cr.runtime.prototype.setSize = function (w, h, force) {
    if (crisp) this.linearSampling = false;
    if (w > 0 && h > 0 && this.original_width > 0 && this.original_height > 0) {
      const aspect = this.original_width / this.original_height;
      const fitWidth = Math.min(w, h * aspect);
      if (mode === 'hd') {
        // 1920x1027 at the game's 1084:580 aspect ratio.
        this.devicePixelRatio = 1920 / fitWidth;
        this.isRetina = true;
        this.wantFullscreenScalingQuality = true;
      } else if (mode === 'qhd') {
        // 2560x1370 at the game's 1084:580 aspect ratio.
        this.devicePixelRatio = 2560 / fitWidth;
        this.isRetina = true;
        this.wantFullscreenScalingQuality = true;
      } else if (mode === 'auto') {
        // Match display pixel ratio and never render below native 1084x580.
        const screenDpr = (typeof window !== 'undefined' && window.devicePixelRatio > 0) ? window.devicePixelRatio : 1;
        this.devicePixelRatio = Math.max(screenDpr, this.original_width / fitWidth);
        this.isRetina = true;
        this.wantFullscreenScalingQuality = true;
      }
    }
    return oldSetSize.call(this, w, h, force);
  };

  if (typeof window !== 'undefined') {
    window.ZLQuality = {
      mode,
      isCrisp: () => crisp,
      setCrisp(enabled) {
        crisp = !!enabled;
        try { localStorage.setItem(STORAGE_CRISP, crisp ? '1' : '0'); } catch (_) {}
        applyCanvasStyle();
        const runtime = window.cr_getC2Runtime?.();
        if (runtime) {
          runtime.linearSampling = !crisp;
          runtime.redraw = true;
        }
        return crisp;
      }
    };
  }
})();

/* Display resolution, texture filtering, and crisp scaling controls. */
(() => {
  'use strict';
  const STORAGE_RES = 'ZLegendsResolution';
  const STORAGE_FILTER = 'ZLegendsFilter';
  const DEFAULT_MODE = 'hd';
  const DEFAULT_FILTER = 'smooth';
  const VALID_MODES = new Set(['balanced', 'auto', 'hd', 'uhd']);
  const VALID_FILTERS = new Set(['smooth', 'crisp', 'retro']);

  function readMode() {
    try {
      const value = localStorage.getItem(STORAGE_RES);
      if (value === 'qhd') return 'uhd';
      if (value && VALID_MODES.has(value)) return value;
    } catch (_) {}
    return DEFAULT_MODE;
  }

  function readFilter() {
    try {
      const value = localStorage.getItem(STORAGE_FILTER);
      if (value && VALID_FILTERS.has(value)) return value;
    } catch (_) {}
    return DEFAULT_FILTER;
  }

  const mode = readMode();
  let filter = readFilter();

  function screenDpr() {
    if (typeof window !== 'undefined' && Number.isFinite(window.devicePixelRatio) && window.devicePixelRatio > 0) {
      return window.devicePixelRatio;
    }
    return 1;
  }

  function applyCanvasStyle() {
    if (typeof document === 'undefined') return;
    const canvas = document.getElementById('c2canvas');
    if (!canvas?.classList) return;
    let upscaling = false;
    if (filter !== 'smooth' && canvas.getBoundingClientRect && canvas.width > 0 && canvas.height > 0) {
      const rect = canvas.getBoundingClientRect();
      // Never use image-rendering: pixelated while downscaling a supersampled buffer;
      // nearest-neighbor downscaling drops pixels unevenly and looks jagged/broken.
      upscaling = rect.width > 0 && rect.height > 0 && canvas.width <= rect.width + 0.5 && canvas.height <= rect.height + 0.5;
    }
    canvas.classList.toggle('pixelated', filter !== 'smooth' && upscaling);
  }

  function patchGetContext() {
    if (typeof HTMLCanvasElement === 'undefined' || !HTMLCanvasElement.prototype?.getContext) return;
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, attrs) {
      if ((type === 'webgl' || type === 'webgl2' || type === 'experimental-webgl') &&
          mode !== 'balanced' && filter === 'smooth') {
        attrs = Object.assign({}, attrs, { antialias: true });
      }
      return orig.call(this, type, attrs);
    };
  }

  function patchTexParameter(Ctor) {
    if (typeof Ctor === 'undefined' || !Ctor.prototype?.texParameteri) return;
    const orig = Ctor.prototype.texParameteri;
    Ctor.prototype.texParameteri = function (target, pname, param) {
      if (target === this.TEXTURE_2D) {
        if (filter === 'smooth') {
          if (pname === this.TEXTURE_MAG_FILTER && param === this.NEAREST) param = this.LINEAR;
          if (pname === this.TEXTURE_MIN_FILTER && param === this.NEAREST) param = this.LINEAR;
        } else if (filter === 'crisp') {
          if (pname === this.TEXTURE_MAG_FILTER && param === this.LINEAR) param = this.NEAREST;
          if (pname === this.TEXTURE_MIN_FILTER && param === this.NEAREST) param = this.LINEAR;
        } else if (filter === 'retro') {
          if (pname === this.TEXTURE_MAG_FILTER && param === this.LINEAR) param = this.NEAREST;
          if (pname === this.TEXTURE_MIN_FILTER && param === this.LINEAR) param = this.NEAREST;
        }
      }
      return orig.call(this, target, pname, param);
    };
  }

  patchGetContext();
  patchTexParameter(typeof WebGLRenderingContext !== 'undefined' ? WebGLRenderingContext : undefined);
  patchTexParameter(typeof WebGL2RenderingContext !== 'undefined' ? WebGL2RenderingContext : undefined);
  applyCanvasStyle();

  const oldSetSize = cr.runtime.prototype.setSize;
  cr.runtime.prototype.setSize = function (w, h, force) {
    this.linearSampling = filter === 'smooth';
    if (w > 0 && h > 0 && this.original_width > 0 && this.original_height > 0) {
      const aspect = this.original_width / this.original_height;
      const fitWidth = Math.min(w, h * aspect);
      const dpr = screenDpr();
      if (mode === 'hd') {
        // Minimum 1920x1027 (1080p) and up to 2560px wide on HiDPI/1440p screens.
        const targetW = Math.max(1920, Math.min(2560, Math.round(fitWidth * dpr)));
        this.devicePixelRatio = targetW / fitWidth;
        this.isRetina = true;
        this.wantFullscreenScalingQuality = true;
      } else if (mode === 'uhd') {
        // Minimum 2560x1370 (1440p) and up to 3840px wide on 4K/HiDPI screens.
        const targetW = Math.max(2560, Math.min(3840, Math.round(fitWidth * dpr)));
        this.devicePixelRatio = targetW / fitWidth;
        this.isRetina = true;
        this.wantFullscreenScalingQuality = true;
      } else if (mode === 'auto') {
        // Match display pixel ratio and never render below native 1084x580.
        this.devicePixelRatio = Math.max(dpr, this.original_width / fitWidth);
        this.isRetina = true;
        this.wantFullscreenScalingQuality = true;
      }
    }
    const result = oldSetSize.call(this, w, h, force);
    applyCanvasStyle();
    return result;
  };

  if (typeof window !== 'undefined') {
    if (typeof window.addEventListener === 'function') {
      window.addEventListener('resize', applyCanvasStyle);
    }
    window.ZLQuality = {
      mode,
      filter: () => filter,
      setFilter(next) {
        filter = VALID_FILTERS.has(next) ? next : DEFAULT_FILTER;
        try { localStorage.setItem(STORAGE_FILTER, filter); } catch (_) {}
        const runtime = window.cr_getC2Runtime?.();
        if (runtime) {
          runtime.linearSampling = filter === 'smooth';
          runtime.redraw = true;
        }
        applyCanvasStyle();
        return filter;
      }
    };
  }
})();

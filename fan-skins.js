/* Optional player-only fan costumes, rendered over the existing fusion fighters. */
(() => {
  'use strict';
  const settings = { lol: { type: 't57', prefix: 'vegettossjblue_' }, ndx: { type: 't56', prefix: 'gogetassjblue_' } };
  let selected = 'original';
  const cache = new Map();
  const sprite = cr.plugins_.Sprite.prototype.Instance.prototype;
  const drawGL = sprite.drawGL;
  const draw2d = sprite.draw;
  function match(instance) {
    const skin = settings[selected];
    const frame = instance.curFrame;
    if (!skin || instance.runtime.running_layout?.name !== 'Cena De Luta' || instance.type.name !== skin.type || !frame) return null;
    const name = frame.texture_file;
    if (!name || !name.startsWith('images/' + skin.prefix) || !name.endsWith('.png')) return null;
    return name.slice('images/'.length);
  }
  function get(instance) {
    const name = match(instance);
    if (!name) return null;
    let entry = cache.get(name);
    if (!entry) {
      const img = new Image();
      entry = { img, ready: false, texture: null, failed: false };
      cache.set(name, entry);
      img.onload = () => { entry.ready = true; instance.runtime.redraw = true; };
      img.onerror = () => { entry.failed = true; console.error('Could not load fan costume sprite:', name); };
      img.src = 'fan-sprites/' + name;
    }
    return entry.ready ? entry : null;
  }
  sprite.drawGL = function (glw) {
    const entry = get(this);
    if (!entry) return drawGL.call(this, glw);
    if (!entry.texture) entry.texture = glw.loadTexture(entry.img, false, this.runtime.linearSampling, this.curFrame.pixelformat);
    const old = this.curWebGLTexture;
    this.curWebGLTexture = entry.texture;
    try { return drawGL.call(this, glw); }
    finally { this.curWebGLTexture = old; }
  };
  sprite.draw = function (ctx) {
    const entry = get(this);
    if (!entry) return draw2d.call(this, ctx);
    const old = this.curFrame.texture_img;
    this.curFrame.texture_img = entry.img;
    try { return draw2d.call(this, ctx); }
    finally { this.curFrame.texture_img = old; }
  };
  function clearTextures() {
    const runtime = window.cr_getC2Runtime?.();
    if (runtime?.glwrap) for (const entry of cache.values()) if (entry.texture) runtime.glwrap.deleteTexture(entry.texture);
    cache.clear();
    if (runtime) runtime.redraw = true;
  }
  window.ZLFanSkins = {
    set(name) {
      const next = settings[name] ? name : 'original';
      if (selected !== next) { clearTextures(); selected = next; }
      return selected;
    },
    status() { return { selected, textures: [...cache.entries()].map(([name, e]) => ({name, ready:e.ready, uploaded:!!e.texture, failed:e.failed})) }; }
  };
  document.getElementById('c2canvas').addEventListener('webglcontextlost', () => { for (const entry of cache.values()) entry.texture = null; });
})();

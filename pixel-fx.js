/* Fast real-time 4-zone pixel-art material remapper for Z Legends 3: NDX Overdrive Edition.
   Separates HAIR, GI/OUTFIT, SASH/BOOTS/TRIM, SKIN, EYE-WHITES, and SEL-OUT LINEWORK using
   precomputed 256-entry RGB Uint8Array LUTs so every modded character has distinct hair color,
   outfit armor, trim accents, crisp highlights, and glowing energy attacks!
   Also provides transformEnergyImage(img, aura1, aura2) so real Construct 2 auras, beams, ki spheres,
   slashes, lightning, and explosions GLOW brightly in the form's true aura colors instead of getting
   darkened by the fighter's outfit palette. */
(() => {
  'use strict';

  const lutCache = new WeakMap();
  const energyLutCache = new Map();

  function lerpByte(a, b, t) {
    const k = t < 0 ? 0 : (t > 1 ? 1 : t);
    return (a + (b - a) * k) & 255;
  }

  function isSkinRgb(r, g, b) {
    if (b < 58 || g < 68 || r <= g || g <= b) return false;
    const mx = r;
    const mn = b;
    if (mx < 100 || mx - mn < 20) return false;
    const rb = r - b;
    const rg = r - g;
    return rb >= 24 && rb <= 128 && rg >= 8 && rg <= 92 && (g - b) <= 78;
  }

  function buildRampLut(stops) {
    const rArr = new Uint8Array(256);
    const gArr = new Uint8Array(256);
    const bArr = new Uint8Array(256);
    const dark = stops[0], mid = stops[1], lit = stops[2];
    for (let v = 0; v < 256; v++) {
      const lum = v / 255;
      if (lum < 0.55) {
        const t = lum / 0.55;
        rArr[v] = lerpByte(dark[0], mid[0], t);
        gArr[v] = lerpByte(dark[1], mid[1], t);
        bArr[v] = lerpByte(dark[2], mid[2], t);
      } else {
        const t = (lum - 0.55) / 0.45;
        rArr[v] = lerpByte(mid[0], lit[0], t);
        gArr[v] = lerpByte(mid[1], lit[1], t);
        bArr[v] = lerpByte(mid[2], lit[2], t);
      }
    }
    return { r: rArr, g: gArr, b: bArr };
  }

  function getPaletteLuts(pal) {
    let cached = lutCache.get(pal);
    if (cached) return cached;
    const giStops = Array.isArray(pal.gi) ? pal.gi : [pal.dark, pal.mid, pal.lit];
    const hairStops = Array.isArray(pal.hair) ? pal.hair : [pal.dark, pal.lit, pal.rim || pal.lit];
    const trimStops = Array.isArray(pal.trim_ramp)
      ? pal.trim_ramp
      : [pal.dark, pal.trim, pal.lit];
    const splitR = pal.split_right || null;
    const rightStops = splitR ? [pal.dark, splitR.mid, splitR.lit] : null;
    cached = {
      gi: buildRampLut(giStops),
      hair: buildRampLut(hairStops),
      trim: buildRampLut(trimStops),
      right: rightStops ? buildRampLut(rightStops) : null,
      splitR,
      hairGlow: Array.isArray(pal.hair_glow) ? pal.hair_glow : (pal.rim || pal.lit),
    };
    lutCache.set(pal, cached);
    return cached;
  }

  function getEnergyLut(aura1, aura2) {
    const a1 = Array.isArray(aura1) ? aura1 : [110, 240, 255];
    const a2 = Array.isArray(aura2) ? aura2 : [255, 212, 92];
    const key = `${a1[0]},${a1[1]},${a1[2]}|${a2[0]},${a2[1]},${a2[2]}`;
    let cached = energyLutCache.get(key);
    if (cached) return cached;
    if (energyLutCache.size > 64) energyLutCache.clear();
    const rArr = new Uint8Array(256);
    const gArr = new Uint8Array(256);
    const bArr = new Uint8Array(256);
    for (let v = 0; v < 256; v++) {
      const lum = v / 255;
      if (lum < 0.35) {
        const t = lum / 0.35;
        rArr[v] = lerpByte(a2[0] * 0.45, a2[0], t);
        gArr[v] = lerpByte(a2[1] * 0.45, a2[1], t);
        bArr[v] = lerpByte(a2[2] * 0.45, a2[2], t);
      } else if (lum < 0.72) {
        const t = (lum - 0.35) / 0.37;
        rArr[v] = lerpByte(a2[0], a1[0], t);
        gArr[v] = lerpByte(a2[1], a1[1], t);
        bArr[v] = lerpByte(a2[2], a1[2], t);
      } else {
        const t = (lum - 0.72) / 0.28;
        rArr[v] = lerpByte(a1[0], 255, t * 0.92);
        gArr[v] = lerpByte(a1[1], 255, t * 0.92);
        bArr[v] = lerpByte(a1[2], 255, t * 0.92);
      }
    }
    cached = { r: rArr, g: gArr, b: bArr };
    energyLutCache.set(key, cached);
    return cached;
  }

  // Classify a pixel into 'hair' | 'trim' | 'gi' so hair, outfit, and belt/boots transform separately!
  function isHairPixel(r, g, b, lum, mx, mn, baseHair, yFrac, isPortrait) {
    if (!baseHair || baseHair === 'bald' || baseHair === 'horn') return false;
    const sat = mx > 0 ? (mx - mn) / mx : 0;
    if (baseHair === 'gold') {
      return r >= 130 && g >= 100 && b <= g * 0.80 && (r - b) >= 38 && sat >= 0.30;
    }
    if (baseHair === 'blue') {
      return b >= 105 && b >= r + 18 && g >= r + 6 && sat >= 0.26;
    }
    if (baseHair === 'pink') {
      return r >= 118 && b >= 84 && g <= Math.min(r, b) * 0.88 && sat >= 0.24;
    }
    if (baseHair === 'green') {
      return g >= 104 && g >= r + 10 && g >= b + 12 && sat >= 0.26;
    }
    if (baseHair === 'purple') {
      return r >= 68 && b >= 95 && g <= Math.min(r, b) * 0.84 && sat >= 0.26;
    }
    if (baseHair === 'red') {
      return r >= 118 && (r - g) >= 35 && (r - b) >= 32 && sat >= 0.30;
    }
    if (baseHair === 'silver' || baseHair === 'white') {
      return sat <= 0.26 && lum >= 108 && lum < 232;
    }
    if (baseHair === 'black') {
      // On single portraits, focus upper head band so pants/boots stay distinct as gi/trim.
      if (isPortrait && yFrac > 0.56) return false;
      return mx > 28 && lum <= 96 && sat <= 0.44;
    }
    return false;
  }

  function isTrimPixel(r, g, b, mx, mn, baseHair) {
    const sat = mx > 0 ? (mx - mn) / mx : 0;
    if (sat < 0.38) return false;
    // Warm sash/belt/orange gi highlights (when fighter's hair isn't gold/red)
    if (baseHair !== 'gold' && baseHair !== 'red' && (r - b) > 38 && r > 90) return true;
    // Royal blue/cyan sash/undershirt/wristbands/boots (when fighter's hair isn't blue)
    if (baseHair !== 'blue' && (b - r) > 42 && b > 95) return true;
    // Strong magenta/violet accent trim (when fighter's hair isn't pink/purple)
    if (baseHair !== 'pink' && baseHair !== 'purple' && r > 110 && b > 90 && g < 85) return true;
    return false;
  }

  function remapRgbaBuffer(data, w, h, pal, optsOrCutscene) {
    if (!data || !pal) return;
    const opts = typeof optsOrCutscene === 'object' && optsOrCutscene !== null
      ? optsOrCutscene
      : { isCutscene: !!optsOrCutscene };
    const isCutscene = !!opts.isCutscene;
    const isPortrait = !!opts.isPortrait;
    const baseHair = opts.baseHair || '';
    const ol = pal.outline, rim = pal.rim;
    const keepSkin = pal.keep_skin !== false;
    const luts = getPaletteLuts(pal);
    const { gi, hair, trim, right, splitR, hairGlow } = luts;
    // Only split left/right on compact single-character portraits; multi-frame sprite sheets
    // (w > 128) must NEVER be sliced down the middle of the atlas!
    const useSplit = !!(splitR && right && (isPortrait || w <= 128));
    const splitX = useSplit ? (w >> 1) : -1;
    const len = data.length;
    const rowStride = w * 4;
    const rimAmt = isCutscene ? 112 : 84;
    const invRim = 256 - rimAmt;
    const doRim = (w * h) <= (1024 * 1024);

    for (let i = 0; i < len; i += 4) {
      const a = data[i + 3];
      if (a < 16) continue;
      const r = data[i], g = data[i + 1], b = data[i + 2];
      const mx = r > g ? (r > b ? r : b) : (g > b ? g : b);
      // 1) Crisp sel-out dark outlines (tinted to match form instead of dead #000)
      if (mx <= 30) {
        data[i] = ol[0]; data[i + 1] = ol[1]; data[i + 2] = ol[2];
        continue;
      }
      const mn = r < g ? (r < b ? r : b) : (g < b ? g : b);
      const lum = (r * 77 + g * 150 + b * 29) >> 8;
      // 2) Preserve crisp bright sclera / teeth / impact flashes
      if (lum >= 232 && (mx - mn) <= 30) continue;
      // 3) Preserve natural warm peach anime skin on keepSkin forms
      if (keepSkin && isSkinRgb(r, g, b)) continue;

      const px = i >> 2;
      const x = px % w;
      const yFrac = ((px / w) | 0) / (h || 1);
      let nr, ng, nb;
      let zoneRim = rim;

      if (useSplit && x >= splitX) {
        nr = right.r[lum]; ng = right.g[lum]; nb = right.b[lum];
        zoneRim = splitR.rim || rim;
      } else if (isHairPixel(r, g, b, lum, mx, mn, baseHair, yFrac, isPortrait)) {
        // Boost dark base-hair luminance slightly so black->Silver/Gold/Rose hair actually reads bright!
        const hLum = baseHair === 'black' ? Math.min(255, (lum * 2 + 64)) : lum;
        nr = hair.r[hLum]; ng = hair.g[hLum]; nb = hair.b[hLum];
        zoneRim = hairGlow;
      } else if (isTrimPixel(r, g, b, mx, mn, baseHair)) {
        nr = trim.r[lum]; ng = trim.g[lum]; nb = trim.b[lum];
      } else {
        nr = gi.r[lum]; ng = gi.g[lum]; nb = gi.b[lum];
      }

      if (doRim && a >= 190) {
        const leftEmpty = x === 0 || data[i - 1] < 120;
        const topEmpty = i < rowStride || data[i - rowStride + 3] < 120;
        if (leftEmpty || topEmpty) {
          nr = (nr * invRim + zoneRim[0] * rimAmt) >> 8;
          ng = (ng * invRim + zoneRim[1] * rimAmt) >> 8;
          nb = (nb * invRim + zoneRim[2] * rimAmt) >> 8;
        }
      }
      data[i] = nr; data[i + 1] = ng; data[i + 2] = nb;
    }
  }

  function remapEnergyBuffer(data, aura1, aura2) {
    if (!data) return;
    const lut = getEnergyLut(aura1, aura2);
    const len = data.length;
    for (let i = 0; i < len; i += 4) {
      const a = data[i + 3];
      if (a < 10) continue;
      const r = data[i], g = data[i + 1], b = data[i + 2];
      const lum = (r * 77 + g * 150 + b * 29) >> 8;
      // Bright emissive mapping preserves white cores and punches aura color cleanly
      const eLum = Math.min(255, (lum * 295) >> 8);
      data[i] = lut.r[eLum];
      data[i + 1] = lut.g[eLum];
      data[i + 2] = lut.b[eLum];
    }
  }

  function buildCanvasCopy(img, pal, opts) {
    if (typeof document === 'undefined' || !document.createElement || !img) return null;
    if (img.complete === false) return null;
    const natW = img.naturalWidth || img.width || 0;
    const natH = img.naturalHeight || img.height || 0;
    if (!(natW > 0 && natH > 0)) return null;

    const sx = opts && opts.sx > 0 ? Math.min(natW - 1, Math.floor(opts.sx)) : 0;
    const sy = opts && opts.sy > 0 ? Math.min(natH - 1, Math.floor(opts.sy)) : 0;
    const sw = opts && opts.sw > 0 ? Math.min(natW - sx, Math.ceil(opts.sw)) : natW;
    const sh = opts && opts.sh > 0 ? Math.min(natH - sy, Math.ceil(opts.sh)) : natH;
    if (!(sw > 0 && sh > 0)) return null;

    try {
      const canvas = document.createElement('canvas');
      canvas.width = sw;
      canvas.height = sh;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return null;
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
      const imgData = ctx.getImageData(0, 0, sw, sh);
      if (opts && opts.energy) {
        remapEnergyBuffer(imgData.data, opts.aura1, opts.aura2);
      } else {
        if (!pal) return null;
        remapRgbaBuffer(imgData.data, sw, sh, pal, opts);
      }
      ctx.putImageData(imgData, 0, 0);
      return canvas;
    } catch (_) {
      return null;
    }
  }

  window.ZLPixelFX = {
    isSkinRgb,
    isHairPixel,
    remapRgbaBuffer,
    remapEnergyBuffer,
    transformImage: (img, pal, optsOrCutscene) =>
      buildCanvasCopy(img, pal, typeof optsOrCutscene === 'object' && optsOrCutscene ? optsOrCutscene : { isCutscene: !!optsOrCutscene }),
    transformSubRect: (img, pal, sx, sy, sw, sh, optsOrCutscene) => {
      const extra = typeof optsOrCutscene === 'object' && optsOrCutscene ? optsOrCutscene : { isCutscene: !!optsOrCutscene };
      return buildCanvasCopy(img, pal, Object.assign({ sx, sy, sw, sh }, extra));
    },
    transformEnergyImage: (img, aura1, aura2) =>
      buildCanvasCopy(img, null, { energy: true, aura1, aura2 }),
  };
})();

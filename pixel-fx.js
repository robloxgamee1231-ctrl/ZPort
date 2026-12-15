/* Fast real-time 5-zone pixel-art material remapper for Z Legends 3: NDX Overdrive Edition.
   Separates HAIR, GI/OUTFIT, SASH/BOOTS/TRIM, SKIN (with optional translucent aura tint),
   EYE-WHITES, and crisp SEL-OUT INK using precomputed 256-entry 4-stop anime cel-shaded RGB LUTs
   matching fan_sprites.py identically!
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

  function celCurve(t) {
    const k = t < 0 ? 0 : (t > 1 ? 1 : t);
    return k * k * (3 - 2 * k);
  }

  function isInkOutline(r, g, b, lum, mx, mn) {
    return lum <= 24 || (mx <= 34 && (mx - mn) <= 12);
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
    const has4 = Array.isArray(stops) && stops.length >= 4;
    for (let v = 0; v < 256; v++) {
      const lum = v / 255;
      let s0, s1, t;
      if (has4) {
        if (lum < 0.28) {
          s0 = stops[0]; s1 = stops[1]; t = celCurve(lum / 0.28);
        } else if (lum < 0.62) {
          s0 = stops[1]; s1 = stops[2]; t = celCurve((lum - 0.28) / 0.34);
        } else {
          s0 = stops[2]; s1 = stops[3]; t = celCurve((lum - 0.62) / 0.38);
        }
      } else {
        if (lum < 0.52) {
          s0 = stops[0]; s1 = stops[1]; t = celCurve(lum / 0.52);
        } else {
          s0 = stops[1]; s1 = stops[2]; t = celCurve((lum - 0.52) / 0.48);
        }
      }
      rArr[v] = lerpByte(s0[0], s1[0], t);
      gArr[v] = lerpByte(s0[1], s1[1], t);
      bArr[v] = lerpByte(s0[2], s1[2], t);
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
    const rightStops = splitR
      ? (Array.isArray(splitR.hair) ? splitR.hair : [pal.dark, splitR.mid, splitR.lit])
      : null;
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
      if (lum < 0.30) {
        const t = celCurve(lum / 0.30);
        rArr[v] = lerpByte(a2[0] * 0.52, a2[0], t);
        gArr[v] = lerpByte(a2[1] * 0.52, a2[1], t);
        bArr[v] = lerpByte(a2[2] * 0.52, a2[2], t);
      } else if (lum < 0.68) {
        const t = celCurve((lum - 0.30) / 0.38);
        rArr[v] = lerpByte(a2[0], a1[0], t);
        gArr[v] = lerpByte(a2[1], a1[1], t);
        bArr[v] = lerpByte(a2[2], a1[2], t);
      } else {
        const t = (lum - 0.68) / 0.32;
        rArr[v] = lerpByte(a1[0], 255, Math.min(1, t * 1.05));
        gArr[v] = lerpByte(a1[1], 255, Math.min(1, t * 1.05));
        bArr[v] = lerpByte(a1[2], 255, Math.min(1, t * 1.05));
      }
    }
    cached = { r: rArr, g: gArr, b: bArr };
    energyLutCache.set(key, cached);
    return cached;
  }

  function isHairPixel(r, g, b, lum, mx, mn, baseHair, yFrac, isPortrait) {
    if (!baseHair || baseHair === 'bald' || baseHair === 'horn') return false;
    if (isPortrait && yFrac > 0.64) return false;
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
      if (isPortrait && yFrac > 0.54) return false;
      return lum > 22 && lum <= 84 && sat <= 0.36 && r <= g + 16;
    }
    return false;
  }

  function isTrimPixel(r, g, b, mx, mn, baseHair) {
    const sat = mx > 0 ? (mx - mn) / mx : 0;
    if (sat < 0.34) return false;
    if (baseHair !== 'gold' && baseHair !== 'red' && (r - b) > 36 && r >= g - 12 && r > 86) return true;
    if (baseHair !== 'blue' && (b - r) > 36 && b > 86 && g <= b + 18) return true;
    if (baseHair !== 'pink' && baseHair !== 'purple' && r > 96 && b > 86 && g < Math.min(r, b) * 0.85) return true;
    return false;
  }

  function hairLumBoost(lum, baseHair) {
    if (baseHair === 'black') return Math.min(255, Math.round(lum * 2.15 + 62));
    if (baseHair === 'silver' || baseHair === 'white') {
      return Math.max(0, Math.min(255, Math.round((lum - 90) * 1.45 + 75)));
    }
    return Math.min(255, Math.round(lum * 1.12 + 12));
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
    const skinTint = Array.isArray(pal.skin_tint) && pal.skin_tint.length >= 4 ? pal.skin_tint : null;
    const luts = getPaletteLuts(pal);
    const { gi, hair, trim, right, splitR, hairGlow } = luts;
    const len = data.length;
    const rowStride = w * 4;
    const useSplit = !!(splitR && right && (isPortrait || w <= 128));
    let splitBaseCx = w * 0.5;
    if (useSplit && !isPortrait && baseHair && baseHair !== 'bald' && baseHair !== 'horn') {
      let minHx = w, maxHx = -1;
      const headH = Math.max(6, (h * 0.62) | 0);
      for (let py = 0; py < headH; py++) {
        const yF = py / (h || 1);
        const rowOff = py * rowStride;
        for (let px = 0; px < w; px++) {
          const idx = rowOff + (px << 2);
          if (data[idx + 3] < 16) continue;
          const r = data[idx], g = data[idx + 1], b = data[idx + 2];
          const mx = r > g ? (r > b ? r : b) : (g > b ? g : b);
          const mn = r < g ? (r < b ? r : b) : (g < b ? g : b);
          const lum = (r * 77 + g * 150 + b * 29) >> 8;
          if (isInkOutline(r, g, b, lum, mx, mn)) continue;
          if (keepSkin && isSkinRgb(r, g, b)) continue;
          if (isHairPixel(r, g, b, lum, mx, mn, baseHair, yF, false)) {
            if (px < minHx) minHx = px;
            if (px > maxHx) maxHx = px;
          }
        }
      }
      if (maxHx >= minHx) splitBaseCx = (minHx + maxHx) * 0.5;
    }
    const rimAmt = isCutscene ? 128 : 112;
    const invRim = 256 - rimAmt;
    const doRim = (w * h) <= (1024 * 1024);

    for (let i = 0; i < len; i += 4) {
      const a = data[i + 3];
      if (a < 16) continue;
      const r = data[i], g = data[i + 1], b = data[i + 2];
      const mx = r > g ? (r > b ? r : b) : (g > b ? g : b);
      const mn = r < g ? (r < b ? r : b) : (g < b ? g : b);
      const lum = (r * 77 + g * 150 + b * 29) >> 8;

      // 1) Preserve bright sclera / teeth / impact flashes
      if (lum >= 232 && (mx - mn) <= 30) continue;
      // 2) Crisp sel-out dark ink outlines
      if (isInkOutline(r, g, b, lum, mx, mn)) {
        data[i] = ol[0]; data[i + 1] = ol[1]; data[i + 2] = ol[2];
        continue;
      }
      // 3) Preserve natural warm peach skin (with optional translucent aura blush!)
      if (keepSkin && isSkinRgb(r, g, b)) {
        if (skinTint) {
          const amt = skinTint[3];
          data[i] = lerpByte(r, skinTint[0], amt);
          data[i + 1] = lerpByte(g, skinTint[1], amt);
          data[i + 2] = lerpByte(b, skinTint[2], amt);
        }
        continue;
      }

      const px = i >> 2;
      const x = px % w;
      const y = (px / w) | 0;
      const yFrac = y / (h || 1);
      let nr, ng, nb;
      let zoneRim = rim;

      if (isHairPixel(r, g, b, lum, mx, mn, baseHair, yFrac, isPortrait)) {
        const hLum = hairLumBoost(lum, baseHair);
        nr = hair.r[hLum]; ng = hair.g[hLum]; nb = hair.b[hLum];
        if (useSplit) {
          const splitCx = splitBaseCx + Math.sin(y * 0.28) * 1.9 - (y - (isPortrait ? 14 : h * 0.22)) * 0.08;
          const dx = x - splitCx;
          if (dx >= 1.2) {
            nr = right.r[hLum]; ng = right.g[hLum]; nb = right.b[hLum];
            zoneRim = splitR.rim || rim;
          } else if (dx > -1.2) {
            const blend = (dx + 1.2) / 2.4;
            nr = lerpByte(nr, right.r[hLum], blend);
            ng = lerpByte(ng, right.g[hLum], blend);
            nb = lerpByte(nb, right.b[hLum], blend);
          }
        } else {
          zoneRim = hairGlow;
        }
      } else if (isTrimPixel(r, g, b, mx, mn, baseHair)) {
        nr = trim.r[lum]; ng = trim.g[lum]; nb = trim.b[lum];
      } else {
        nr = gi.r[lum]; ng = gi.g[lum]; nb = gi.b[lum];
      }

      if (doRim && a >= 180) {
        const leftEmpty = x === 0 || data[i - 1] < 110;
        const topEmpty = i < rowStride || data[i - rowStride + 3] < 110;
        const rightEmpty = x + 1 >= w || data[i + 7] < 110;
        if (leftEmpty || topEmpty) {
          nr = (nr * invRim + zoneRim[0] * rimAmt) >> 8;
          ng = (ng * invRim + zoneRim[1] * rimAmt) >> 8;
          nb = (nb * invRim + zoneRim[2] * rimAmt) >> 8;
        } else if (rightEmpty) {
          nr = (nr * 196 + rim[0] * 60) >> 8;
          ng = (ng * 196 + rim[1] * 60) >> 8;
          nb = (nb * 196 + rim[2] * 60) >> 8;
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
      // Rich high-energy emissive curve preserves blinding white cores & saturated outer flames
      const eLum = Math.min(255, (lum * 316) >> 8);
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

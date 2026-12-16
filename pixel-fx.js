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
    // Preserve true dark ink linework (black/charcoal/brown/maroon) without swallowing dark navy cloth!
    return lum <= 28 || (mx <= 46 && (mx - mn) <= 16);
  }

  function isSkinRgb(r, g, b) {
    if (b < 42 || g < 54 || r <= g || g <= b) return false;
    const mx = r;
    const mn = b;
    if (mx < 86 || mx - mn < 20) return false;
    const rb = r - b;
    const rg = r - g;
    return rb >= 20 && rb <= 132 && rg >= 8 && rg <= 96 && (g - b) <= 82;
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
      return lum > 18 && lum <= 90 && sat <= 0.36 && r <= g + 16;
    }
    return false;
  }

  function hueBucket(r, g, b, mx, mn) {
    const sat = mx > 0 ? (mx - mn) / mx : 0;
    if (sat < 0.30 || mx < 45) return 'neutral';
    if ((r - b) > 36 && r >= g - 12 && r > 86) return 'warm';
    if ((b - r) >= 20 && b > 48 && g <= b + 18) return 'cool';
    if (r > 96 && b > 86 && g < Math.min(r, b) * 0.85) return 'magenta';
    if (g > r + 18 && g > b + 12 && g > 84) return 'green';
    return 'neutral';
  }

  function isTrimPixel(r, g, b, mx, mn, baseHair, giBucket) {
    const sat = mx > 0 ? (mx - mn) / mx : 0;
    if (sat < 0.30) return false;
    const hb = hueBucket(r, g, b, mx, mn);
    if (hb === 'neutral') return false;
    if (giBucket) return hb !== giBucket;
    if (sat < 0.34) return false;
    return true;
  }

  function hairLumBoost(lum, baseHair) {
    if (baseHair === 'black') return Math.min(255, Math.round(lum * 1.85 + 78));
    if (baseHair === 'silver' || baseHair === 'white') {
      return Math.max(0, Math.min(255, Math.round((lum - 90) * 1.38 + 65)));
    }
    return Math.min(255, Math.round(lum * 1.06));
  }

  function remapRgbaBuffer(data, w, h, pal, optsOrCutscene) {
    if (!data || !pal) return;
    const opts = typeof optsOrCutscene === 'object' && optsOrCutscene !== null
      ? optsOrCutscene
      : { isCutscene: !!optsOrCutscene };
    const isPortrait = !!opts.isPortrait;
    const baseHair = opts.baseHair || '';
    const hasHair = !!(baseHair && baseHair !== 'bald' && baseHair !== 'horn');
    const keepSkin = true;
    const luts = getPaletteLuts(pal);
    const { hair, gi, trim, right, splitR, hairGlow } = luts;
    const isOrangeNamek = !!(opts.paletteMode === 'orange-namek' || (pal.hair && pal.hair[2] && pal.hair[2][0] > 235 && pal.hair[2][1] > 140 && pal.gi && pal.gi[2] && pal.gi[2][2] > pal.gi[2][1] + 80));
    const rowStride = w * 4;

    // 1) Find tight opaque pose bounds & upper face (skin) anchor.
    let bx0 = w, by0 = h, bx1 = -1, by1 = -1;
    for (let py = 0; py < h; py++) {
      const rowOff = py * rowStride;
      for (let px = 0; px < w; px++) {
        if (data[rowOff + (px << 2) + 3] >= 16) {
          if (px < bx0) bx0 = px;
          if (px > bx1) bx1 = px;
          if (py < by0) by0 = py;
          if (py > by1) by1 = py;
        }
      }
    }
    if (bx1 < bx0 || by1 < by0) return;
    const bh = by1 - by0 + 1;
    const skinScanY1 = Math.min(by1 + 1, by0 + Math.max(8, Math.round(bh * (isPortrait ? 0.65 : 0.44))));
    let faceMinX = w, faceMaxX = -1, faceMinY = h, faceMaxY = -1, skinCount = 0;
    for (let py = by0; py < skinScanY1; py++) {
      const rowOff = py * rowStride;
      let rowSkin = 0;
      let rowMinX = w, rowMaxX = -1;
      for (let px = bx0; px <= bx1; px++) {
        const idx = rowOff + (px << 2);
        if (data[idx + 3] < 16) continue;
        if (isSkinRgb(data[idx], data[idx + 1], data[idx + 2])) {
          rowSkin++;
          if (px < rowMinX) rowMinX = px;
          if (px > rowMaxX) rowMaxX = px;
        }
      }
      if (rowSkin >= 2) {
        skinCount += rowSkin;
        if (rowMinX < faceMinX) faceMinX = rowMinX;
        if (rowMaxX > faceMaxX) faceMaxX = rowMaxX;
        if (py < faceMinY) faceMinY = py;
        faceMaxY = py;
      } else if (skinCount >= 8 && py - faceMaxY >= 2) {
        break;
      }
    }
    const hairCutY = isPortrait
      ? by0 + Math.round(bh * 0.62)
      : (skinCount >= 8
          ? Math.min(by0 + Math.round(bh * 0.42), faceMaxY + 1)
          : by0 + Math.round(bh * 0.30));
    const faceCx = skinCount >= 8 ? (faceMinX + faceMaxX) * 0.5 : (bx0 + bx1) * 0.5;
    const faceHalfSpan = skinCount >= 8 ? Math.max(12, Math.round((faceMaxX - faceMinX + 1) * 2.1)) : Math.max(12, Math.round((bx1 - bx0 + 1) * 0.6));
    const hairX0 = Math.max(bx0, Math.floor(faceCx - faceHalfSpan));
    const hairX1 = Math.min(bx1, Math.ceil(faceCx + faceHalfSpan));

    const useSplit = !!(hasHair && splitR && right && (isPortrait || w <= 160));
    let splitBaseCx = faceCx;
    if (useSplit) {
      let minHx = w, maxHx = -1;
      for (let py = by0; py < Math.min(h, hairCutY); py++) {
        const yF = (py - by0) / (bh || 1);
        const rowOff = py * rowStride;
        for (let px = hairX0; px <= hairX1; px++) {
          const idx = rowOff + (px << 2);
          if (data[idx + 3] < 16) continue;
          const r = data[idx], g = data[idx + 1], b = data[idx + 2];
          const mx = r > g ? (r > b ? r : b) : (g > b ? g : b);
          const mn = r < g ? (r < b ? r : b) : (g < b ? g : b);
          const lum = (r * 77 + g * 150 + b * 29) >> 8;
          if (isInkOutline(r, g, b, lum, mx, mn)) continue;
          if (keepSkin && isSkinRgb(r, g, b)) continue;
          if (isHairPixel(r, g, b, lum, mx, mn, baseHair, yF, isPortrait)) {
            if (px < minHx) minHx = px;
            if (px > maxHx) maxHx = px;
          }
        }
      }
      if (maxHx >= minHx) splitBaseCx = (minHx + maxHx) * 0.5;
    }

    // Detect dominant chromatic outfit hue bucket across non-hair body pixels.
    const counts = { warm: 0, cool: 0, magenta: 0, green: 0 };
    let totalCloth = 0;
    for (let py = by0; py <= by1; py++) {
      const yFrac = (py - by0) / (bh || 1);
      const rowOff = py * rowStride;
      for (let px = bx0; px <= bx1; px++) {
        const i = rowOff + (px << 2);
        if (data[i + 3] < 16) continue;
        const r = data[i], g = data[i + 1], b = data[i + 2];
        const mx = r > g ? (r > b ? r : b) : (g > b ? g : b);
        const mn = r < g ? (r < b ? r : b) : (g < b ? g : b);
        const lum = (r * 77 + g * 150 + b * 29) >> 8;
        if (lum >= 244 && (mx - mn) <= 16) continue;
        if (isInkOutline(r, g, b, lum, mx, mn)) continue;
        if (keepSkin && isSkinRgb(r, g, b)) continue;
        if (hasHair && py < hairCutY && px >= hairX0 && px <= hairX1 && isHairPixel(r, g, b, lum, mx, mn, baseHair, yFrac, isPortrait)) {
          continue;
        }
        const hb = hueBucket(r, g, b, mx, mn);
        if (isOrangeNamek && !hasHair && hb === 'green') continue;
        totalCloth++;
        if (hb !== 'neutral') counts[hb]++;
      }
    }
    let giBucket = null, bestCnt = 0, totalChrom = 0;
    for (const k of ['warm', 'cool', 'magenta', 'green']) {
      totalChrom += counts[k];
      if (counts[k] > bestCnt) { bestCnt = counts[k]; giBucket = k; }
    }
    if (bestCnt < 6 || totalChrom < Math.max(12, Math.floor(totalCloth * 0.42))) giBucket = null;

    // 2) Full 4-zone Hair + Gi/Outfit + Trim/Armor + Bald-fighter cel-shaded remapping!
    //    Preserves warm human peach skin, crisp white sclera/flashes, and dark 1px ink outlines.
    for (let py = by0; py <= by1; py++) {
      const yFrac = (py - by0) / (bh || 1);
      const rowOff = py * rowStride;
      const inHeadY = py < hairCutY;
      for (let px = bx0; px <= bx1; px++) {
        const i = rowOff + (px << 2);
        const a = data[i + 3];
        if (a < 16) continue;
        const r = data[i], g = data[i + 1], b = data[i + 2];
        const mx = r > g ? (r > b ? r : b) : (g > b ? g : b);
        const mn = r < g ? (r < b ? r : b) : (g < b ? g : b);
        const lum = (r * 77 + g * 150 + b * 29) >> 8;
        const inFace = inHeadY && px >= hairX0 && px <= hairX1;
        if ((inFace && lum >= 232 && (mx - mn) <= 30) || (lum >= 244 && (mx - mn) <= 16)) continue;
        const isEdge = (px === 0 || px === w - 1 || py === 0 || py === h - 1)
          || data[i - 4 + 3] < 16 || data[i + 4 + 3] < 16
          || data[i - rowStride + 3] < 16 || data[i + rowStride + 3] < 16;
        if (isInkOutline(r, g, b, lum, mx, mn) || (isEdge && lum <= 64)) continue;
        if (keepSkin && isSkinRgb(r, g, b)) continue;

        if (hasHair && inFace && isHairPixel(r, g, b, lum, mx, mn, baseHair, yFrac, isPortrait)) {
          const hLum = hairLumBoost(lum, baseHair);
          let nr = hair.r[hLum], ng = hair.g[hLum], nb = hair.b[hLum];
          if (useSplit) {
            const splitCx = splitBaseCx + Math.sin(py * 0.28) * 1.9 - (py - (isPortrait ? 14 : by0 + bh * 0.16)) * 0.08;
            const dx = px - splitCx;
            if (dx >= 1.2) {
              nr = right.r[hLum]; ng = right.g[hLum]; nb = right.b[hLum];
            } else if (dx > -1.2) {
              const blend = (dx + 1.2) / 2.4;
              nr = lerpByte(nr, right.r[hLum], blend);
              ng = lerpByte(ng, right.g[hLum], blend);
              nb = lerpByte(nb, right.b[hLum], blend);
            }
          }
          if (py > 0 && data[((py - 1) * rowStride) + (px << 2) + 3] < 120 && hairGlow) {
            nr = lerpByte(nr, hairGlow[0], 0.26);
            ng = lerpByte(ng, hairGlow[1], 0.26);
            nb = lerpByte(nb, hairGlow[2], 0.26);
          }
          data[i] = nr; data[i + 1] = ng; data[i + 2] = nb;
          continue;
        }

        const hb = hueBucket(r, g, b, mx, mn);
        if (isOrangeNamek && !hasHair && hb === 'green') {
          const oLum = Math.min(255, Math.round(lum * 1.06));
          data[i] = hair.r[oLum]; data[i + 1] = hair.g[oLum]; data[i + 2] = hair.b[oLum];
        } else if (isTrimPixel(r, g, b, mx, mn, baseHair, giBucket)) {
          const tLum = Math.min(255, Math.round(lum * 1.04));
          data[i] = trim.r[tLum]; data[i + 1] = trim.g[tLum]; data[i + 2] = trim.b[tLum];
        } else {
          const gLum = lum;
          data[i] = gi.r[gLum]; data[i + 1] = gi.g[gLum]; data[i + 2] = gi.b[gLum];
        }
      }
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
      const mx = r > g ? (r > b ? r : b) : (g > b ? g : b);
      const mn = r < g ? (r < b ? r : b) : (g < b ? g : b);
      const lum = (r * 77 + g * 150 + b * 29) >> 8;
      // Preserve dark flame ink outlines & pure white-hot energy cores verbatim!
      if (lum <= 24 || (lum >= 235 && (mx - mn) <= 24)) continue;
      const peak = (lum * 3 + mx) >> 2;
      const eLum = Math.min(255, Math.max(0, peak));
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
    transformEnergySubRect: (img, aura1, aura2, sx, sy, sw, sh) =>
      buildCanvasCopy(img, null, { energy: true, aura1, aura2, sx, sy, sw, sh }),
  };
})();

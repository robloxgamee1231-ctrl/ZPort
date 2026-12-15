/* Real-time targeted pixel-art material remapper for Z Legends 3: NDX Overdrive Edition.
   Transforms the game's REAL hand-drawn pixel-art fighter sheets (t55..t99), Character Select
   big previews (t236), and Ultimate/Intro/Victory cutscene sub-rects (t267) while preserving
   100% of the artist's linework, shading bands, muscles, hair strands, faces, and anatomy.
   Zero blocky stick figures, zero lazy global CSS hue-rotate filters, zero 2048x2048 cutscene OOM. */
(() => {
  'use strict';

  function lerp(a, b, t) {
    const k = t < 0 ? 0 : (t > 1 ? 1 : t);
    return (a + (b - a) * k) | 0;
  }

  function isSkinRgb(r, g, b) {
    const mx = r > g ? (r > b ? r : b) : (g > b ? g : b);
    if (mx < 105) return false;
    const mn = r < g ? (r < b ? r : b) : (g < b ? g : b);
    if (mx - mn < 22 || r <= g || g <= b) return false;
    return b >= 92 && (r - b) >= 28 && (r - b) <= 118 && (r - g) >= 10 && (r - g) <= 95;
  }

  function remapRgbaBuffer(data, w, h, pal, isCutscene) {
    if (!data || !pal) return;
    const dark = pal.dark, mid = pal.mid, lit = pal.lit;
    const trim = pal.trim, ol = pal.outline, rim = pal.rim;
    const keepSkin = pal.keep_skin !== false;
    const splitR = pal.split_right || null;
    const splitX = splitR ? (w >> 1) : -1;
    const len = data.length;
    const rowStride = w * 4;
    const auraMix = isCutscene ? 0.42 : 0.30;

    for (let i = 0; i < len; i += 4) {
      const a = data[i + 3];
      if (a < 16) continue;
      const r = data[i], g = data[i + 1], b = data[i + 2];
      const mx = r > g ? (r > b ? r : b) : (g > b ? g : b);
      const mn = r < g ? (r < b ? r : b) : (g < b ? g : b);
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      const sat = mx > 0 ? (mx - mn) / mx : 0;

      // 1) Rich tinted sel-out dark outlines (never dead black, never washed out).
      if (mx <= 34) {
        data[i] = ol[0]; data[i + 1] = ol[1]; data[i + 2] = ol[2];
        continue;
      }
      // 2) Crisp bright sclera / eye-whites / anime impact flashes preserved!
      if (lum > 0.91 && sat < 0.12) continue;

      // 3) Warm peach anime skin tones preserved cleanly when keep_skin is enabled.
      if (keepSkin && isSkinRgb(r, g, b)) continue;

      // 4) Pick fusion split side (GOGITO cyan left + gold right) when active.
      const x = ((i >> 2) % w);
      const mCol = (splitR && x >= splitX) ? splitR.mid : mid;
      const lCol = (splitR && x >= splitX) ? splitR.lit : lit;
      const rCol = (splitR && x >= splitX) ? splitR.rim : rim;

      let nr, ng, nb;
      if (sat >= 0.45 && (r > b + 35) && !splitR) {
        if (lum < 0.60) {
          const t = lum * 1.15;
          nr = lerp(dark[0], trim[0], t);
          ng = lerp(dark[1], trim[1], t);
          nb = lerp(dark[2], trim[2], t);
        } else {
          const t = (lum - 0.60) * 1.4;
          nr = lerp(trim[0], lCol[0], t);
          ng = lerp(trim[1], lCol[1], t);
          nb = lerp(trim[2], lCol[2], t);
        }
      } else if (lum < 0.55) {
        const t = lum / 0.55;
        nr = lerp(dark[0], mCol[0], t);
        ng = lerp(dark[1], mCol[1], t);
        nb = lerp(dark[2], mCol[2], t);
      } else {
        const t = (lum - 0.55) / 0.45;
        nr = lerp(mCol[0], lCol[0], t);
        ng = lerp(mCol[1], lCol[1], t);
        nb = lerp(mCol[2], lCol[2], t);
      }

      // 5) Subtle top-left energy rim highlight on outer silhouette edge pixels.
      if (a >= 190) {
        const leftEmpty = x === 0 || data[i - 1] < 120;
        const topEmpty = i < rowStride || data[i - rowStride + 3] < 120;
        if (leftEmpty || topEmpty) {
          nr = lerp(nr, rCol[0], auraMix);
          ng = lerp(ng, rCol[1], auraMix);
          nb = lerp(nb, rCol[2], auraMix);
        }
      }

      data[i] = nr; data[i + 1] = ng; data[i + 2] = nb;
    }
  }

  function buildCanvasCopy(img, pal, opts) {
    if (typeof document === 'undefined' || !document.createElement || !img || !pal) return img;
    const natW = img.naturalWidth || img.width || 0;
    const natH = img.naturalHeight || img.height || 0;
    if (!(natW > 0 && natH > 0)) return img;

    const sx = opts && opts.sx > 0 ? Math.min(natW - 1, Math.floor(opts.sx)) : 0;
    const sy = opts && opts.sy > 0 ? Math.min(natH - 1, Math.floor(opts.sy)) : 0;
    const sw = opts && opts.sw > 0 ? Math.min(natW - sx, Math.ceil(opts.sw)) : natW;
    const sh = opts && opts.sh > 0 ? Math.min(natH - sy, Math.ceil(opts.sh)) : natH;
    if (!(sw > 0 && sh > 0)) return img;

    try {
      const canvas = document.createElement('canvas');
      canvas.width = sw;
      canvas.height = sh;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return img;
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
      const imgData = ctx.getImageData(0, 0, sw, sh);
      remapRgbaBuffer(imgData.data, sw, sh, pal, !!(opts && opts.isCutscene));
      ctx.putImageData(imgData, 0, 0);
      return canvas;
    } catch (_) {
      return img;
    }
  }

  window.ZLPixelFX = {
    isSkinRgb,
    remapRgbaBuffer,
    transformImage: (img, pal, isCutscene) => buildCanvasCopy(img, pal, { isCutscene: !!isCutscene }),
    transformSubRect: (img, pal, sx, sy, sw, sh, isCutscene) =>
      buildCanvasCopy(img, pal, { sx, sy, sw, sh, isCutscene: !!isCutscene }),
  };
})();

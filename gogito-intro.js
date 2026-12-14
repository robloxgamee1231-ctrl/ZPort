/* Cinematic starting fusion animation: Gogeta + Vegito fusing into Gogito. */
(() => {
  'use strict';
  const BATTLE_LAYOUT = 'Cena De Luta';
  const GOGITO_TYPES = new Set(['t56', 't57']);
  const AI_GROUPS = ['inimigo ia', 'inteligencia do inimigo'];
  const DURATION_MS = 6200;
  const ASSETS = {
    gogeta: 'assets/gogito/gogeta-left.png',
    vegito: 'assets/gogito/vegito-right.png',
    burst: 'assets/gogito/gogito-fusion-burst.png',
    portrait: 'assets/gogito/gogito-portrait.png'
  };

  const imgs = {};
  let preloaded = false;
  let playing = false;
  let rafId = 0;
  let startTime = 0;
  let matchSeen = false;
  let pausedGroups = [];
  let overlay = null;
  let canvas = null;
  let ctx = null;
  let audioCtx = null;
  let particles = [];

  function preloadAssets() {
    if (preloaded || typeof Image === 'undefined') return;
    preloaded = true;
    for (const [key, src] of Object.entries(ASSETS)) {
      const img = new Image();
      img.src = src;
      imgs[key] = img;
    }
  }

  function readyImg(key) {
    const img = imgs[key];
    return img && img.complete && (img.naturalWidth || img.width) > 0 ? img : null;
  }

  function clamp01(x) { return Math.max(0, Math.min(1, x)); }
  function easeOutCubic(x) { return 1 - Math.pow(1 - clamp01(x), 3); }
  function easeInCubic(x) { const t = clamp01(x); return t * t * t; }
  function easeOutBack(x) {
    const t = clamp01(x);
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  }

  function pauseEnemyAi() {
    pausedGroups = [];
    const runtime = window.cr_getC2Runtime?.();
    if (!runtime?.groups_by_name) return;
    for (const name of AI_GROUPS) {
      const group = runtime.groups_by_name[name];
      if (!group || typeof group.setGroupActive !== 'function') continue;
      const wasActive = group.group_active !== false;
      if (wasActive) {
        try {
          group.setGroupActive(false);
          pausedGroups.push(group);
        } catch (_) {}
      }
    }
  }

  function restoreEnemyAi() {
    while (pausedGroups.length) {
      const group = pausedGroups.pop();
      try { group.setGroupActive(true); } catch (_) {}
    }
  }

  function playFusionSound() {
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return;
      audioCtx = audioCtx || new Ctor();
      if (audioCtx.state === 'suspended') audioCtx.resume?.().catch(() => {});
      const now = audioCtx.currentTime;

      // Rising fusion energy sweep (0.0s -> 2.8s)
      const sweep = audioCtx.createOscillator();
      const sweepGain = audioCtx.createGain();
      sweep.type = 'sawtooth';
      sweep.frequency.setValueAtTime(95, now);
      sweep.frequency.exponentialRampToValueAtTime(520, now + 2.65);
      sweepGain.gain.setValueAtTime(0.001, now);
      sweepGain.gain.linearRampToValueAtTime(0.07, now + 1.8);
      sweepGain.gain.exponentialRampToValueAtTime(0.001, now + 2.95);
      const filter = audioCtx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(400, now);
      filter.frequency.exponentialRampToValueAtTime(3200, now + 2.6);
      sweep.connect(filter);
      filter.connect(sweepGain);
      sweepGain.connect(audioCtx.destination);
      sweep.start(now);
      sweep.stop(now + 3.0);

      // Impact bass drop at fusion peak (2.9s)
      const drop = audioCtx.createOscillator();
      const dropGain = audioCtx.createGain();
      drop.type = 'sine';
      drop.frequency.setValueAtTime(160, now + 2.85);
      drop.frequency.exponentialRampToValueAtTime(38, now + 3.7);
      dropGain.gain.setValueAtTime(0.001, now + 2.85);
      dropGain.gain.linearRampToValueAtTime(0.22, now + 2.92);
      dropGain.gain.exponentialRampToValueAtTime(0.001, now + 3.9);
      drop.connect(dropGain);
      dropGain.connect(audioCtx.destination);
      drop.start(now + 2.85);
      drop.stop(now + 3.95);

      // Heroic Gogito reveal chord (3.45s)
      for (const freq of [261.63, 392.0, 523.25, 659.25]) {
        const osc = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + 3.45);
        g.gain.setValueAtTime(0.001, now + 3.45);
        g.gain.linearRampToValueAtTime(0.045, now + 3.65);
        g.gain.exponentialRampToValueAtTime(0.001, now + 5.6);
        osc.connect(g);
        g.connect(audioCtx.destination);
        osc.start(now + 3.45);
        osc.stop(now + 5.7);
      }
    } catch (_) {}
  }

  function initParticles(w, h) {
    particles = [];
    const palette = ['#6ef2ff', '#ffd24d', '#c06bff', '#ffffff'];
    for (let i = 0; i < 64; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 120 + Math.random() * Math.max(w, h) * 0.65;
      particles.push({
        angle,
        speed,
        size: 2 + Math.random() * 5,
        color: palette[i % palette.length],
        seed: Math.random()
      });
    }
  }

  function ensureOverlay() {
    if (overlay || typeof document === 'undefined' || !document.body) return;
    overlay = document.createElement('div');
    overlay.id = 'zl-gogito-intro';
    overlay.style.cssText = 'position:fixed;inset:0;z-index:50;background:#000;display:flex;align-items:center;justify-content:center;overflow:hidden;touch-action:none';
    canvas = document.createElement('canvas');
    canvas.style.cssText = 'width:100%;height:100%;display:block';
    const skip = document.createElement('button');
    skip.type = 'button';
    skip.textContent = 'Skip intro';
    skip.style.cssText = 'position:fixed;right:14px;bottom:14px;z-index:52;border:1px solid rgba(110,242,255,0.65);background:rgba(12,20,38,0.82);color:#eef8ff;border-radius:999px;padding:7px 14px;font:700 12px system-ui,sans-serif;letter-spacing:.04em;cursor:pointer;backdrop-filter:blur(5px)';
    skip.addEventListener('click', e => { e.stopPropagation(); stop(); });
    overlay.addEventListener('click', stop);
    overlay.appendChild(canvas);
    overlay.appendChild(skip);
    document.body.appendChild(overlay);
    ctx = canvas.getContext?.('2d') || null;
  }

  function drawFighter(img, cx, cy, targetH, alpha) {
    if (!img || !ctx || alpha <= 0.01) return;
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    const ratio = iw / ih;
    const dh = targetH;
    const dw = dh * ratio;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = clamp01(alpha);
    ctx.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);
    ctx.restore();
  }

  function drawLightning(x0, y0, x1, y1, color, seed, width) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.shadowColor = color;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    const steps = 8;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const jitter = Math.sin(seed * 41.7 + i * 19.3) * 26;
      ctx.lineTo(x0 + (x1 - x0) * t + jitter, y0 + (y1 - y0) * t - jitter * 0.6);
    }
    ctx.lineTo(x1, y1);
    ctx.stroke();
    ctx.restore();
  }

  function drawGlowText(text, x, y, size, color, glow, alpha) {
    ctx.save();
    ctx.globalAlpha = clamp01(alpha);
    ctx.font = `900 ${Math.round(size)}px system-ui,-apple-system,sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = Math.max(4, size * 0.14);
    ctx.strokeStyle = 'rgba(8,10,24,0.95)';
    ctx.shadowColor = glow;
    ctx.shadowBlur = 24;
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  function renderFrame(now) {
    if (!playing || !canvas || !ctx) return;
    const elapsed = now - startTime;
    if (elapsed >= DURATION_MS) { stop(); return; }

    const rect = overlay.getBoundingClientRect?.() || { width: window.innerWidth || 1084, height: window.innerHeight || 580 };
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(320, Math.round(rect.width));
    const h = Math.max(200, Math.round(rect.height));
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Master fade out during final 0.85s
    const fadeOut = elapsed > 5350 ? 1 - clamp01((elapsed - 5350) / 850) : 1;
    overlay.style.opacity = String(fadeOut);

    // Subtle camera shake near fusion impact
    let sx = 0, sy = 0;
    if (elapsed > 2100 && elapsed < 3900) {
      const mag = elapsed < 3450 ? 8 * ((elapsed - 2100) / 1350) : 14 * (1 - (elapsed - 3450) / 450);
      sx = (Math.sin(elapsed * 0.09) + Math.cos(elapsed * 0.14)) * mag * 0.5;
      sy = (Math.cos(elapsed * 0.11) - Math.sin(elapsed * 0.07)) * mag * 0.5;
    }

    ctx.save();
    ctx.translate(sx, sy);

    // Cosmic gradient background
    const bg = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, Math.max(w, h) * 0.72);
    if (elapsed < 3450) {
      bg.addColorStop(0, '#182447');
      bg.addColorStop(0.55, '#070b18');
      bg.addColorStop(1, '#020308');
    } else {
      bg.addColorStop(0, '#2a154d');
      bg.addColorStop(0.5, '#0a1228');
      bg.addColorStop(1, '#020308');
    }
    ctx.fillStyle = bg;
    ctx.fillRect(-30, -30, w + 60, h + 60);

    // Speedlines radiating from center during approach/fusion
    if (elapsed < 3600) {
      const intensity = elapsed < 1800 ? elapsed / 1800 : 1;
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.globalAlpha = 0.25 * intensity;
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * Math.PI * 2 + elapsed * 0.0012;
        ctx.strokeStyle = i % 3 === 0 ? '#6ef2ff' : i % 3 === 1 ? '#ffd24d' : '#c06bff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        const r0 = Math.max(w, h) * 0.18;
        const r1 = Math.max(w, h) * 0.75;
        ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
        ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
        ctx.stroke();
      }
      ctx.restore();
    }

    const gogeta = readyImg('gogeta');
    const vegito = readyImg('vegito');
    const burst = readyImg('burst');
    const portrait = readyImg('portrait');

    // Phase 1 & 2: Gogeta (left) & Vegito (right) rush in and fuse!
    if (elapsed < 3500) {
      const approach = easeOutCubic(elapsed / 1650);
      const merge = elapsed > 1800 ? easeInCubic((elapsed - 1800) / 1350) : 0;
      const gx = w * (-0.18 + 0.42 * approach + 0.26 * merge);
      const vx = w * (1.18 - 0.42 * approach - 0.26 * merge);
      const fighterH = h * (0.68 - 0.12 * merge);
      const fAlpha = elapsed > 3000 ? 1 - clamp01((elapsed - 3000) / 420) : 1;

      // Energy aura glow halos behind each warrior
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const ga = ctx.createRadialGradient(gx, h * 0.5, 10, gx, h * 0.5, fighterH * 0.55);
      ga.addColorStop(0, 'rgba(70,225,255,0.5)');
      ga.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = ga;
      ctx.fillRect(0, 0, w, h);

      const va = ctx.createRadialGradient(vx, h * 0.5, 10, vx, h * 0.5, fighterH * 0.55);
      va.addColorStop(0, 'rgba(255,208,77,0.48)');
      va.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = va;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();

      drawFighter(gogeta, gx, h * 0.5, fighterH, fAlpha);
      drawFighter(vegito, vx, h * 0.5, fighterH, fAlpha);

      // Orbiting fusion ring & lightning arcs during merge
      if (elapsed > 1500) {
        const ringT = clamp01((elapsed - 1500) / 1700);
        const rad = Math.min(w, h) * (0.44 - 0.34 * ringT);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = '#6ef2ff';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(w / 2, h / 2, rad * 1.4, rad * 0.55, elapsed * 0.006, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#ffd24d';
        ctx.beginPath();
        ctx.ellipse(w / 2, h / 2, rad * 1.25, rad * 0.45, -elapsed * 0.008, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        drawLightning(gx, h * 0.48, vx, h * 0.52, '#6ef2ff', elapsed * 0.02, 3);
        drawLightning(vx, h * 0.42, gx, h * 0.58, '#c06bff', elapsed * 0.03 + 7, 2.5);
      }

      if (elapsed < 1850) {
        const ta = easeOutCubic(elapsed / 420) * (1 - clamp01((elapsed - 1500) / 350));
        drawGlowText('GOGETA', w * 0.25, h * 0.84, Math.min(40, h * 0.075), '#7bf4ff', '#00b7ff', ta);
        drawGlowText('×', w * 0.5, h * 0.84, Math.min(44, h * 0.08), '#ffffff', '#c06bff', ta);
        drawGlowText('VEGITO', w * 0.75, h * 0.84, Math.min(40, h * 0.075), '#ffd966', '#ff9900', ta);
      } else {
        const fa = easeOutBack((elapsed - 1850) / 400);
        drawGlowText('FU... SION... HA!!', w * 0.5, h * 0.84, Math.min(48, h * 0.09) * (0.88 + 0.14 * fa), '#fff8d6', '#c06bff', 1);
      }
    }

    // Center supernova fusion burst (2.3s -> 4.8s)
    if (elapsed > 2300 && elapsed < 4800) {
      const bt = (elapsed - 2300) / 2500;
      const scale = 0.25 + easeOutCubic(bt) * 2.15;
      const ba = bt < 0.48 ? bt / 0.48 : 1 - (bt - 0.48) / 0.52;
      if (burst) {
        ctx.save();
        ctx.translate(w / 2, h / 2);
        ctx.rotate(bt * 0.7);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = clamp01(ba);
        const bw = Math.min(w, h) * 1.15 * scale;
        const bh = bw * (burst.naturalHeight / burst.naturalWidth);
        ctx.drawImage(burst, -bw / 2, -bh / 2, bw, bh);
        ctx.restore();
      }
    }

    // Phase 3: GOGITO REVEAL! (3.35s -> 6.2s)
    if (elapsed > 3350) {
      const rt = (elapsed - 3350) / 2000;
      const pop = easeOutBack(clamp01((elapsed - 3350) / 550));

      // Expanding spark particles
      const pt = (elapsed - 3350) / 1000;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const p of particles) {
        const dist = pt * p.speed * 0.85;
        const px = w / 2 + Math.cos(p.angle) * dist;
        const py = h / 2 + Math.sin(p.angle) * dist;
        ctx.globalAlpha = clamp01(1 - pt / 2.2);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(px, py, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Portrait framed in glowing cyan-gold-violet cosmic ring
      const radius = Math.min(w, h) * 0.255 * (0.85 + 0.15 * pop);
      const cy = h * 0.42;
      ctx.save();
      const ringGrad = ctx.createLinearGradient(w / 2 - radius, cy - radius, w / 2 + radius, cy + radius);
      ringGrad.addColorStop(0, '#6ef2ff');
      ringGrad.addColorStop(0.5, '#ffd24d');
      ringGrad.addColorStop(1, '#c06bff');
      ctx.shadowColor = '#6ef2ff';
      ctx.shadowBlur = 32;
      ctx.strokeStyle = ringGrad;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(w / 2, cy, radius + 5, 0, Math.PI * 2);
      ctx.stroke();

      if (portrait) {
        ctx.beginPath();
        ctx.arc(w / 2, cy, radius, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(portrait, w / 2 - radius, cy - radius, radius * 2, radius * 2);
      }
      ctx.restore();

      // Orbiting energy arcs around Gogito portrait
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = '#c06bff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(w / 2, cy, radius + 16, elapsed * 0.004, elapsed * 0.004 + Math.PI * 0.8);
      ctx.stroke();
      ctx.strokeStyle = '#ffd24d';
      ctx.beginPath();
      ctx.arc(w / 2, cy, radius + 16, elapsed * 0.004 + Math.PI, elapsed * 0.004 + Math.PI * 1.8);
      ctx.stroke();
      ctx.restore();

      const ta = clamp01((elapsed - 3500) / 360);
      drawGlowText('★ GOGITO ★', w / 2, h * 0.78, Math.min(58, h * 0.11) * (0.9 + 0.1 * pop), '#ffffff', '#6ef2ff', ta);
      drawGlowText('GOGETA × VEGITO · 1.40× SPD · 1.18× JMP', w / 2, h * 0.89, Math.min(20, h * 0.036), '#ffd966', '#c06bff', clamp01(rt * 2));
    }

    // Blinding white-cyan-gold fusion flash peaking at 3.35s
    if (elapsed > 2950 && elapsed < 3950) {
      const ft = elapsed < 3350 ? (elapsed - 2950) / 400 : 1 - (elapsed - 3350) / 600;
      ctx.fillStyle = `rgba(240, 248, 255, ${clamp01(ft) * 0.96})`;
      ctx.fillRect(-30, -30, w + 60, h + 60);
    }

    // Cinematic letterbox bars
    const barH = Math.min(34, h * 0.065) * (elapsed < 400 ? easeOutCubic(elapsed / 400) : 1);
    ctx.fillStyle = '#000';
    ctx.fillRect(-30, -30, w + 60, barH + 30);
    ctx.fillRect(-30, h - barH, w + 60, barH + 30);

    ctx.restore();
    rafId = requestAnimationFrame(renderFrame);
  }

  function onKeyDown(e) {
    if (!playing) return;
    if (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape') {
      e.preventDefault();
      stop();
    }
  }

  function play(manual = false) {
    if (playing) return false;
    preloadAssets();
    ensureOverlay();
    if (!overlay || !canvas || !ctx) return false;
    playing = true;
    overlay.hidden = false;
    overlay.style.opacity = '1';
    window.ZLControls?.releaseAll?.();
    if (!manual) pauseEnemyAi();
    const rect = overlay.getBoundingClientRect?.() || { width: 1084, height: 580 };
    initParticles(rect.width || 1084, rect.height || 580);
    startTime = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    playFusionSound();
    if (typeof window.addEventListener === 'function') window.addEventListener('keydown', onKeyDown, true);
    rafId = requestAnimationFrame(renderFrame);
    return true;
  }

  function stop() {
    if (!playing) return;
    playing = false;
    if (rafId && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(rafId);
    rafId = 0;
    if (typeof window.removeEventListener === 'function') window.removeEventListener('keydown', onKeyDown, true);
    if (overlay) overlay.hidden = true;
    restoreEnemyAi();
  }

  function checkAutoTrigger() {
    const runtime = window.cr_getC2Runtime?.();
    const skin = window.ZLFanSkins?.status?.();
    const inBattle = runtime?.running_layout?.name === BATTLE_LAYOUT;
    if (!inBattle) {
      matchSeen = false;
      return;
    }
    if (skin?.selected === 'gogito') preloadAssets();
    if (matchSeen || playing || skin?.selected !== 'gogito') return;
    const spriteInst = runtime.types_by_index?.find(t => t.name === 't403')?.instances?.[0];
    if (!spriteInst || !GOGITO_TYPES.has(spriteInst.type?.name)) return;
    matchSeen = true;
    play(false);
  }

  window.ZLGogitoIntro = {
    play,
    stop,
    checkAutoTrigger,
    isPlaying: () => playing,
    ASSETS
  };

  if (typeof setInterval === 'function') setInterval(checkAutoTrigger, 300);
})();

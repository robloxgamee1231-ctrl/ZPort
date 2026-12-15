/* Lightweight 60fps HTML5 2D VFX & Aura Overlay for Z Legends 3: NDX Overdrive Edition.
   Draws crisp, form-colored anime auras (halo / lightning / sparks), shockwaves, slashes,
   afterimage speed-lines, Time-Skip clock rings, Hakai spheres, and Supernova Ultimate bursts
   directly synced to the active P1 sprite inside Cena De Luta. Zero WebGL VRAM overhead! */
(() => {
  'use strict';

  const BATTLE_LAYOUT = 'Cena De Luta';
  let canvas = null;
  let ctx = null;
  let rafId = 0;
  let lastTs = 0;
  let shakeMag = 0;
  let shakeUntil = 0;
  let particles = [];
  let rings = [];
  let slashes = [];
  let speedLinesUntil = 0;
  let speedLineColor = '#6ef2ff';
  let timeSkipUntil = 0;
  let lastP1Pos = { x: 0, y: 0, valid: false };

  function rgba(rgb, a) {
    if (!Array.isArray(rgb) || rgb.length < 3) return `rgba(110,242,255,${a})`;
    return `rgba(${rgb[0] | 0},${rgb[1] | 0},${rgb[2] | 0},${a})`;
  }

  function ensureCanvas() {
    if (typeof document === 'undefined' || !document.body) return false;
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.id = 'zl-mod-vfx';
      canvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:3;pointer-events:none;';
      document.body.appendChild(canvas);
      ctx = canvas.getContext('2d');
    }
    const w = window.innerWidth || 1084;
    const h = window.innerHeight || 580;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    return !!ctx;
  }

  function getPlayerScreenPos(runtime, profile) {
    const p1 = window.ZLFanSkins?.findPlayerInst?.(runtime, profile);
    if (!p1 || !p1.layer || typeof p1.layer.layerToCanvas !== 'function' || !runtime.canvas) {
      return lastP1Pos.valid ? lastP1Pos : null;
    }
    const rect = runtime.canvas.getBoundingClientRect?.();
    if (!rect || !rect.width || !rect.height) return null;
    let cx = p1.layer.layerToCanvas(p1.x, p1.y, true);
    let cy = p1.layer.layerToCanvas(p1.x, p1.y, false);
    if (runtime.canvas.width > 0 && runtime.canvas.height > 0) {
      const p0 = p1.layer.layerToCanvas(0, 290, true);
      const p1x = p1.layer.layerToCanvas(542, 290, true);
      if (Number.isFinite(p1x - p0) && Math.abs(p1x - p0) > rect.width * 0.6) {
        cx *= rect.width / runtime.canvas.width;
        cy *= rect.height / runtime.canvas.height;
      }
    }
    const h = Math.max(48, Math.min(220, Math.abs(p1.height || 100) * (rect.height / (runtime.original_height || 580))));
    const out = {
      x: rect.left + cx,
      y: rect.top + cy,
      h,
      facing: (typeof p1.width === 'number' && p1.width < 0) ? -1 : 1,
      valid: Number.isFinite(cx) && Number.isFinite(cy),
    };
    if (out.valid) lastP1Pos = out;
    return out.valid ? out : null;
  }

  function applyShake(mag, ms) {
    shakeMag = Math.max(shakeMag, mag);
    shakeUntil = Math.max(shakeUntil, Date.now() + ms);
  }

  function spawnParticles(x, y, count, color, speed, life) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const sp = speed * (0.35 + Math.random() * 0.85);
      particles.push({
        x: x + (Math.random() - 0.5) * 28,
        y: y + (Math.random() - 0.5) * 44,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp - 45,
        size: 2 + Math.random() * 3.5,
        color,
        life: life * (0.65 + Math.random() * 0.5),
        maxLife: life,
      });
    }
    if (particles.length > 180) particles.splice(0, particles.length - 180);
  }

  function trigger(kind, profile, opts) {
    const runtime = window.cr_getC2Runtime?.();
    if (!runtime || runtime.running_layout?.name !== BATTLE_LAYOUT || !profile) return false;
    const pos = getPlayerScreenPos(runtime, profile) || { x: (window.innerWidth || 1084) * 0.35, y: (window.innerHeight || 580) * 0.62, h: 110, facing: 1 };
    const c1 = rgba(profile.aura1 || [110, 242, 255], 0.95);
    const c2 = rgba(profile.aura2 || [255, 212, 92], 0.90);
    const style = (opts && opts.style) || 'shock';
    const fxX = pos.x + (opts?.forward ? pos.facing * (pos.h * 0.65) : 0);
    const fxY = pos.y - pos.h * 0.25;

    if (kind === 'light') {
      spawnParticles(fxX, fxY, 6, c1, 160, 0.25);
      slashes.push({ x: fxX, y: fxY, r: pos.h * 0.48, ang: (Math.random() - 0.5) * 1.4, color: c1, life: 0.16, maxLife: 0.16, thick: 3 });
    } else if (kind === 'heavy') {
      spawnParticles(fxX, fxY, 14, c2, 240, 0.38);
      rings.push({ x: fxX, y: fxY, r: 12, maxR: pos.h * 1.15, color: c1, life: 0.28, maxLife: 0.28, thick: 5 });
      slashes.push({ x: fxX, y: fxY, r: pos.h * 0.72, ang: -0.4 * pos.facing, color: '#fff', life: 0.20, maxLife: 0.20, thick: 5 });
      applyShake(4, 110);
    } else if (kind === 'dash') {
      spawnParticles(pos.x, pos.y - pos.h * 0.2, 10, c1, 180, 0.28);
      rings.push({ x: pos.x, y: pos.y - pos.h * 0.2, r: 8, maxR: pos.h * 0.75, color: c2, life: 0.22, maxLife: 0.22, thick: 3 });
      speedLinesUntil = Math.max(speedLinesUntil, Date.now() + 220);
      speedLineColor = profile.badge || '#6ef2ff';
    } else if (kind === 'charge') {
      spawnParticles(pos.x, pos.y, 8, c1, 210, 0.45);
      rings.push({ x: pos.x, y: pos.y + pos.h * 0.1, r: 16, maxR: pos.h * 1.25, color: c2, life: 0.30, maxLife: 0.30, thick: 4 });
    } else if (kind === 'special') {
      spawnParticles(fxX, fxY, 24, c1, 310, 0.48);
      spawnParticles(fxX, fxY, 12, c2, 240, 0.55);
      rings.push({ x: fxX, y: fxY, r: 14, maxR: pos.h * 1.65, color: c1, life: 0.36, maxLife: 0.36, thick: 6 });
      if (style === 'timeskip') {
        timeSkipUntil = Date.now() + 650;
        rings.push({ x: fxX, y: fxY, r: pos.h * 0.3, maxR: pos.h * 2.4, color: '#d6a4ff', life: 0.55, maxLife: 0.55, thick: 4 });
      } else if (style === 'slash') {
        slashes.push({ x: fxX, y: fxY, r: pos.h * 1.25, ang: -0.65, color: c1, life: 0.26, maxLife: 0.26, thick: 7 });
        slashes.push({ x: fxX, y: fxY, r: pos.h * 1.25, ang: 0.65, color: c2, life: 0.26, maxLife: 0.26, thick: 6 });
      } else if (style === 'hakai' || style === 'siphon') {
        rings.push({ x: fxX, y: fxY, r: pos.h * 1.35, maxR: 12, color: c2, life: 0.34, maxLife: 0.34, thick: 6 });
      } else if (style === 'counter') {
        rings.push({ x: pos.x, y: pos.y - pos.h * 0.2, r: 18, maxR: pos.h * 1.9, color: '#ffffff', life: 0.32, maxLife: 0.32, thick: 5 });
      }
      speedLinesUntil = Math.max(speedLinesUntil, Date.now() + 340);
      speedLineColor = profile.badge || '#6ef2ff';
      applyShake(6.5, 180);
    } else if (kind === 'ultimate') {
      spawnParticles(pos.x, pos.y - pos.h * 0.25, 42, c1, 420, 0.72);
      spawnParticles(pos.x, pos.y - pos.h * 0.25, 28, c2, 340, 0.78);
      rings.push({ x: pos.x, y: pos.y - pos.h * 0.25, r: 16, maxR: pos.h * 3.1, color: '#ffffff', life: 0.55, maxLife: 0.55, thick: 10 });
      rings.push({ x: pos.x, y: pos.y - pos.h * 0.25, r: 10, maxR: pos.h * 2.4, color: c1, life: 0.48, maxLife: 0.48, thick: 7 });
      slashes.push({ x: fxX, y: fxY, r: pos.h * 1.9, ang: -0.5, color: '#fff', life: 0.30, maxLife: 0.30, thick: 9 });
      slashes.push({ x: fxX, y: fxY, r: pos.h * 1.9, ang: 0.5, color: c2, life: 0.30, maxLife: 0.30, thick: 7 });
      speedLinesUntil = Math.max(speedLinesUntil, Date.now() + 750);
      speedLineColor = profile.badge || '#6ef2ff';
      applyShake(11, 340);
    }
    return true;
  }

  function drawAura(pos, profile, now) {
    const x = pos.x;
    const y = pos.y;
    const h = pos.h;
    const pulse = 0.82 + Math.sin(now * 0.012) * 0.18;
    const c1 = rgba(profile.aura1 || [110, 242, 255], 0.22 * pulse);
    const c2 = rgba(profile.aura2 || [255, 212, 92], 0.18 * pulse);

    // Outer breathing ki aura flame glow
    const grad = ctx.createRadialGradient(x, y - h * 0.25, h * 0.10, x, y - h * 0.25, h * 0.72 * pulse);
    grad.addColorStop(0, c1);
    grad.addColorStop(0.55, c2);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(x, y - h * 0.25, h * 0.56 * pulse, h * 0.78 * pulse, 0, 0, Math.PI * 2);
    ctx.fill();

    // Floating spinning golden angel halo for halo forms
    if (profile.fx === 'halo') {
      const hy = y - h * 0.78 + Math.sin(now * 0.008) * 3;
      ctx.save();
      ctx.strokeStyle = 'rgba(255,232,96,0.88)';
      ctx.lineWidth = 3;
      ctx.shadowColor = '#ffe860';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.ellipse(x, hy, h * 0.24, h * 0.06, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Live crackling electric lightning arcs for lightning forms
    if (profile.fx === 'lightning' && Math.random() < 0.45) {
      ctx.save();
      ctx.strokeStyle = Math.random() < 0.5 ? '#ffffff' : rgba(profile.aura1 || [110, 242, 255], 0.95);
      ctx.lineWidth = 2;
      ctx.beginPath();
      let lx = x + (Math.random() - 0.5) * h * 0.75;
      let ly = y - h * 0.65 + Math.random() * h * 0.5;
      ctx.moveTo(lx, ly);
      for (let s = 0; s < 4; s++) {
        lx += (Math.random() - 0.5) * 26;
        ly += 10 + Math.random() * 14;
        ctx.lineTo(lx, ly);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Subtle rising ki embers
    if (Math.random() < 0.35) {
      particles.push({
        x: x + (Math.random() - 0.5) * h * 0.65,
        y: y + h * 0.12,
        vx: (Math.random() - 0.5) * 24,
        vy: -55 - Math.random() * 80,
        size: 1.5 + Math.random() * 2.2,
        color: Math.random() < 0.6 ? rgba(profile.aura1 || [110, 242, 255], 0.8) : rgba(profile.aura2 || [255, 212, 92], 0.75),
        life: 0.45,
        maxLife: 0.45,
      });
    }
  }

  function frame(ts) {
    rafId = typeof requestAnimationFrame === 'function' ? requestAnimationFrame(frame) : 0;
    const runtime = window.cr_getC2Runtime?.();
    const profile = window.ZLFanSkins?.status?.()?.profile;
    const wrap = typeof document !== 'undefined' ? document.getElementById('c2canvasdiv') : null;
    const now = Date.now();

    if (wrap) {
      if (now < shakeUntil && shakeMag > 0.2) {
        const dx = (Math.random() - 0.5) * 2 * shakeMag;
        const dy = (Math.random() - 0.5) * 2 * shakeMag;
        wrap.style.transform = `translate(${dx.toFixed(1)}px,${dy.toFixed(1)}px)`;
      } else if (wrap.style.transform) {
        wrap.style.transform = '';
        shakeMag = 0;
      }
    }

    if (!runtime || runtime.running_layout?.name !== BATTLE_LAYOUT || !profile || !profile.formIdx) {
      if (ctx && canvas) ctx.clearRect(0, 0, canvas.width, canvas.height);
      particles.length = 0; rings.length = 0; slashes.length = 0;
      return;
    }
    if (!ensureCanvas()) return;
    const dt = Math.min(0.05, Math.max(0.008, lastTs ? (ts - lastTs) / 1000 : 0.016));
    lastTs = ts;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // 1) Time-Skip subtle purple clock overlay
    if (now < timeSkipUntil) {
      ctx.save();
      ctx.fillStyle = 'rgba(128,48,220,0.16)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = 'rgba(220,160,255,0.52)';
      ctx.lineWidth = 2;
      const cx = canvas.width * 0.5, cy = canvas.height * 0.5;
      const cr = Math.min(cx, cy) * 0.85;
      ctx.beginPath(); ctx.arc(cx, cy, cr, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + now * 0.002;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * (cr - 14), cy + Math.sin(a) * (cr - 14));
        ctx.lineTo(cx + Math.cos(a) * cr, cy + Math.sin(a) * cr);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 2) Manga speed lines on Dash / Special / Ultimate
    if (now < speedLinesUntil) {
      ctx.save();
      ctx.strokeStyle = speedLineColor;
      ctx.globalAlpha = 0.28;
      ctx.lineWidth = 2;
      const cx = canvas.width * 0.5, cy = canvas.height * 0.5;
      const maxR = Math.hypot(cx, cy);
      for (let i = 0; i < 20; i++) {
        const a = (i / 20) * Math.PI * 2 + (now * 0.03);
        const r0 = maxR * (0.48 + (i % 3) * 0.08);
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
        ctx.lineTo(cx + Math.cos(a) * maxR, cy + Math.sin(a) * maxR);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 3) Live fighter aura
    const pos = getPlayerScreenPos(runtime, profile);
    if (pos) drawAura(pos, profile, now);

    // 4) Expanding shockwave rings
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i];
      r.life -= dt;
      if (r.life <= 0) { rings.splice(i, 1); continue; }
      const p = 1 - r.life / r.maxLife;
      const rad = r.r + (r.maxR - r.r) * p;
      ctx.save();
      ctx.globalAlpha = (1 - p) * 0.85;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = r.thick * (1 - p * 0.5);
      ctx.beginPath(); ctx.arc(r.x, r.y, Math.max(2, rad), 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    // 5) Anime energy slashes
    for (let i = slashes.length - 1; i >= 0; i--) {
      const s = slashes[i];
      s.life -= dt;
      if (s.life <= 0) { slashes.splice(i, 1); continue; }
      const p = s.life / s.maxLife;
      ctx.save();
      ctx.translate(s.x, s.y); ctx.rotate(s.ang);
      ctx.globalAlpha = p;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.thick * p;
      ctx.beginPath();
      ctx.moveTo(-s.r, 0); ctx.lineTo(s.r, 0);
      ctx.stroke();
      ctx.restore();
    }

    // 6) Ki sparks & embers
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.life -= dt;
      if (pt.life <= 0) { particles.splice(i, 1); continue; }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  if (typeof requestAnimationFrame === 'function') rafId = requestAnimationFrame(frame);

  window.ZLModVFX = {
    trigger,
    applyShake,
    counts: () => ({ particles: particles.length, rings: rings.length, slashes: slashes.length }),
  };
})();

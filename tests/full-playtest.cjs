/* Full real-browser Playwright playtest for Z Legends 3 (ZPort).
   Boots the actual built WebGL game, watches intros/cutscenes, drives real movement & combat keys,
   inspects live Construct 2 globals/instances/FX/HUD/audio/errors, and writes PNG screenshots to
   /tmp/playtest/ plus /tmp/playtest/report.json. */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const OUT_DIR = process.env.PLAYTEST_OUT || '/tmp/playtest';
const GAME_URL = process.env.GAME_URL || 'http://127.0.0.1:8004/';
fs.mkdirSync(OUT_DIR, { recursive: true });

async function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

function safeName(s) {
  return String(s).replace(/[^a-zA-Z0-9_-]/g, '_');
}

async function main() {
  const report = {
    startedAt: new Date().toISOString(),
    gameUrl: GAME_URL,
    pageErrors: [],
    consoleErrors: [],
    consoleWarnings: [],
    failedRequests: [],
    httpErrors: [],
    runtimeAudit: {},
    menu: {},
    select: {},
    matches: [],
    screenshots: [],
  };

  const browser = await chromium.launch({
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--enable-unsafe-swiftshader',
      '--use-gl=angle',
      '--use-angle=swiftshader-webgl',
      '--ignore-gpu-blocklist',
    ],
  });

  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();

  page.on('pageerror', err => report.pageErrors.push(String(err.message || err).slice(0, 300)));
  page.on('console', msg => {
    const t = msg.type();
    const txt = msg.text().slice(0, 300);
    if (t === 'error') report.consoleErrors.push(txt);
    else if (t === 'warning' && report.consoleWarnings.length < 40) report.consoleWarnings.push(txt);
  });
  page.on('requestfailed', req => {
    if (report.failedRequests.length < 40) {
      report.failedRequests.push({ url: req.url(), reason: req.failure()?.errorText || 'failed' });
    }
  });
  page.on('response', res => {
    if (res.status() >= 400 && report.httpErrors.length < 40) {
      report.httpErrors.push({ url: res.url(), status: res.status() });
    }
  });

  const snapPng = async (name) => {
    const file = path.join(OUT_DIR, `${safeName(name)}.png`);
    await page.screenshot({ path: file, timeout: 20000 });
    report.screenshots.push(file);
    return file;
  };

  const g = () => page.frames().find(f => f.url().includes('/game.html'));

  try {
    // Use balanced mode in software WebGL so rendering stays fast & responsive during full playtest
    await page.addInitScript(() => {
      try { localStorage.setItem('ZLegendsResolution', 'balanced'); } catch (_) {}
      try { localStorage.setItem('ZLegendsFilter', 'crisp'); } catch (_) {}
    });

    const t0 = Date.now();
    await page.goto(GAME_URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => !!document.querySelector('#game'), null, { timeout: 30000 });

    // Wait for game iframe + Menu Inicial
    let gf = null;
    for (let i = 0; i < 60; i++) {
      gf = g();
      if (gf) break;
      await sleep(500);
    }
    if (!gf) throw new Error('game.html iframe never appeared');

    await gf.waitForFunction(
      () => window.cr_getC2Runtime?.()?.running_layout?.name === 'Menu Inicial' && !cr_getC2Runtime().isloading,
      null,
      { timeout: 150000 }
    );
    await sleep(1500);
    report.menu.loadMs = Date.now() - t0;
    await snapPng('01_menu_inicial');

    // Deep live runtime audit — find Pular_Introducoes, HUD, t240, t247, t267, global vars, texts!
    report.runtimeAudit = await gf.evaluate(() => {
      const r = cr_getC2Runtime();
      const getT = n => r.types_by_index.find(t => t && t.name === n);
      const t240 = getT('t240');
      const t247 = getT('t247');
      const t267 = getT('t267');
      const globals = (r.all_global_vars || []).map(v => [v.name, v.data]);
      const introGlobals = globals.filter(([n]) => /intro|pular|skip|cutscene|idioma|moeda|ponto|bloq|jog|inim/i.test(n));
      // Search ALL text instances, instvar names, event sheet group names, and strings for Pular_Introducoes
      const pularHits = [];
      for (const ty of r.types_by_index) {
        if (!ty) continue;
        if (Array.isArray(ty.instvar_names)) {
          ty.instvar_names.forEach((iv, i) => {
            if (/pular|intro/i.test(String(iv))) pularHits.push({ where: 'instvar', type: ty.name, name: iv, idx: i });
          });
        }
        if (Array.isArray(ty.animations)) {
          for (const a of ty.animations) {
            if (a?.name && /pular/i.test(a.name)) pularHits.push({ where: 'anim', type: ty.name, name: a.name });
          }
        }
        if (Array.isArray(ty.instances)) {
          for (const inst of ty.instances) {
            if (inst?.text && /pular|intro/i.test(inst.text)) {
              pularHits.push({ where: 'text', type: ty.name, text: inst.text.slice(0, 60) });
            }
          }
        }
      }
      const groupKeys = Object.keys(r.groups_by_name || {}).filter(k => /intro|pular|cutscene|ia|intelig/i.test(k));
      const layoutNames = Object.keys(r.layouts || {});
      return {
        layout: r.running_layout?.name,
        globalCount: globals.length,
        introGlobals,
        pularHits: pularHits.slice(0, 25),
        groupKeys: groupKeys.slice(0, 30),
        layoutNames,
        t240Frames: t240?.animations?.[0]?.frames?.length || 0,
        t247Frames: t247?.animations?.[0]?.frames?.length || 0,
        t267Anims: t267?.animations?.length || 0,
        hasFanSkins: !!window.ZLFanSkins,
        hasModMovesets: !!window.ZLModMovesets,
        hasPixelFX: !!window.ZLPixelFX,
        hasInGameSelect: !!window.ZLInGameSelect,
        rosterCount: window.ZLFanSkins?.getRoster?.()?.formCount || 0,
        buildId: window.ZLBuildId || '',
        skinPresets: Object.keys(window.ZLFanSkins?.PRESETS || {}).length,
      };
    });
    console.log('RUNTIME_AUDIT', JSON.stringify(report.runtimeAudit));

    // Helper: click inside game canvas using C2 base coords 960x514
    const clickCanvas = async (x, y) => {
      const box = await page.frameLocator('#game').locator('canvas').boundingBox();
      await page.mouse.click(box.x + (box.width * x) / 960, box.y + (box.height * y) / 514);
    };

    // Confirm zero title-screen overlay banner on Menu Inicial
    report.menuBanner = await gf.evaluate(() => ({
      visible: !!document.getElementById('zl-menu-banner'),
      fullMod: !!window.ZLFanSkins?.isFullMod?.(),
      stageFilter: (document.getElementById('c2canvasdiv') || document.querySelector('canvas'))?.style?.filter || '',
    }));
    console.log('MENU_BANNER', JSON.stringify(report.menuBanner));

    // Go to Character Select
    await clickCanvas(150, 150);
    await gf.waitForFunction(
      () => cr_getC2Runtime()?.running_layout?.name === 'Nova Selecao De Personagens',
      null,
      { timeout: 60000 }
    );
    await sleep(1400);
    report.select.customBar = await gf.evaluate(() => {
      const bar = document.getElementById('zl-cs-bar');
      const cards = document.querySelectorAll('#zl-cs-strip .zl-cs-card');
      return { visible: !!bar && getComputedStyle(bar).display !== 'none', featuredCount: cards.length, fullMod: !!window.ZLFanSkins?.isFullMod?.() };
    });
    console.log('CUSTOM_SELECT_BAR', JSON.stringify(report.select.customBar));
    await snapPng('02_select_vanilla');

    // Click SSJ5 GOGITO directly inside the in-game Custom Characters bar!
    await gf.evaluate(() => {
      document.querySelector('#zl-cs-strip .zl-cs-card[data-mod-id="f2-m4"]')?.click?.();
    });
    await sleep(1100);
    report.select.gogito5 = await gf.evaluate(() => ({
      skin: window.ZLFanSkins.status(),
      t240Len: cr_getC2Runtime().types_by_index.find(t => t.name === 't240')?.animations?.[0]?.frames?.length,
      slot2Frame: cr_getC2Runtime().types_by_index.find(t => t.name === 't240')?.instances?.find(i => i.cur_frame === 2 || i.cur_frame >= 46)?.cur_frame,
    }));
    await snapPng('03_select_ssj5_gogito');

    // Also test expanding & closing the ALL 153 searchable custom grid!
    await gf.evaluate(() => window.ZLCustomSelect?.openGrid?.(true));
    await sleep(500);
    report.select.gridCount = await gf.evaluate(() => document.querySelectorAll('#zl-cg-body .zl-cs-card').length);
    await gf.evaluate(() => window.ZLCustomSelect?.openGrid?.(false));
    console.log('CUSTOM_GRID_COUNT', report.select.gridCount);

    // Test cycling form count on Gogeta (must cycle past 3 into 4, 5, 6!)
    const cycleSeq = await gf.evaluate(() => {
      const r = cr_getC2Runtime();
      const j = r.all_global_vars.find(v => v.name === 'Jogador');
      if (j) j.data = 2;
      window.ZLFanSkins.set('original');
      const seq = [];
      for (let i = 0; i < 8; i++) {
        seq.push(window.ZLInGameSelect.cycleForm(2));
      }
      return seq;
    });
    report.select.gogetaCycleSeq = cycleSeq;
    console.log('GOGETA_CYCLE_SEQ', JSON.stringify(cycleSeq));

    // Click SSJ5 Goku GT (f45-m1) directly inside the in-game Custom Characters bar!
    await gf.evaluate(() => {
      document.querySelector('#zl-cs-strip .zl-cs-card[data-mod-id="f45-m1"]')?.click?.();
    });
    await sleep(1100);
    await snapPng('04_select_ssj5_gokugt');

    // Helper: start a real battle cleanly through Character Select
    async function launchBattle(skinId, p1Id, p2Id, label, opts = {}) {
      const info = { label, skinId, p1Id, p2Id, introShots: [], actions: [], movements: [], samples: {} };
      await gf.evaluate(() => {
        const r = cr_getC2Runtime();
        if (r.running_layout?.name !== 'Nova Selecao De Personagens') {
          r.changelayout = r.layouts['Nova Selecao De Personagens'];
        }
      });
      await gf.waitForFunction(
        () => cr_getC2Runtime()?.running_layout?.name === 'Nova Selecao De Personagens',
        null,
        { timeout: 30000 }
      );
      await sleep(900);
      await page.selectOption('#fan-skin', skinId);
      await sleep(600);
      await gf.evaluate(({ p1, p2 }) => {
        const r = cr_getC2Runtime();
        const sv = (n, v) => { const x = r.all_global_vars.find(g => g.name === n); if (x) x.data = v; };
        sv('Jogador', p1);
        sv('Inimigo', p2);
        sv('Quantidade_De_Jogadores', 1);
        sv('Quantidade_De_Inimigos', 1);
        sv('Pular_Introducoes', 0);
        sv('BLOQUEAR_CONTROLES', 0);
        r.changelayout = r.layouts['Cena De Luta'];
      }, { p1: p1Id, p2: p2Id });

      // Watch REAL battle-start intro (do NOT skip immediately!)
      await gf.waitForFunction(
        () => cr_getC2Runtime()?.running_layout?.name === 'Cena De Luta',
        null,
        { timeout: 30000 }
      );
      const introSeen = [];
      let introCaptured = false;
      let introCutCaptured = false;
      const introStart = Date.now();
      for (let step = 0; step < 36; step++) {
        await sleep(320);
        const st = await gf.evaluate(() => {
          const r = cr_getC2Runtime();
          const gv = n => r.all_global_vars.find(v => v.name === n)?.data;
          const p1 = r.types_by_index.find(t => t.name === 't403')?.instances?.[0];
          const t267All = r.types_by_index.find(t => t.name === 't267')?.instances || [];
          const t267 = t267All.find(i => i.visible && i.opacity > 0.01);
          const t247 = r.types_by_index.find(t => t.name === 't247')?.instances?.find(i => i.x < 542);
          return {
            layout: r.running_layout?.name,
            blocked: gv('BLOQUEAR_CONTROLES'),
            introFlag: gv('INTRO_DOS_PERSONAGENS'),
            p1Type: p1?.type?.name,
            p1Anim: p1?.cur_animation?.name,
            p1Frame: p1?.cur_frame,
            p1Speed: p1?.cur_animation?.speed,
            p1File: p1?.curFrame?.texture_file,
            p1Iv: p1?.type?.instvar_names?.map((n, i) => [n, p1.instance_vars?.[i]]).filter(([n]) => /ki|energ|vida|hp/i.test(String(n))).slice(0, 8),
            cutAnim: t267?.cur_animation?.name || null,
            cutFile: t267?.curFrame?.texture_file || null,
            cutVis: !!t267,
            hudFrame: t247?.cur_frame ?? null,
          };
        });
        if (st.cutAnim || (st.p1Anim && /intro/i.test(st.p1Anim))) {
          introSeen.push({ t: Date.now() - introStart, p1Anim: st.p1Anim, p1Frame: st.p1Frame, p1Speed: st.p1Speed, cutAnim: st.cutAnim, cutFile: st.cutFile, blocked: st.blocked });
          if (opts.captureIntro && ((st.cutAnim && !introCutCaptured) || (!introCaptured && step >= 3))) {
            await snapPng(`${label}_intro`);
            introCaptured = true;
            if (st.cutAnim) introCutCaptured = true;
            info.introShots.push(`${label}_intro`);
          }
        }
        if (st.introFlag === 0 && st.blocked === 0 && step >= 4 && !st.cutVis) {
          info.readyMs = Date.now() - introStart;
          info.hudFrameAtReady = st.hudFrame;
          info.p1Type = st.p1Type;
          info.p1Vars = st.p1Iv;
          break;
        }
      }
      info.introEvents = introSeen.slice(0, 20);

      // If still blocked after waiting, tap skip button once and log that bug!
      const stillBlocked = await gf.evaluate(() => cr_getC2Runtime().all_global_vars.find(v => v.name === 'BLOQUEAR_CONTROLES')?.data);
      if (stillBlocked) {
        info.wasStillBlockedAfterIntro = true;
        await clickCanvas(920, 21);
        await sleep(1000);
      }

      // Pause opponent AI ONLY when testing exact moves/shots
      if (opts.pauseAI) {
        await gf.evaluate(() => {
          const r = cr_getC2Runtime();
          for (const n of ['inimigo ia', 'inteligencia do inimigo']) {
            if (r.groups_by_name?.[n]) r.groups_by_name[n].setGroupActive(false);
          }
        });
      }

      // Wait 1.6s past unlock so the READY? ink splash fades cleanly before idle screenshot & movement tests
      if (opts.playMoves) await sleep(1600);
      // Give textures 1.2s to finish uploading, capture idle shot with live aura + HUD faceset!
      await sleep(1200);
      if (opts.captureIdle) await snapPng(`${label}_idle`);
      info.skinStatus = await gf.evaluate(() => {
        const st = window.ZLFanSkins.status();
        const r = cr_getC2Runtime();
        const t247 = r.types_by_index.find(t => t && t.name === 't247');
        const p1Hud = t247?.instances?.find(i => i.x < 542);
        const fInfo = idx => {
          const fr = t247?.animations?.[0]?.frames?.[idx];
          return fr ? { f: fr.texture_file, x: fr.offx, y: fr.offy, w: fr.width, h: fr.height, sp: fr.spritesheeted } : null;
        };
        st.t247Cur = p1Hud ? { cf: p1Hud.cur_frame, x: Math.round(p1Hud.x), y: Math.round(p1Hud.y), w: Math.round(p1Hud.width), h: Math.round(p1Hud.height), fr: fInfo(p1Hud.cur_frame) } : null;
        st.t247Diag = { 45: fInfo(45), 50: fInfo(50), 53: fInfo(53), 57: fInfo(57), 196: fInfo(196) };
        st.hudTexts = r.types_by_index
          .filter(t => t && Array.isArray(t.instances) && t.instances.some(i => typeof i?.text === 'string'))
          .flatMap(t => t.instances.filter(i => typeof i.text === 'string' && i.x < 480 && i.y < 140 && i.text.trim()).map(i => ({ type: t.name, text: i.text.trim().slice(0, 32), x: Math.round(i.x), y: Math.round(i.y) })))
          .slice(0, 8);
        st.rightHudTexts = r.types_by_index
          .filter(t => t && Array.isArray(t.instances) && t.instances.some(i => typeof i?.text === 'string'))
          .flatMap(t => t.instances.filter(i => typeof i.text === 'string' && i.x >= 480 && i.y < 140 && i.text.trim()).map(i => ({ type: t.name, text: i.text.trim().slice(0, 32), x: Math.round(i.x), y: Math.round(i.y) })))
          .slice(0, 8);
        st.customBarHiddenInBattle = (() => {
          const b = document.getElementById('zl-cs-bar');
          return !b || getComputedStyle(b).display === 'none';
        })();
        const t267Type = r.types_by_index.find(t => t && t.name === 't267');
        const t267IdleVis = (t267Type?.instances || []).filter(i => i && i.visible).map(i => ({ anim: i.cur_animation?.name || null, op: i.opacity, sheet: i.curFrame?.texture_file || null }));
        const cutSample = (t267Type?.animations || [])
          .filter(a => /^(GogetaBlue|VegettoBlue|GokuGT|GokuGt|GokuUi)/i.test(String(a?.name || '')))
          .slice(0, 30)
          .map(a => ({
            name: a.name,
            n: (a.frames || []).length,
            f0: a.frames?.[0] ? [a.frames[0].texture_file?.split('/').pop(), a.frames[0].width, a.frames[0].height] : null,
          }));
        const rosterInfo = window.ZLFanSkins?.getRoster?.() || {};
        st.cutsceneAudit = {
          bakedCutKeys: Object.keys(rosterInfo.bakedCutscenes || {}),
          introCutKeys: Object.keys(rosterInfo.introCutsceneSheets || {}),
          f45IntroSheets: rosterInfo.introCutsceneSheets?.['f45-m1'] || [],
          f2m1IntroSheets: rosterInfo.introCutsceneSheets?.['f2-m1'] || [],
          f2m4IntroSheets: rosterInfo.introCutsceneSheets?.['f2-m4'] || [],
          t267AtIdle: t267IdleVis,
          cutSample,
        };
        const fam403 = r.types_by_index.find(t => t && t.name === 't403');
        st.battleSprites = (fam403?.instances || []).map(i => ({
          type: i?.type?.name, x: Math.round(i?.x || 0), tex: i?.curFrame?.texture_file,
          inMap: !!(rosterInfo.bakedSheets?.[i?.curFrame?.texture_file]),
        }));
        return st;
      });

      // Measure real FPS / frame timing over 1.2s
      info.perf = await gf.evaluate(async () => {
        const times = [];
        let last = performance.now();
        await new Promise(resolve => {
          const step = () => {
            const now = performance.now();
            times.push(now - last);
            last = now;
            if (times.length >= 25) resolve();
            else requestAnimationFrame(step);
          };
          requestAnimationFrame(step);
        });
        const avg = times.reduce((a, b) => a + b, 0) / times.length;
        return {
          avgFrameMs: Math.round(avg * 10) / 10,
          estFps: Math.round((1000 / Math.max(1, avg)) * 10) / 10,
          maxFrameMs: Math.round(Math.max(...times) * 10) / 10,
          heapMb: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null,
        };
      });

      const snapState = () => gf.evaluate(() => {
        const r = cr_getC2Runtime();
        const box = r.types_by_index.find(t => t.name === 't384')?.instances?.[0];
        const p1 = r.types_by_index.find(t => t.name === 't403')?.instances?.[0];
        const fx = r.types_by_index
          .filter(t => t && /^t(28[0-9]|29[0-9]|3[0-7][0-9])$/.test(t.name) && Array.isArray(t.instances) && t.instances.length)
          .flatMap(t => t.instances.filter(i => i.visible && i.curFrame?.texture_file).map(i => ({ type: t.name, file: i.curFrame.texture_file, x: Math.round(i.x), y: Math.round(i.y) })))
          .slice(0, 12);
        return {
          x: Math.round((box?.x || 0) * 10) / 10,
          y: Math.round((box?.y || 0) * 10) / 10,
          anim: p1?.cur_animation?.name,
          file: p1?.curFrame?.texture_file,
          speed: p1?.cur_animation?.speed,
          timescale: r.timescale,
          blocked: r.all_global_vars.find(v => v.name === 'BLOQUEAR_CONTROLES')?.data,
          fx,
        };
      });

      if (opts.playMoves) {
        await page.locator('#game').focus();
        for (const [key, holdMs] of [['d', 420], ['a', 420], ['w', 350], ['q', 260]]) {
          const a = await snapState();
          await page.keyboard.down(key);
          await sleep(holdMs);
          const z = await snapState();
          await page.keyboard.up(key);
          info.movements.push({ key, x0: a.x, x1: z.x, dx: Math.round((z.x - a.x) * 10) / 10, dy: Math.round((z.y - a.y) * 10) / 10, animAfter: z.anim, ts: z.timescale });
          await sleep(350);
        }

        // Charge ki (Space) then test J/K/L/P/O/E/R/T!
        await page.keyboard.down('Space');
        await sleep(2200);
        if (opts.captureCharge) await snapPng(`${label}_charge`);
        await page.keyboard.up('Space');
        await sleep(300);

        for (const key of ['j', 'k', 'l', 'p', 'e', 'r', 't', 'o']) {
          const seen = new Set();
          const fxSeen = new Set();
          await page.keyboard.down(key);
          for (let n = 0; n < 7; n++) {
            await sleep(95);
            const st = await snapState();
            if (st.anim) seen.add(st.anim);
            for (const f of st.fx) fxSeen.add(path.basename(f.file));
            if (opts.captureActionKey === key && n === 2) {
              await snapPng(`${label}_${key}`);
            }
          }
          await page.keyboard.up(key);
          const endSt = await snapState();
          info.actions.push({ key, anims: [...seen], fx: [...fxSeen].slice(0, 8), timescaleAfter: endSt.timescale });
          await sleep(key === 't' || key === 'o' ? 900 : 450);
        }
      }

      // Check switching back to original restores speed & timescale!
      if (opts.testRevert) {
        await page.selectOption('#fan-skin', 'original');
        await sleep(500);
        info.afterRevert = await gf.evaluate(() => ({
          selected: window.ZLFanSkins.status().selected,
          timescale: cr_getC2Runtime().timescale,
          textures: window.ZLFanSkins.status().textures.length,
        }));
      }

      report.matches.push(info);
      console.log('MATCH_REPORT', label, JSON.stringify({
        readyMs: info.readyMs,
        wasStillBlockedAfterIntro: info.wasStillBlockedAfterIntro,
        hudFrameAtReady: info.hudFrameAtReady,
        p1Type: info.p1Type,
        introCount: info.introEvents.length,
        perf: info.perf,
        movements: info.movements,
        actions: info.actions,
        afterRevert: info.afterRevert,
        skinTextures: info.skinStatus?.textures?.length || 0,
      }));
    }

    // 1) SSJ5 Goku GT (f45-m1) vs Gogeta (watch REAL multi-stage SSJ5 intro + charge + attacks!)
    await launchBattle('f45-m1', 45, 2, 'ssj5_gokugt', {
      pauseAI: true, captureIntro: true, captureIdle: true, captureCharge: true, playMoves: true, captureActionKey: 'p', testRevert: true,
    });

    // 2) SSJ5 GOGITO (f2-m4) vs Vegito (watch REAL SSJ5 GOGITO splash cutscene + movements + ki + E/R/T!)
    await launchBattle('f2-m4', 2, 3, 'ssj5_gogito', {
      pauseAI: true, captureIntro: true, captureIdle: true, captureCharge: true, playMoves: true, captureActionKey: 't',
    });

    // 3) GOGITO Fusion (f2-m1) — watch real Fusion intro!
    await launchBattle('f2-m1', 2, 3, 'gogito_fusion', { pauseAI: true, captureIntro: true, captureIdle: true });

    // 4) GOGITO Potara (f3-m2)
    await launchBattle('f3-m2', 3, 2, 'gogito_potara', { pauseAI: true, captureIntro: false, captureIdle: true });

    // 5) MUI Ego Gogeta (f2-m2)
    await launchBattle('f2-m2', 2, 3, 'mui_ego_gogeta', { pauseAI: true, captureIntro: false, captureIdle: true });

    // 6) True MUI Goku (f1-m1) — REAL AI ON smoke test!
    await launchBattle('f1-m1', 1, 34, 'true_mui_goku', { pauseAI: false, captureIntro: false, captureIdle: true });

  } finally {
    await browser.close();
  }

  fs.writeFileSync(path.join(OUT_DIR, 'report.json'), JSON.stringify(report, null, 2));
  console.log('SUMMARY_ERRORS', JSON.stringify({
    pageErrors: report.pageErrors,
    consoleErrors: report.consoleErrors.slice(0, 20),
    failedRequests: report.failedRequests.slice(0, 20),
    httpErrors: report.httpErrors.slice(0, 20),
    screenshots: report.screenshots.length,
  }));
}

main().catch(err => {
  console.error('PLAYTEST_FATAL:', err);
  process.exit(1);
});

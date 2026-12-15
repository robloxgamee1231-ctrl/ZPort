/* Silent decodeAudioData shield + Construct 2 browser save setup.
   Never synthesizes fake audio; replaces corrupt/unsupported legacy clips with a tiny silent buffer
   so browsers never throw uncaught "Unable to decode audio data" errors. */
(() => {
  'use strict';
  function patchDecodeShield(Ctor) {
    if (!Ctor || !Ctor.prototype || typeof Ctor.prototype.decodeAudioData !== 'function') return;
    if (Ctor.prototype.decodeAudioData.__zlSilentShield) return;
    const orig = Ctor.prototype.decodeAudioData;
    const makeSilent = ac => {
      try {
        if (ac && typeof ac.createBuffer === 'function') return ac.createBuffer(1, 256, ac.sampleRate || 44100);
      } catch (_) {}
      return null;
    };
    const wrapped = function (data, ok, err) {
      const self = this;
      const fallback = () => {
        const silent = makeSilent(self);
        if (silent && typeof ok === 'function') {
          try { ok(silent); return silent; } catch (_) {}
        }
        return silent;
      };
      try {
        if (typeof ok === 'function' || typeof err === 'function') {
          const ret = orig.call(self, data, ok, fallback);
          if (ret && typeof ret.catch === 'function') return ret.catch(() => makeSilent(self));
          return ret;
        }
        const prom = orig.call(self, data);
        if (prom && typeof prom.catch === 'function') return prom.catch(() => makeSilent(self));
        return prom;
      } catch (_) {
        return fallback();
      }
    };
    wrapped.__zlSilentShield = true;
    Ctor.prototype.decodeAudioData = wrapped;
  }
  patchDecodeShield(window.AudioContext);
  patchDecodeShield(window.webkitAudioContext);
  patchDecodeShield(window.OfflineAudioContext);
})();

(async () => {
  const status = document.getElementById('status');
  const statusText = document.getElementById('status-text');
  const loadFill = document.getElementById('zl-load-fill');
  const startMs = Date.now();
  let setupFailed = false;
  let loadError = '';
  let loadFinished = false;

  const setStatus = (text, pct) => {
    if (status) status.hidden = false;
    if (statusText) statusText.textContent = text;
    else if (status) status.textContent = text;
    if (loadFill && Number.isFinite(pct)) {
      loadFill.style.width = `${Math.max(6, Math.min(100, Math.round(pct)))}%`;
    }
  };
  const reportLoadError = msg => {
    if (loadFinished || !msg) return;
    loadError = String(msg).slice(0, 220);
    if (status && status.classList) status.classList.add('is-error');
    setStatus(`Load error: ${loadError} — try hard-refreshing (Ctrl+Shift+R).`, 100);
    console.error('Game load error:', msg);
  };
  window.ZLReportLoadError = reportLoadError;

  if (typeof window.addEventListener === 'function') {
    window.addEventListener('error', ev => {
      if (!loadFinished && ev?.message) reportLoadError(ev.message);
    });
    window.addEventListener('unhandledrejection', ev => {
      if (!loadFinished && ev?.reason) {
        const msg = ev.reason?.message || String(ev.reason);
        if (!/audio|decode/i.test(msg)) reportLoadError(msg);
      }
    });
  }

  async function runSaveSetup() {
    const marker = 'ZLegendsBrowserSetupV2';
    if (!(await localforage.getItem(marker))) {
      const keys = ['Idioma_Selecionado', ...window.gameUnlockKeys];
      if (!(await localforage.getItem('ZLegendsBrowserBackupV1'))) {
        const backup = {};
        for (const key of keys) backup[key] = await localforage.getItem(key);
        await localforage.setItem('ZLegendsBrowserBackupV1', backup);
      }
      for (const key of keys) await localforage.setItem(key, 1);
      await localforage.setItem(marker, true);
    }
  }

  try {
    let timeoutId = 0;
    const timeout = new Promise((_, reject) => {
      timeoutId = setTimeout(() => reject(new Error('save-setup-timeout')), 3500);
    });
    try {
      await Promise.race([runSaveSetup(), timeout]);
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
    }
    if (!loadError) setStatus('Loading game… · Made and ported by ndx');
  } catch (error) {
    setupFailed = true;
    if (!loadError) setStatus('Save setup skipped; starting game…');
    console.error('Game save setup failed:', error);
  }
  cr_createRuntime('c2canvas');
  document.addEventListener('visibilitychange', () => cr_setSuspended(document.hidden));
  const poll = setInterval(() => {
    const runtime = window.cr_getC2Runtime?.();
    if (runtime && runtime.running_layout && !runtime.isloading) {
      loadFinished = true;
      if (!loadError && !setupFailed && status) status.hidden = true;
      else if (!loadError && setupFailed && status) {
        setTimeout(() => { if (!loadError && status) status.hidden = true; }, 2500);
      }
      clearInterval(poll);
      return;
    }
    if (loadError) return;
    if (runtime && runtime.isloading && Number.isFinite(runtime.progress) && runtime.progress > 0) {
      const pct = Math.min(99, Math.round(runtime.progress * 100));
      setStatus(`Loading game… ${pct}% · Made and ported by ndx`, pct);
    } else if (Date.now() - startMs > 25000) {
      setStatus('Still loading game data (59 MB)… please wait or hard-refresh (Ctrl+Shift+R).', 18);
    }
  }, 500);
})();

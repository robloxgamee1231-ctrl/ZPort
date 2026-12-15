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
  let setupFailed = false;
  try {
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
    status.textContent = 'Loading game… · Made and ported by ndx';
  } catch (error) {
    setupFailed = true;
    status.textContent = 'Save setup failed; automatic unlocks and English may not apply.';
    console.error('Game save setup failed:', error);
  }
  cr_createRuntime('c2canvas');
  document.addEventListener('visibilitychange', () => cr_setSuspended(document.hidden));
  const poll = setInterval(() => {
    const runtime = window.cr_getC2Runtime?.();
    if (runtime && runtime.running_layout && !runtime.isloading) {
      if (!setupFailed) status.hidden = true;
      clearInterval(poll);
    }
  }, 1000);
})();

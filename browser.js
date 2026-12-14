/* Set up the game's own LocalStorage values before Construct starts. */
(async () => {
  const status = document.getElementById('status');
  let setupFailed = false;
  try {
    const marker = 'ZLegendsBrowserSetupV1';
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
    status.textContent = 'Loading game…';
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

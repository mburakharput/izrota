/* Shared configuration and constants for İzrota (MV3 service worker, content scripts, popup & options). */
(() => {
  const PSA_HOSTS = Object.freeze(['psa.wf', 'psa.rip', 'psarips.is']);
  const FINAL_HOST = 'get-to.link';
  const FILE_HOSTS = Object.freeze([
    'megaup.net',
    'mega.nz',
    'uploady.io',
    'nitroflare.com',
    'rapidgator.net',
    'gofile.io',
    'katfile.com',
    'katfile.co',
    'usersdrive.com',
    'ddownload.com',
    'hexload.com',
    'clickupload.click',
    'send.now',
    'fileserve.com',
    'fast-down.com',
    'mdiaload.com',
    'vikingfile.com'
  ]);
  const DEFAULT_SETTINGS = Object.freeze({
    enabled: true,
    autoScan: true,
    theme: 'system',
    diagnosticsMode: false,
    sources: Object.freeze({rlsbb: true, knaben: true}),
    preferredHosts: Object.freeze([])
  });
  function getVersion() {
    try {
      return chrome?.runtime?.getManifest?.().version || '0.0.0';
    } catch {
      return '0.0.0';
    }
  }
  function isPsaHost(hostname) {
    return typeof hostname === 'string' && PSA_HOSTS.includes(hostname.toLowerCase());
  }
  function normalizeSources(value) {
    return {
      rlsbb: value?.rlsbb !== false,
      knaben: value?.knaben !== false
    };
  }
  function normalizePreferredHosts(value) {
    if (!Array.isArray(value)) return [];
    return [...new Set(value.map(v => String(v || '').toLowerCase()).filter(v => FILE_HOSTS.includes(v)))];
  }
  function normalizeTheme(value) {
    return value === 'light' || value === 'dark' ? value : 'system';
  }
  function applyTheme(target, theme) {
    const mode = normalizeTheme(theme);
    if (!target) return mode;
    if (mode === 'system') target.removeAttribute('data-theme');
    else target.setAttribute('data-theme', mode);
    return mode;
  }
  function t(key, fallback = '') {
    try {
      const value = chrome?.i18n?.getMessage?.(key);
      return value || fallback;
    } catch {
      return fallback;
    }
  }
  globalThis.IzrotaConfig = Object.freeze({
    PSA_HOSTS,
    FINAL_HOST,
    FILE_HOSTS,
    DEFAULT_SETTINGS,
    getVersion,
    isPsaHost,
    normalizeSources,
    normalizePreferredHosts,
    normalizeTheme,
    applyTheme,
    t
  });
})();

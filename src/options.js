(() => {
  const toast = document.getElementById('toast');
  let toastTimer;
  function notify(msg) {
    toast.textContent = msg || IzrotaConfig.t('savedMessage', 'Ayarlar kaydedildi.');
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.hidden = true; }, 2200);
  }
  function applyI18n() {
    for (const el of document.querySelectorAll('[data-i18n]')) {
      const msg = IzrotaConfig.t(el.dataset.i18n);
      if (msg) el.textContent = msg;
    }
  }
  function groupRegisteredSites(scripts) {
    const sites = new Map();
    for (const script of scripts) {
      const match = script.matches?.[0];
      if (!match) continue;
      let host = '';
      try { host = new URL(match.replace(/\/\*$/, '/')).hostname; } catch { continue; }
      if (!host) continue;
      if (!sites.has(host)) sites.set(host, {host, ids: [], origin: `https://${host}/*`});
      sites.get(host).ids.push(script.id);
    }
    return [...sites.values()].sort((a, b) => a.host.localeCompare(b.host));
  }
  async function renderSites() {
    const container = document.getElementById('sites-list');
    container.replaceChildren();
    const scripts = await chrome.scripting.getRegisteredContentScripts();
    const sites = groupRegisteredSites(scripts);
    if (!sites.length) {
      const p = document.createElement('p');
      p.className = 'empty';
      p.textContent = IzrotaConfig.t('addedSitesEmpty', 'Henüz eklenen site yok.');
      container.append(p);
      return;
    }
    for (const site of sites) {
      const row = document.createElement('div');
      row.className = 'list-row';
      const meta = document.createElement('div');
      meta.className = 'list-meta';
      meta.textContent = site.host;
      const small = document.createElement('small');
      small.textContent = `${site.ids.length} betik`;
      meta.append(small);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = IzrotaConfig.t('removeLabel', 'Kaldır');
      btn.addEventListener('click', async () => {
        await chrome.scripting.unregisterContentScripts({ids: site.ids});
        await chrome.permissions.remove({origins: [site.origin]}).catch(() => {});
        await renderSites();
        notify(`${site.host} kaldırıldı.`);
      });
      row.append(meta, btn);
      container.append(row);
    }
  }
  async function renderCache() {
    const container = document.getElementById('cache-list');
    container.replaceChildren();
    const {cache = {}} = await chrome.storage.local.get({cache: {}});
    const entries = Object.entries(cache).sort((a, b) => (b[1]?.time || 0) - (a[1]?.time || 0));
    if (!entries.length) {
      const p = document.createElement('p');
      p.className = 'empty';
      p.textContent = IzrotaConfig.t('optionsCacheEmpty', 'Henüz hatırlanan bağlantı yok.');
      container.append(p);
      return;
    }
    for (const [source, value] of entries) {
      const row = document.createElement('div');
      row.className = 'list-row';
      const meta = document.createElement('div');
      meta.className = 'list-meta';
      meta.textContent = source;
      const small = document.createElement('small');
      const date = value?.time ? new Date(value.time).toLocaleString() : '';
      small.textContent = `${value?.destination || ''}${date ? ' · ' + date : ''}`;
      meta.append(small);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = IzrotaConfig.t('removeLabel', 'Kaldır');
      btn.addEventListener('click', async () => {
        const current = (await chrome.storage.local.get({cache: {}})).cache || {};
        delete current[source];
        await chrome.storage.local.set({cache: current});
        await renderCache();
        notify('Kayıt silindi.');
      });
      row.append(meta, btn);
      container.append(row);
    }
  }
  async function init() {
    document.getElementById('version').textContent = IzrotaConfig.getVersion();
    applyI18n();
    const settings = await chrome.storage.local.get({
      theme: 'system',
      sources: IzrotaConfig.DEFAULT_SETTINGS.sources,
      preferredHosts: [],
      diagnosticsMode: false
    });
    const theme = IzrotaConfig.normalizeTheme(settings.theme);
    IzrotaConfig.applyTheme(document.documentElement, theme);
    for (const radio of document.querySelectorAll('input[name="theme"]')) {
      radio.checked = radio.value === theme;
      radio.addEventListener('change', async () => {
        if (!radio.checked) return;
        IzrotaConfig.applyTheme(document.documentElement, radio.value);
        await chrome.storage.local.set({theme: radio.value});
        notify();
      });
    }
    const sources = IzrotaConfig.normalizeSources(settings.sources);
    const rlsbb = document.getElementById('src-rlsbb');
    const knaben = document.getElementById('src-knaben');
    rlsbb.checked = sources.rlsbb;
    knaben.checked = sources.knaben;
    async function saveSources() {
      await chrome.storage.local.set({sources: {rlsbb: rlsbb.checked, knaben: knaben.checked}});
      notify();
    }
    rlsbb.addEventListener('change', saveSources);
    knaben.addEventListener('change', saveSources);

    const diag = document.getElementById('diagnostics-mode');
    diag.checked = settings.diagnosticsMode === true;
    diag.addEventListener('change', async () => {
      await chrome.storage.local.set({diagnosticsMode: diag.checked});
      notify();
    });

    const selected = new Set(IzrotaConfig.normalizePreferredHosts(settings.preferredHosts));
    const hostsGrid = document.getElementById('hosts-grid');
    hostsGrid.replaceChildren();
    for (const host of IzrotaConfig.FILE_HOSTS) {
      const label = document.createElement('label');
      label.className = 'host-chip';
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.checked = selected.has(host);
      input.addEventListener('change', async () => {
        if (input.checked) selected.add(host);
        else selected.delete(host);
        await chrome.storage.local.set({preferredHosts: [...selected]});
        notify();
      });
      const text = document.createElement('span');
      text.textContent = host;
      label.append(input, text);
      hostsGrid.append(label);
    }

    document.getElementById('clear-cache').addEventListener('click', async () => {
      await chrome.storage.local.set({cache: {}});
      await chrome.storage.session.clear();
      await renderCache();
      notify('Hatırlanan bağlantılar temizlendi.');
    });

    await renderSites().catch(() => {});
    await renderCache().catch(() => {});
  }
  init().catch(() => {});
})();

const status = document.getElementById('status');
const toggle = document.getElementById('toggle');
const add = document.getElementById('add');
const cacheCount = document.getElementById('cache-count');
const addedSitesList = document.getElementById('added-sites-list');
const unknownBanner = document.getElementById('unknown-host-banner');
const unknownText = document.getElementById('unknown-host-text');
const unknownAdd = document.getElementById('unknown-host-add');
let detectedUnknownHost = null;
let enabled = true, tab;
const psaPath = /^\/(?:tv-show|movie|movies)\/[^/]+\/?$/i;
const psaGoto = /^\/goto\//i;
const psaSite = url => IzrotaConfig.isPsaHost(url.hostname) || /^psa\./i.test(url.hostname) || psaPath.test(url.pathname) || psaGoto.test(url.pathname);
const psaId = host => 'psa-site-' + host.replace(/[^a-z0-9-]/gi, '-');

function applyI18n() {
  for (const el of document.querySelectorAll('[data-i18n]')) {
    const key = el.dataset.i18n;
    const msg = IzrotaConfig.t(key);
    if (msg) el.textContent = msg;
  }
}

document.getElementById('version').textContent = IzrotaConfig.getVersion();
applyI18n();

function paint() {
  toggle.textContent = enabled ? IzrotaConfig.t('btnPause', 'Duraklat') : IzrotaConfig.t('btnEnable', 'Etkinleştir');
  toggle.disabled = false;
  document.body.dataset.enabled = String(enabled);
  document.getElementById('activity').textContent = enabled
    ? IzrotaConfig.t('activityActive', 'İzrota etkin')
    : IzrotaConfig.t('activityPaused', 'Duraklatıldı');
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

async function renderAddedSites() {
  addedSitesList.replaceChildren();
  const scripts = await chrome.scripting.getRegisteredContentScripts();
  const sites = groupRegisteredSites(scripts);
  if (!sites.length) {
    const p = document.createElement('p');
    p.textContent = IzrotaConfig.t('addedSitesEmpty', 'Henüz eklenen site yok.');
    addedSitesList.append(p);
    return;
  }
  for (const site of sites) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'action';
    button.textContent = `${site.host} — ${IzrotaConfig.t('removeLabel', 'Kaldır')}`;
    button.addEventListener('click', async () => {
      try {
        await chrome.scripting.unregisterContentScripts({ids: site.ids});
        await chrome.permissions.remove({origins: [site.origin]}).catch(() => {});
        await renderAddedSites();
        status.textContent = `${site.host} kaldırıldı.`;
        add.hidden = false;
      } catch (error) {
        status.textContent = 'Site kaldırılamadı: ' + error.message;
      }
    });
    addedSitesList.append(button);
  }
}

async function refresh() {
  const settings = await chrome.storage.local.get({enabled: true, autoScan: true, theme: 'system', cache: {}});
  IzrotaConfig.applyTheme(document.documentElement, settings.theme);
  enabled = settings.enabled;
  const cachedItems = Object.keys(settings.cache || {}).length;
  cacheCount.textContent = cachedItems ? String(cachedItems) : '';
  document.getElementById('auto-scan').checked = settings.autoScan;
  document.getElementById('auto-scan').disabled = false;
  paint();
  [tab] = await chrome.tabs.query({active: true, currentWindow: true});
  await renderAddedSites().catch(() => {});
  await renderUnknownHostSuggestion().catch(() => {});
  await renderAdControls().catch(error => { status.textContent = 'Reklam sekmesi ayarı okunamadı: ' + error.message; });
  try {
    const url = new URL(tab.url);
    add.disabled = url.protocol !== 'https:';
    if (psaSite(url)) {
      const registered = await chrome.scripting.getRegisteredContentScripts();
      const installed = IzrotaConfig.isPsaHost(url.hostname) || registered.some(script => script.id === psaId(url.hostname) + '-catalog');
      add.hidden = installed;
      if (!installed) {
        status.textContent = 'Bu PSA adresinde İzrota henüz etkin değil. Bu sitede de etkinleştir düğmesine bas.';
        return;
      }
      if (!psaGoto.test(url.pathname)) {
        status.textContent = psaPath.test(url.pathname)
          ? 'PSA film/dizi sayfası tanındı. Bağlantı bulma kartları sayfa üzerinde çalışır.'
          : 'PSA kataloğu tanındı. İzrota film/dizi bağlantılarını bu sitede destekliyor.';
        return;
      }
    }
    const result = await chrome.tabs.sendMessage(tab.id, {type: 'STATUS'});
    status.textContent = result.state;
    add.hidden = true;
  } catch {
    status.textContent = 'Bu sayfada asistan çalışmıyor. Desteklenen bir reklam sayfasını açıp yenile veya bu siteyi ekle.';
  }
}

async function renderUnknownHostSuggestion() {
  unknownBanner.hidden = true;
  detectedUnknownHost = null;
  if (!tab || !Number.isInteger(tab.id)) return;
  const result = await chrome.runtime.sendMessage({type: 'UNKNOWN_CHAIN_HOST_GET', tabId: tab.id});
  if (!result?.host) return;
  detectedUnknownHost = result.host;
  unknownText.textContent = `Aktif zincirde yeni bir ara site görüldü: ${result.host}`;
  unknownBanner.hidden = false;
}

unknownAdd.addEventListener('click', async () => {
  if (!detectedUnknownHost) return;
  const host = detectedUnknownHost;
  const match = `https://${host}/*`;
  try {
    const granted = await chrome.permissions.request({origins: [match]});
    if (!granted) { status.textContent = 'Site izni verilmedi.'; return; }
    const stem = 'added-' + host.replace(/[^a-z0-9]/gi, '-');
    const scripts = await chrome.scripting.getRegisteredContentScripts();
    const registered = new Set(scripts.map(script => script.id));
    const entries = [
      {id: stem + '-main', matches: [match], js: ['src/page-bridge.js'], world: 'MAIN', runAt: 'document_start', persistAcrossSessions: true},
      {id: stem + '-isolated', matches: [match], js: ['src/config.js', 'src/ui.js', 'src/assistant.js'], world: 'ISOLATED', runAt: 'document_start', persistAcrossSessions: true}
    ].filter(script => !registered.has(script.id));
    if (entries.length) await chrome.scripting.registerContentScripts(entries);
    if (tab?.url && new URL(tab.url).hostname === host) {
      await chrome.scripting.executeScript({target: {tabId: tab.id}, files: ['src/page-bridge.js'], world: 'MAIN'}).catch(() => {});
      await chrome.scripting.executeScript({target: {tabId: tab.id}, files: ['src/config.js', 'src/ui.js', 'src/assistant.js']}).catch(() => {});
    }
    unknownBanner.hidden = true;
    detectedUnknownHost = null;
    await renderAddedSites().catch(() => {});
    status.textContent = `${host} ara site olarak eklendi.`;
  } catch (error) {
    status.textContent = 'Ara site eklenemedi: ' + error.message;
  }
});

toggle.addEventListener('click', async () => {
  enabled = !enabled;
  await chrome.storage.local.set({enabled});
  paint();
  status.textContent = enabled ? 'Etkin. Açık sayfada işlemler sürdürülecek.' : 'Duraklatıldı.';
});

add.addEventListener('click', async () => {
  try {
    const url = new URL(tab.url);
    const match = `https://${url.hostname}/*`;
    // Edge presents the permission dialog for this one origin only.
    const granted = await chrome.permissions.request({origins: [match]});
    if (!granted) { status.textContent = 'Site izni verilmedi.'; return; }
    if (psaSite(url)) {
      const stem = psaId(url.hostname);
      const scripts = await chrome.scripting.getRegisteredContentScripts();
      const registered = new Set(scripts.map(script => script.id));
      const options = {persistAcrossSessions: true};
      const psaEntries = [
        {id: stem + '-catalog', matches: [match], js: ['src/config.js', 'src/catalog-links.js'], runAt: 'document_idle', ...options},
        {id: stem + '-finder', matches: [
          'https://' + url.hostname + '/tv-show/*',
          'https://' + url.hostname + '/movie/*',
          'https://' + url.hostname + '/movies/*'
        ], js: ['src/config.js', 'src/ui.js', 'src/finder-core.js', 'src/finder.js'], runAt: 'document_idle', ...options},
        {id: stem + '-goto-main', matches: ['https://' + url.hostname + '/goto/*'], js: ['src/page-bridge.js'], world: 'MAIN', runAt: 'document_start', ...options},
        {id: stem + '-goto-helper', matches: ['https://' + url.hostname + '/goto/*'], js: ['src/config.js', 'src/ui.js', 'src/assistant.js'], runAt: 'document_start', ...options}
      ].filter(script => !registered.has(script.id));
      if (psaEntries.length) await chrome.scripting.registerContentScripts(psaEntries);
      const files = ['src/config.js', 'src/catalog-links.js'];
      if (psaPath.test(url.pathname)) files.push('src/ui.js', 'src/finder-core.js', 'src/finder.js');
      if (psaGoto.test(url.pathname)) files.push('src/ui.js', 'src/assistant.js');
      await chrome.scripting.executeScript({target: {tabId: tab.id}, files});
      if (psaGoto.test(url.pathname)) await chrome.scripting.executeScript({target: {tabId: tab.id}, files: ['src/page-bridge.js'], world: 'MAIN'});
      await renderAddedSites().catch(() => {});
      status.textContent = 'Bu PSA adresi etkinleştirildi. Sonraki ziyaretlerinde de çalışacak.';
      add.hidden = true;
      return;
    }
    const stem = 'added-' + url.hostname.replace(/[^a-z0-9]/gi, '-');
    const scripts = await chrome.scripting.getRegisteredContentScripts();
    const registered = new Set(scripts.map(script => script.id));
    const entries = [
      {id: stem + '-main', matches: [match], js: ['src/page-bridge.js'], world: 'MAIN', runAt: 'document_start', persistAcrossSessions: true},
      {id: stem + '-isolated', matches: [match], js: ['src/config.js', 'src/ui.js', 'src/assistant.js'], world: 'ISOLATED', runAt: 'document_start', persistAcrossSessions: true}
    ].filter(script => !registered.has(script.id));
    if (entries.length) await chrome.scripting.registerContentScripts(entries);
    await chrome.scripting.executeScript({target: {tabId: tab.id}, files: ['src/page-bridge.js'], world: 'MAIN'});
    await chrome.scripting.executeScript({target: {tabId: tab.id}, files: ['src/config.js', 'src/ui.js', 'src/assistant.js']});
    await renderAddedSites().catch(() => {});
    status.textContent = 'Site eklendi. Sayfa izleniyor; gerekirse sayfayı yenile.';
    add.hidden = true;
  } catch (error) { status.textContent = 'Site eklenemedi: ' + error.message; }
});

document.getElementById('open-options').addEventListener('click', () => {
  if (chrome.runtime.openOptionsPage) chrome.runtime.openOptionsPage();
});

document.getElementById('clear').addEventListener('click', async () => {
  await chrome.storage.local.set({cache: {}});
  await chrome.storage.session.clear();
  cacheCount.textContent = '';
  status.textContent = 'Hatırlanan bağlantılar temizlendi.';
});

refresh().catch(error => { status.textContent = error.message; });

document.getElementById('auto-scan').addEventListener('change', async event => {
  await chrome.storage.local.set({autoScan: event.target.checked});
  status.textContent = event.target.checked
    ? 'Otomatik tarama açık. Açtığın sürümler için arama başlatılır.'
    : 'Otomatik tarama kapalı. Karttaki Bağlantıları ara düğmesini kullanabilirsin; mevcut sonuçları Gizle ile kapatabilirsin.';
});

const autoCloseControl = document.getElementById('ad-auto-close');
const markAdControl = document.getElementById('ad-mark');
const markAdLabel = document.getElementById('ad-mark-label');
const blockedAdList = document.getElementById('ad-blocked-list');
let popupAdConfig = {enabled: false, hosts: [], protected: false};
async function getAdState(host = '') {
  const result = await chrome.runtime.sendMessage({type: 'AD_TABS_GET', host});
  if (!Array.isArray(result.hosts)) throw new Error('Reklam sekmesi ayarları okunamadı');
  return result;
}
async function renderAdControls() {
  const host = tab?.url?.startsWith('https://') ? new URL(tab.url).hostname : '';
  popupAdConfig = await getAdState(host);
  autoCloseControl.checked = popupAdConfig.enabled;
  markAdControl.disabled = !host || popupAdConfig.protected;
  const marked = popupAdConfig.hosts.includes(host);
  markAdLabel.textContent = popupAdConfig.protected ? 'Bu site bağlantı zincirinde korunuyor' :
    marked ? 'Bu alan adını engelleme listesinden çıkar' : IzrotaConfig.t('adMark', 'Bu alan adını reklam olarak işaretle');
  blockedAdList.replaceChildren();
  if (!popupAdConfig.hosts.length) {
    const message = document.createElement('p');
    message.textContent = 'Henüz reklam alan adı işaretlenmedi.';
    blockedAdList.append(message);
  }
  for (const blockedHost of popupAdConfig.hosts) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'action';
    button.textContent = `${blockedHost} — ${IzrotaConfig.t('removeLabel', 'Kaldır')}`;
    button.addEventListener('click', async () => {
      const result = await chrome.runtime.sendMessage({type: 'AD_TABS_MARK', host: blockedHost, block: false});
      if (!result?.ok) { status.textContent = result?.error || 'Alan adı kaldırılamadı'; return; }
      await renderAdControls();
      status.textContent = 'Alan adı engelleme listesinden kaldırıldı.';
    });
    blockedAdList.append(button);
  }
}
autoCloseControl.addEventListener('change', async () => {
  const value = autoCloseControl.checked;
  try {
    const result = await chrome.runtime.sendMessage({type: 'AD_TABS_ENABLE', enabled: value});
    if (!result?.ok) throw new Error(result?.error || 'Ayar kaydedilemedi');
    status.textContent = value ? 'Reklam sekmesi koruması açıldı. Sadece işaretlediğin alan adları kapatılır.' :
      'Reklam sekmesi koruması kapatıldı.';
  } catch (error) { status.textContent = error.message; }
  await renderAdControls().catch(() => {});
});
markAdControl.addEventListener('click', async () => {
  try {
    const host = new URL(tab.url).hostname;
    const result = await chrome.runtime.sendMessage({
      type: 'AD_TABS_MARK', host, block: !popupAdConfig.hosts.includes(host)
    });
    if (!result?.ok) throw new Error(result?.error || 'Alan adı işaretlenemedi');
    await renderAdControls();
    status.textContent = 'Ayar kaydedildi. Yalnız PSA işleminin yeni açtığı reklam sekmeleri etkilenir.';
  } catch (error) { status.textContent = error.message; }
});

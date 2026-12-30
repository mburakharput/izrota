const status = document.getElementById('status');
const toggle = document.getElementById('toggle');
const add = document.getElementById('add');
let enabled = true, tab;
const psaPath = /^\/(?:tv-show|movie|movies)\/[^/]+\/?$/i;
const psaGoto = /^\/goto\//i;
const psaSite = url => ['psa.wf', 'psa.rip', 'psarips.is'].includes(url.hostname) || /^psa\./i.test(url.hostname) || psaPath.test(url.pathname) || psaGoto.test(url.pathname);
const psaId = host => 'psa-site-' + host.replace(/[^a-z0-9-]/gi, '-');
function paint() { toggle.textContent = enabled ? 'Duraklat' : 'Etkinleştir'; toggle.disabled = false; document.body.dataset.enabled=String(enabled); document.getElementById('activity').textContent=enabled?'İzrota etkin':'Duraklatıldı'; }
async function refresh() {
  const settings = await chrome.storage.local.get({enabled: true, autoScan: true});
  enabled=settings.enabled;
  document.getElementById('auto-scan').checked=settings.autoScan;
  document.getElementById('auto-scan').disabled=false;
  paint();
  [tab] = await chrome.tabs.query({active: true, currentWindow: true});
  await renderAdControls().catch(error => { status.textContent = 'Reklam sekmesi ayarı okunamadı: ' + error.message; });
  try {
    const url = new URL(tab.url);
    add.disabled = url.protocol !== 'https:';
    if (psaSite(url)) {
      const registered = await chrome.scripting.getRegisteredContentScripts();
      const installed = ['psa.wf', 'psa.rip', 'psarips.is'].includes(url.hostname) || registered.some(script => script.id === psaId(url.hostname) + '-catalog');
      add.hidden = installed;
      if (!installed) status.textContent = 'Bu PSA adresinde İzrota henüz etkin değil. Bu sitede de etkinleştir düğmesine bas.';
      if (!installed) return;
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
        {id: stem + '-catalog', matches: [match], js: ['src/catalog-links.js'], runAt: 'document_idle', ...options},
        {id: stem + '-finder', matches: [
          'https://' + url.hostname + '/tv-show/*',
          'https://' + url.hostname + '/movie/*',
          'https://' + url.hostname + '/movies/*'
        ], js: ['src/ui.js','src/finder-core.js','src/finder.js'], runAt: 'document_idle', ...options},
        {id: stem + '-goto-main', matches: ['https://' + url.hostname + '/goto/*'], js: ['src/page-bridge.js'], world: 'MAIN', runAt: 'document_start', ...options},
        {id: stem + '-goto-helper', matches: ['https://' + url.hostname + '/goto/*'], js: ['src/ui.js','src/assistant.js'], runAt: 'document_start', ...options}
      ].filter(script => !registered.has(script.id));
      if (psaEntries.length) await chrome.scripting.registerContentScripts(psaEntries);
      const files = ['src/catalog-links.js'];
      if (psaPath.test(url.pathname)) files.push('src/ui.js','src/finder-core.js','src/finder.js');
      if (psaGoto.test(url.pathname)) files.push('src/ui.js','src/assistant.js');
      await chrome.scripting.executeScript({target: {tabId: tab.id}, files});
      if (psaGoto.test(url.pathname)) await chrome.scripting.executeScript({target: {tabId: tab.id}, files: ['src/page-bridge.js'], world: 'MAIN'});
      status.textContent = 'Bu PSA adresi etkinleştirildi. Sonraki ziyaretlerinde de çalışacak.';
      add.hidden = true;
      return;
    }
    const stem = 'added-' + url.hostname.replace(/[^a-z0-9]/gi, '-');
    const scripts = await chrome.scripting.getRegisteredContentScripts();
    const registered = new Set(scripts.map(script => script.id));
    const entries = [
      {id: stem + '-main', matches: [match], js: ['src/page-bridge.js'], world: 'MAIN', runAt: 'document_start', persistAcrossSessions: true},
      {id: stem + '-isolated', matches: [match], js: ['src/ui.js', 'src/assistant.js'], world: 'ISOLATED', runAt: 'document_start', persistAcrossSessions: true}
    ].filter(script => !registered.has(script.id));
    if (entries.length) await chrome.scripting.registerContentScripts(entries);
    await chrome.scripting.executeScript({target: {tabId: tab.id}, files: ['src/page-bridge.js'], world: 'MAIN'});
    await chrome.scripting.executeScript({target: {tabId: tab.id}, files: ['src/ui.js', 'src/assistant.js']});
    status.textContent = 'Site eklendi. Sayfa izleniyor; gerekirse sayfayı yenile.';
    add.hidden = true;
  } catch (error) { status.textContent = 'Site eklenemedi: ' + error.message; }
});
document.getElementById('clear').addEventListener('click', async () => {
  await chrome.storage.local.set({cache: {}});
  await chrome.storage.session.clear();
  status.textContent = 'Hatırlanan bağlantılar temizlendi.';
});
refresh().catch(error => { status.textContent = error.message; });
document.getElementById('auto-scan').addEventListener('change',async event=>{
  await chrome.storage.local.set({autoScan:event.target.checked});
  status.textContent=event.target.checked?'Otomatik tarama açık. Açtığın sürümler için arama başlatılır.':'Otomatik tarama kapalı. Karttaki Bağlantıları ara düğmesini kullanabilirsin; mevcut sonuçları Gizle ile kapatabilirsin.';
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
    marked ? 'Bu alan adını engelleme listesinden çıkar' : 'Bu alan adını reklam olarak işaretle';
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
    button.textContent = blockedHost + ' — Kaldır';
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

const status = document.getElementById('status');
const toggle = document.getElementById('toggle');
const add = document.getElementById('add');
let enabled = true, tab;
const psaPath = /^\/(?:tv-show|movie|movies)\/[^/]+\/?$/i;
const psaGoto = /^\/goto\//i;
const psaSite = url => /^psa\./i.test(url.hostname) || psaPath.test(url.pathname) || psaGoto.test(url.pathname);
const psaId = host => 'psa-site-' + host.replace(/[^a-z0-9-]/gi, '-');
function paint() { toggle.textContent = enabled ? 'Duraklat' : 'Etkinleştir'; toggle.disabled = false; document.body.dataset.enabled=String(enabled); document.getElementById('activity').textContent=enabled?'İzrota etkin':'Duraklatıldı'; }
async function refresh() {
  const settings = await chrome.storage.local.get({enabled: true, autoScan: true});
  enabled=settings.enabled;
  document.getElementById('auto-scan').checked=settings.autoScan;
  document.getElementById('auto-scan').disabled=false;
  paint();
  [tab] = await chrome.tabs.query({active: true, currentWindow: true});
  try {
    const url = new URL(tab.url);
    add.disabled = url.protocol !== 'https:';
    if (psaSite(url)) {
      const registered = await chrome.scripting.getRegisteredContentScripts();
      const installed = ['psa.wf', 'psa.rip'].includes(url.hostname) || registered.some(script => script.id === psaId(url.hostname) + '-catalog');
      add.hidden = installed;
      if (!installed) status.textContent = 'Bu PSA adresinde İzrota henüz etkin değil. Bu sitede de etkinleştir düğmesine bas.';
      if (!installed) return;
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
        {id: stem + '-catalog', matches: [match], js: ['catalog-links.js'], runAt: 'document_idle', ...options},
        {id: stem + '-finder', matches: [
          'https://' + url.hostname + '/tv-show/*',
          'https://' + url.hostname + '/movie/*',
          'https://' + url.hostname + '/movies/*'
        ], js: ['ui.js','finder-core.js','finder.js'], runAt: 'document_idle', ...options},
        {id: stem + '-goto-main', matches: ['https://' + url.hostname + '/goto/*'], js: ['page-bridge.js'], world: 'MAIN', runAt: 'document_start', ...options},
        {id: stem + '-goto-helper', matches: ['https://' + url.hostname + '/goto/*'], js: ['ui.js','assistant.js'], runAt: 'document_start', ...options}
      ].filter(script => !registered.has(script.id));
      if (psaEntries.length) await chrome.scripting.registerContentScripts(psaEntries);
      const files = ['catalog-links.js'];
      if (psaPath.test(url.pathname)) files.push('ui.js','finder-core.js','finder.js');
      if (psaGoto.test(url.pathname)) files.push('ui.js','assistant.js');
      await chrome.scripting.executeScript({target: {tabId: tab.id}, files});
      if (psaGoto.test(url.pathname)) await chrome.scripting.executeScript({target: {tabId: tab.id}, files: ['page-bridge.js'], world: 'MAIN'});
      status.textContent = 'Bu PSA adresi etkinleştirildi. Sonraki ziyaretlerinde de çalışacak.';
      add.hidden = true;
      return;
    }
    const stem = 'added-' + url.hostname.replace(/[^a-z0-9]/gi, '-');
    const scripts = await chrome.scripting.getRegisteredContentScripts();
    const registered = new Set(scripts.map(script => script.id));
    const entries = [
      {id: stem + '-main', matches: [match], js: ['page-bridge.js'], world: 'MAIN', runAt: 'document_start', persistAcrossSessions: true},
      {id: stem + '-isolated', matches: [match], js: ['ui.js', 'assistant.js'], world: 'ISOLATED', runAt: 'document_start', persistAcrossSessions: true}
    ].filter(script => !registered.has(script.id));
    if (entries.length) await chrome.scripting.registerContentScripts(entries);
    await chrome.scripting.executeScript({target: {tabId: tab.id}, files: ['page-bridge.js'], world: 'MAIN'});
    await chrome.scripting.executeScript({target: {tabId: tab.id}, files: ['ui.js', 'assistant.js']});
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

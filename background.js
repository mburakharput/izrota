importScripts('finder-core.js', 'finder-background.js');
chrome.runtime.onInstalled.addListener(async () => {
  const scripts = await chrome.scripting.getRegisteredContentScripts();
  const updates = scripts.filter(script => script.id.startsWith('added-') && script.id.endsWith('-isolated') && script.js?.includes('assistant.js') && !script.js.includes('ui.js')).map(script => ({id: script.id, js: ['ui.js', 'assistant.js']}));
  if (updates.length) await chrome.scripting.updateContentScripts(updates);
});
const FINAL_HOST = 'get-to.link';
const TTL = 7 * 24 * 60 * 60 * 1000;
function canonical(value) {
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password) throw new Error('Geçersiz adres');
  url.hash = '';
  url.searchParams.delete('src');
  return url.href;
}
let queue = Promise.resolve();
chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (!['VISIT', 'FINISHED'].includes(message.type) || !sender.tab || sender.frameId !== 0) return;
  queue = queue.catch(() => {}).then(async () => {
    const source = canonical(sender.url);
    const tabKey = `chain-${sender.tab.id}`;
    const settings = await chrome.storage.local.get({enabled: true, cache: {}});
    if (!settings.enabled) return {};
    if (message.type === 'VISIT') {
      const hit = settings.cache[source];
      if (hit && Date.now() - hit.time < TTL) {
        await chrome.storage.session.remove(tabKey);
        return {destination: hit.destination};
      }
      const stored = await chrome.storage.session.get(tabKey);
      const chain = stored[tabKey];
      let referrer = null;
      try { referrer = canonical(message.referrer); } catch {}
      // A new link in the same tab must not inherit an abandoned link's destination.
      const originReferrer = referrer && new URL(referrer).pathname === '/' &&
        chain?.sources.some(entry => new URL(entry).origin === new URL(referrer).origin);
      const related = chain && (chain.sources.includes(source) || chain.sources.includes(referrer) || originReferrer);
      const sources = related && Date.now() - chain.time < 15 * 60 * 1000 ? chain.sources : [];
      if (!sources.includes(source)) sources.push(source);
      await chrome.storage.session.set({[tabKey]: {sources: sources.slice(-12), time: Date.now()}});
      return {};
    }
    if (new URL(source).hostname !== FINAL_HOST) return {};
    const stored = await chrome.storage.session.get(tabKey);
    const chain = stored[tabKey];
    if (!chain || Date.now() - chain.time > 15 * 60 * 1000) return {};
    for (const entry of chain.sources) {
      if (entry !== source) settings.cache[entry] = {destination: sender.url, time: Date.now()};
    }
    const cache = Object.fromEntries(Object.entries(settings.cache)
      .filter(([, value]) => Date.now() - value.time < TTL)
      .sort((a, b) => b[1].time - a[1].time).slice(0, 200));
    await chrome.storage.local.set({cache});
    await chrome.storage.session.remove(tabKey);
    return {};
  });
  queue.then(reply, () => reply({}));
  return true;
});
chrome.tabs.onRemoved.addListener(id => chrome.storage.session.remove(`chain-${id}`));

// User-invoked split view: keep the redirect page visible while working in another browser pane.
// Chrome 155+; unsupported browsers report a clear error, with no tab or permission side effects.
chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (message?.type !== 'SPLIT_WORK' || !sender.tab || sender.frameId !== 0) return;
  (async () => {
    if (typeof chrome.tabs.create !== 'function') throw new Error('Sekme oluşturma desteklenmiyor.');
    if (typeof chrome.tabs.createSplit !== 'function') throw new Error('Bu tarayıcı sürümü bölünmüş görünüm API’sini desteklemiyor.');
    const source = sender.tab;
    if (!source.id || typeof source.windowId !== 'number') throw new Error('Reklam sekmesi bulunamadı.');
    const pane = await chrome.tabs.create({
      url: 'chrome://newtab/',
      windowId: source.windowId,
      index: source.index + 1,
      active: false
    });
    try {
      await chrome.tabs.createSplit([source.id, pane.id]);
      await chrome.tabs.update(pane.id, {active: true});
      return {ok: true};
    } catch (error) {
      await chrome.tabs.remove(pane.id).catch(() => {});
      throw error;
    }
  })().then(reply, error => reply({ok: false, error: String(error?.message || error)}));
  return true;
});

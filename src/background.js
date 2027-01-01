importScripts('config.js', 'redirect-extract.js', 'finder-core.js', 'finder-background.js');
chrome.runtime.onInstalled.addListener(async () => {
  const scripts = await chrome.scripting.getRegisteredContentScripts();
  const updates = scripts.filter(script => script.id.startsWith('added-') && script.id.endsWith('-isolated') && script.js?.includes('assistant.js') && (!script.js.includes('ui.js') || !script.js.includes('config.js'))).map(script => ({id: script.id, js: ['src/config.js', 'src/ui.js', 'src/assistant.js']}));
  if (updates.length) await chrome.scripting.updateContentScripts(updates);
});
const FINAL_HOST = IzrotaConfig.FINAL_HOST;
const TTL = 7 * 24 * 60 * 60 * 1000;
const CHAIN_TTL = 20 * 60 * 1000;
const MAX_CHAIN_EVENTS = 48;
const stageName = value => (Number.isInteger(value) && value >= 0 && value <= 300 ? value : null);
function appendChainEvent(chain, host, kind, stage = null) {
  if (!chain.events) chain.events = [];
  const event = {host, kind, stage, at: Date.now()};
  const previous = chain.events[chain.events.length - 1];
  if (previous?.host === host && previous?.kind === kind && previous?.stage === stage) return;
  chain.events.push(event);
  chain.events = chain.events.slice(-MAX_CHAIN_EVENTS);
}
function chainReport(chain) {
  if (!chain || !Array.isArray(chain.events)) return {events: [], active: false};
  return {
    active: !chain.completed && Date.now() - chain.time < CHAIN_TTL,
    completed: !!chain.completed,
    events: chain.events.map(e => ({host: e.host, kind: e.kind, stage: e.stage, at: e.at}))
  };
}
function canonical(value) {
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password) throw new Error('Geçersiz adres');
  url.hash = '';
  url.searchParams.delete('src');
  return url.href;
}
let queue = Promise.resolve();
chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (!['VISIT', 'FINISHED', 'CHAIN_STAGE', 'CHAIN_REPORT'].includes(message.type) || !sender.tab || sender.frameId !== 0) return;
  queue = queue.catch(() => {}).then(async () => {
    const source = canonical(sender.url);
    const tabKey = `chain-${sender.tab.id}`;
    if (message.type === 'CHAIN_REPORT') {
      const stored = await chrome.storage.session.get([tabKey, `last-${tabKey}`]);
      return chainReport(stored[tabKey] || stored[`last-${tabKey}`]);
    }
    if (message.type === 'CHAIN_STAGE') {
      const stored = await chrome.storage.session.get(tabKey);
      const chain = stored[tabKey];
      if (!chain || Date.now() - chain.time > CHAIN_TTL || chain.completed) return {};
      const host = new URL(source).hostname;
      appendChainEvent(chain, host, 'phase', stageName(message.stage));
      chain.time = Date.now();
      await chrome.storage.session.set({[tabKey]: chain});
      return {hops: chain.events.filter(e => e.kind === 'visit').length};
    }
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
      const related = chain && (chain.inherited === true || chain.sources.includes(source) || chain.sources.includes(referrer) || originReferrer);
      const reused = related && Date.now() - chain.time < CHAIN_TTL;
      const current = reused ? chain : {sources: [], events: [], time: Date.now()};
      if (!current.sources.includes(source)) current.sources.push(source);
      current.sources = current.sources.slice(-12);
      current.inherited = false;
      current.time = Date.now();
      appendChainEvent(current, new URL(source).hostname, 'visit');
      await chrome.storage.session.set({[tabKey]: current});
      return {hops: current.events.filter(e => e.kind === 'visit').length};
    }
    if (new URL(source).hostname !== FINAL_HOST) return {};
    const stored = await chrome.storage.session.get(tabKey);
    const chain = stored[tabKey];
    if (!chain || Date.now() - chain.time > CHAIN_TTL) return {};
    appendChainEvent(chain, new URL(source).hostname, 'completed');
    chain.completed = true;
    chain.time = Date.now();
    for (const entry of chain.sources) {
      if (entry !== source) settings.cache[entry] = {destination: sender.url, time: Date.now()};
    }
    const cache = Object.fromEntries(Object.entries(settings.cache)
      .filter(([, value]) => Date.now() - value.time < TTL)
      .sort((a, b) => b[1].time - a[1].time).slice(0, 200));
    await chrome.storage.local.set({cache});
    await chrome.storage.session.set({[`last-${tabKey}`]: chain});
    await chrome.storage.session.remove(tabKey);
    return {completed: true};
  });
  queue.then(reply, () => reply({}));
  return true;
});
// Single tabs.onCreated listener: handle both redirect-chain inheritance and opt-in popup candidate tracking.
// No global active-tab heuristic: unrelated tabs must never inherit another chain.
chrome.tabs.onCreated.addListener(tab => {
  if (!Number.isInteger(tab.openerTabId) || !Number.isInteger(tab.id)) return;
  (async () => {
    const parentKey = `chain-${tab.openerTabId}`;
    const childKey = `chain-${tab.id}`;
    const stored = await chrome.storage.session.get([parentKey, childKey]);
    const parent = stored[parentKey];
    if (!parent || parent.completed || Date.now() - parent.time > CHAIN_TTL) return;
    if (!stored[childKey]) {
      await chrome.storage.session.set({
        [childKey]: {...parent, inherited: true, sources: [...parent.sources], events: [...(parent.events || [])], time: Date.now()}
      });
    }
    const candidate = {opened: Date.now(), opener: tab.openerTabId};
    popupCandidates.set(tab.id, candidate);
    await chrome.storage.session.set({['ad-candidate-' + tab.id]: candidate});
    // The initial URL update can race with onCreated. Inspect the current URL too.
    const latest = await chrome.tabs.get(tab.id).catch(() => null);
    if (latest?.url) await inspectAdPopup(tab.id, latest.url, latest);
  })().catch(() => {});
});
chrome.tabs.onRemoved.addListener(id => {
  popupCandidates.delete(id);
  recentSkipTargets.delete(id);
  chrome.storage.session.remove([`chain-${id}`, `last-chain-${id}`, `ad-candidate-${id}`, `unknown-host-${id}`]).catch(() => {});
});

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


// Opt-in unwanted popup management. A hostname is blocked only if the user
// marked it AND the tab was opened from a live PSA redirect chain.
const POPUP_CANDIDATE_TTL = 2 * 60 * 1000;
const popupCandidates = new Map();
const isHostname = value => typeof value === 'string' &&
  value.length <= 253 && /^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(value);
function domainMatchesPattern(host, pattern) {
  const match = /^https:\/\/([^/]+)\//.exec(pattern);
  if (!match) return false;
  const mask = match[1];
  if (mask.startsWith('*.')) {
    const base = mask.slice(2);
    return host === base || host.endsWith('.' + base);
  }
  return host === mask;
}
async function isRedirectHost(host) {
  if (host === FINAL_HOST || IzrotaConfig.isPsaHost(host)) return true;
  const fixed = chrome.runtime.getManifest().content_scripts || [];
  if (fixed.some(entry => entry.js?.some(file => file === 'assistant.js' || file === 'src/assistant.js') &&
    entry.matches?.some(mask => domainMatchesPattern(host, mask)))) return true;
  const dynamic = await chrome.scripting.getRegisteredContentScripts();
  return dynamic.some(entry => entry.js?.some(file => file === 'assistant.js' || file === 'src/assistant.js') &&
    entry.matches?.some(mask => domainMatchesPattern(host, mask)));
}
async function popupConfig() {
  const stored = await chrome.storage.local.get({autoCloseAdTabs: false, blockedAdHosts: []});
  return {
    enabled: stored.autoCloseAdTabs === true,
    hosts: [...new Set((Array.isArray(stored.blockedAdHosts) ? stored.blockedAdHosts : [])
      .filter(isHostname))].slice(0, 60)
  };
}
chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (!['AD_TABS_GET', 'AD_TABS_ENABLE', 'AD_TABS_MARK'].includes(message?.type) ||
      sender.tab || sender.id !== chrome.runtime.id) return;
  (async () => {
    const config = await popupConfig();
    if (message.type === 'AD_TABS_GET') {
      const host = typeof message.host === 'string' ? message.host.toLowerCase() : '';
      return {...config, protected: isHostname(host) ? await isRedirectHost(host) : false};
    }
    if (message.type === 'AD_TABS_ENABLE') {
      if (typeof message.enabled !== 'boolean') return {ok: false, error: 'Geçersiz seçim'};
      await chrome.storage.local.set({autoCloseAdTabs: message.enabled});
      return {ok: true};
    }
    const host = typeof message.host === 'string' ? message.host.toLowerCase() : '';
    if (!isHostname(host)) return {ok: false, error: 'Geçersiz alan adı'};
    if (await isRedirectHost(host)) return {ok: false, error: 'Bağlantı zincirinin desteklenen sitesi engellenemez'};
    const hosts = new Set(config.hosts);
    if (message.block === false) hosts.delete(host);
    else if (message.block === true) {
      if (hosts.size >= 60 && !hosts.has(host)) return {ok: false, error: '60 alan adı sınırına ulaşıldı'};
      hosts.add(host);
    } else return {ok: false, error: 'Geçersiz işlem'};
    await chrome.storage.local.set({blockedAdHosts: [...hosts]});
    return {ok: true};
  })().then(reply, error => reply({ok: false, error: String(error?.message || error)}));
  return true;
});
async function inspectAdPopup(tabId, targetUrl, tab) {
    const url = new URL(targetUrl);
    if (url.protocol !== 'https:' || !isHostname(url.hostname)) return;
    const candidate = popupCandidates.get(tabId) ||
      (await chrome.storage.session.get('ad-candidate-' + tabId))['ad-candidate-' + tabId];
    if (!candidate || Date.now() - candidate.opened > POPUP_CANDIDATE_TTL) return;
    if (!Number.isInteger(tab.openerTabId) || candidate.opener !== tab.openerTabId) return;
    const config = await popupConfig();
    if (!config.enabled || !config.hosts.includes(url.hostname)) return;
    if (await isRedirectHost(url.hostname)) return;
    // Recheck identity and live source chain before any destructive tab action.
    const latest = await chrome.tabs.get(tabId).catch(() => null);
    if (!latest || latest.openerTabId !== candidate.opener ||
        !latest.url || new URL(latest.url).hostname !== url.hostname) return;
    const parent = (await chrome.storage.session.get('chain-' + candidate.opener))
      ['chain-' + candidate.opener];
    if (!parent || parent.completed || Date.now() - parent.time > CHAIN_TTL) return;
    await chrome.tabs.remove(tabId);
}
const recentSkipTargets = new Map();
const SKIP_DEDUPE_MS = 10 * 1000;

async function inspectChainNavigation(tabId, targetUrl) {
  let parsed;
  try { parsed = new URL(targetUrl); } catch { return; }
  if (parsed.protocol !== 'https:' || !isHostname(parsed.hostname)) return;
  const host = parsed.hostname.toLowerCase();
  const stored = await chrome.storage.session.get(`chain-${tabId}`);
  const chain = stored[`chain-${tabId}`];
  if (!chain || chain.completed || Date.now() - chain.time > CHAIN_TTL) return;

  const settings = await chrome.storage.local.get({enabled: true, blockedAdHosts: []});
  if (!settings.enabled) return;

  // 1) Skip Redirect: if an explicit https:// target is already embedded in query params, navigate directly.
  const extracted = IzrotaRedirect.extractTarget(targetUrl);
  if (extracted && extracted !== targetUrl) {
    const prev = recentSkipTargets.get(tabId);
    if (!prev || prev.url !== extracted || Date.now() - prev.at > SKIP_DEDUPE_MS) {
      recentSkipTargets.set(tabId, {url: extracted, at: Date.now()});
      appendChainEvent(chain, host, 'skip-redirect');
      chain.time = Date.now();
      await chrome.storage.session.set({[`chain-${tabId}`]: chain});
      await chrome.tabs.update(tabId, {url: extracted}).catch(() => {});
      return;
    }
  }

  // 2) Unknown intermediary detection: record non-registered, non-blocked, non-file-host domains in an active chain.
  if (await isRedirectHost(host)) return;
  if (IzrotaConfig.FILE_HOSTS.some(d => host === d || host.endsWith('.' + d))) return;
  const blocked = Array.isArray(settings.blockedAdHosts) ? settings.blockedAdHosts : [];
  if (blocked.includes(host)) return;
  await chrome.storage.session.set({[`unknown-host-${tabId}`]: {host, at: Date.now()}});
}

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (message?.type !== 'UNKNOWN_CHAIN_HOST_GET' || sender.tab || sender.id !== chrome.runtime.id) return;
  (async () => {
    const tabId = message.tabId;
    if (!Number.isInteger(tabId)) return {host: null};
    const key = `unknown-host-${tabId}`;
    const stored = await chrome.storage.session.get(key);
    const entry = stored[key];
    if (!entry || !isHostname(entry.host) || Date.now() - entry.at > CHAIN_TTL) return {host: null};
    if (await isRedirectHost(entry.host)) return {host: null};
    return {host: entry.host};
  })().then(reply, () => reply({host: null}));
  return true;
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (typeof changeInfo.url === 'string') {
    inspectAdPopup(tabId, changeInfo.url, tab).catch(() => {});
    inspectChainNavigation(tabId, changeInfo.url).catch(() => {});
  }
});

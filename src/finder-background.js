(() => {
  const allowedSources = new Set(['search.rlsbb.to', 'post.rlsbb.to', 'rlsbb.to']);
  const CACHE_KEY = 'izrotaFinderCacheV1';
  const CACHE_TTL = 10 * 60 * 1000;
  const CACHE_MAX = 24;
  const pending = new Map(), recent = new Map();

  async function readCache(key) {
    const memory = recent.get(key);
    if (memory && Date.now() - memory.time < CACHE_TTL) return memory.value;
    try {
      const stored = (await chrome.storage.session.get(CACHE_KEY))[CACHE_KEY];
      const entry = stored?.[key];
      if (entry && Date.now() - entry.time < CACHE_TTL) {
        recent.set(key, entry);
        return entry.value;
      }
    } catch {}
    return null;
  }

  async function writeCache(key, value) {
    const entry = {value, time: Date.now()};
    if (recent.size >= CACHE_MAX) recent.delete(recent.keys().next().value);
    recent.set(key, entry);
    try {
      const stored = (await chrome.storage.session.get(CACHE_KEY))[CACHE_KEY] || {};
      stored[key] = entry;
      const trimmed = Object.fromEntries(
        Object.entries(stored)
          .filter(([, v]) => v && Date.now() - v.time < CACHE_TTL)
          .sort((a, b) => b[1].time - a[1].time)
          .slice(0, CACHE_MAX)
      );
      await chrome.storage.session.set({[CACHE_KEY]: trimmed});
    } catch {}
  }

  async function fetchPage(address) {
    const url = new URL(address);
    if (url.protocol !== 'https:' || !allowedSources.has(url.hostname) || url.username || url.password) throw new Error('Kaynak adresi desteklenmiyor.');
    const key = url.href;
    const cached = await readCache(key);
    if (cached) return {...cached, cached: true};
    if (pending.has(key)) return pending.get(key);
    if (pending.size >= 3) throw new Error('Diğer aramalar tamamlanıyor; biraz sonra tekrar dene.');
    const work = (async () => {
      const response = await fetch(url.href, {credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'follow', signal: AbortSignal.timeout(18000)});
      const final = new URL(response.url);
      if (!allowedSources.has(final.hostname) || final.protocol !== 'https:') throw new Error('Kaynak başka bir adrese yönlendirdi.');
      if (!response.ok) throw new Error(`Kaynak yanıt vermedi (${response.status}).`);
      const reader = response.body.getReader(), chunks = [];
      let bytes = 0;
      while (true) {
        const {done, value} = await reader.read();
        if (done) break;
        bytes += value.length;
        if (bytes > 2500000) { await reader.cancel(); throw new Error('Kaynak sayfa çok büyük.'); }
        chunks.push(value);
      }
      const buffer = new Uint8Array(bytes);
      let position = 0;
      for (const chunk of chunks) { buffer.set(chunk, position); position += chunk.length; }
      const html = new TextDecoder('utf-8').decode(buffer);
      if (/Just a moment|Checking your browser|cf-chl-widget|cf-chl-opt/i.test(html.slice(0, 16000))) throw new Error('Kaynak robot doğrulaması istiyor. Kaynağı normal sekmede açabilirsin.');
      const value = {html, url: final.href};
      await writeCache(key, value);
      return value;
    })();
    pending.set(key, work);
    try { return await work; } finally { pending.delete(key); }
  }
  chrome.runtime.onMessage.addListener((message, sender, reply) => {
    if (!['FINDER_SEARCH', 'FINDER_POST', 'FINDER_TORRENTS'].includes(message?.type) || sender.frameId !== 0 || !sender.tab) return;
    (async () => {
      const origin = new URL(sender.url);
      if (origin.protocol !== 'https:' || !PsaFinderCore.supportedPath(origin.pathname)) throw new Error('Arama yalnızca etkinleştirilmiş film / dizi sayfasında çalışır.');
      // Additional PSA domains are trusted ONLY after the user explicitly grants
      // origin permission and registers the PSA-specific content script for it.
      if (!IzrotaConfig.isPsaHost(origin.hostname)) {
        const match = 'https://' + origin.hostname + '/*';
        const [permitted, registered] = await Promise.all([
          chrome.permissions.contains({origins: [match]}),
          chrome.scripting.getRegisteredContentScripts()
        ]);
        if (!permitted || !registered.some(script => script.id === 'psa-site-' + origin.hostname.replace(/[^a-z0-9-]/gi, '-') + '-finder' && script.matches?.includes(match))) {
          throw new Error('Bu alan adı için İzrota menüsünden Bu sitede de etkinleştir seçeneğini kullan.');
        }
      }
      const settings = await chrome.storage.local.get({enabled: true, sources: IzrotaConfig.DEFAULT_SETTINGS.sources});
      if (!settings.enabled) throw new Error('Asistan duraklatılmış.');
      const sources = IzrotaConfig.normalizeSources(settings.sources);
      const wanted = PsaFinderCore.parse(message.release);
      if (!wanted || wanted.group !== 'psa') throw new Error('Bölüm adı okunamadı.');
      if (message.type === 'FINDER_TORRENTS') {
        if (!sources.knaben) return {results: [], disabled: true};
        const query = PsaFinderCore.searchTerm(wanted), key = 'torrent:' + query;
        let data = await readCache(key);
        if (!data) {
          const response = await fetch('https://api.knaben.org/v1', {method:'POST',credentials:'omit',referrerPolicy:'no-referrer',headers:{'Content-Type':'application/json'},body:JSON.stringify({query,order_by:'seeders',size:80}),signal:AbortSignal.timeout(12000)});
          if (!response.ok) throw new Error(`Knaben yanıt vermedi (${response.status}).`);
          const text = await response.text();
          if (text.length > 2500000) throw new Error('Torrent yanıtı çok büyük.');
          data = JSON.parse(text);
          if (!Array.isArray(data.hits)) throw new Error('Torrent yanıtı okunamadı.');
          await writeCache(key, data);
        }
        const results = [], hashes = new Set();
        for (const hit of data.hits.slice(0,80)) {
          const release = PsaFinderCore.parse(hit.title), match = PsaFinderCore.classify(wanted,release), address = PsaFinderCore.hostFor(hit.magnetUrl);
          if (!match || !address || address.torrentKind!=='magnet') continue;
          let sourceUrl='https://knaben.org/';
          try { const details=new URL(hit.details);if(details.protocol==='https:'&&!details.username&&!details.password)sourceUrl=details.href; } catch {}
          const site = (typeof hit.tracker === 'string' && hit.tracker.trim() ? hit.tracker.trim().slice(0,60) : new URL(sourceUrl).hostname.replace(/^www\./i,'')).toLowerCase();
          const hash=site+'|'+new URL(address.url).searchParams.get('xt').toLowerCase(); if(hashes.has(hash))continue; hashes.add(hash);
          results.push({...address,...match,name:release.name,part:release.part,partTotal:release.partTotal,archiveKey:release.archiveKey,sourceUrl,provider:'Knaben',tracker:typeof hit.tracker==='string'?hit.tracker.slice(0,60):'',seeders:Math.max(0,Number(hit.seeders)||0),bytes:Number(hit.bytes)||0,size:Number(hit.bytes)>0?(Number(hit.bytes)/1073741824).toFixed(2)+' GB':''});
        }
        return {results};
      }
      if (!sources.rlsbb) return {html: '', url: 'https://search.rlsbb.to/', disabled: true};
      if (message.type === 'FINDER_SEARCH') {
        const url = new URL('https://search.rlsbb.to/');
        url.searchParams.set('s', PsaFinderCore.searchTerm(wanted));
        return fetchPage(url.href);
      }
      const url = new URL(message.url);
      if (!['post.rlsbb.to', 'rlsbb.to'].includes(url.hostname) || url.pathname === '/' || url.search) throw new Error('Bölüm kaynağı desteklenmiyor.');
      return fetchPage(url.href);
    })().then(result => reply({ok: true, ...result}), error => reply({ok: false, error: error.name === 'TimeoutError' ? 'Kaynak zamanında yanıt vermedi.' : error.message}));
    return true;
  });
})();

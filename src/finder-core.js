/* Shared release-name matching; source HTML is parsed only inside an inert template. */
(() => {
  const compact = text => String(text).toLowerCase().replace(/[^a-z0-9]/g, '');
  const hosts = globalThis.IzrotaConfig?.FILE_HOSTS || ['megaup.net', 'mega.nz', 'uploady.io', 'nitroflare.com', 'rapidgator.net', 'gofile.io', 'katfile.com', 'katfile.co', 'usersdrive.com', 'ddownload.com', 'hexload.com', 'clickupload.click', 'send.now', 'fileserve.com', 'fast-down.com', 'mdiaload.com', 'vikingfile.com'];
  function parse(value) {
    if (typeof value !== 'string' || value.length > 260) return null;
    let cleaned = value.trim().replace(/^[+\-–⊕⊖\s]+/, '').replace(/\.html$/i, '');
    const numericVolume = cleaned.match(/\.(\d{3})$/);
    if (numericVolume) cleaned = cleaned.slice(0, -4);
    const nameWithPart = cleaned
      .replace(/\.(?:mkv|mp4|avi|rar|zip|7z|torrent)$/i, '').replace(/[._ -]*\(\d+\)$/, '').trim();
    const partMatch = nameWithPart.match(/[. _-]+part[. _-]*(\d+)(?:[. _-]+of[. _-]*(\d+))?$/i);
    const part = Number(partMatch?.[1] || numericVolume?.[1]) || null;
    const partTotal = Number(partMatch?.[2]) || null;
    const name = partMatch ? nameWithPart.slice(0, partMatch.index) : nameWithPart;
    let match = name.match(/^(.+?)[. _-]+(S\d{1,2}(?:E\d{1,3}(?:(?:[. _-]*E\d{1,3})|(?:[. _-]*S\d{1,2}E\d{1,3}))*)?)[. _-]+(.+?)-([a-z0-9]+)(?:\s*\[P2P\])?$/i);
    let movie = false;
    if (!match) { match = name.match(/^(.+)[. _-]+((?:19|20)\d{2})[. _-]+(.+?)-([a-z0-9]+)(?:\s*\[P2P\])?$/i); movie = !!match; }
    if (!match) return null;
    const tail = match[3];
    const episode = movie ? '' : match[2].replace(/[. _-]/g, '').toUpperCase().replace(/S(\d+)(?:E(\d+))?/g, (_, s, e) => `S${s.padStart(2, '0')}${e ? 'E' + e.padStart(2, '0') : ''}`);
    const type = movie ? 'movie' : /E\d/.test(episode) ? 'episode' : 'season';
    const season = movie ? '' : episode.match(/^S\d+/)[0];
    const year = movie ? match[2] : '';
    const edition = compact(tail.match(/extended|unrated|directors?[. _-]*cut|theatrical|remastered/i)?.[0] || '');
    const languages = [...new Set(tail.toUpperCase().split(/[. _-]+/).filter(token => ['ENG', 'FRE', 'FRA', 'GER', 'DEU', 'SPA', 'ITA', 'JPN', 'KOR', 'HIN', 'TUR', 'RUS'].includes(token)))].sort().join(',');
    const resolution = tail.match(/(?:^|[. _-])(\d{3,4}p)(?:$|[. _-])/i)?.[1]?.toLowerCase() || '';
    const source = tail.match(/web[. _-]?rip|web[. _-]?dl|bluray|brrip|hdtv|(?:^|[. _-])web(?=$|[. _-])/i)?.[0]?.trim().replace(/^[. _-]+/, '') || '';
    return {name, series: match[1].replace(/[._]+/g, ' ').trim(), seriesKey: compact(match[1]), episode, type, season, year, edition, part, partTotal, languages,
      dualAudio: /(?:^|[. _-])dual(?:[. _-]*audio)?(?=$|[. _-])/i.test(tail) ? 'dual' : '', archiveKey: compact(name),
      resolution, bit: tail.match(/\d{1,2}bit/i)?.[0]?.toLowerCase() || '',
      channels: tail.match(/\dCH/i)?.[0]?.toLowerCase() || '',
      codec: /(?:x265|h[. ]?265|hevc)/i.test(tail) ? 'h265' : /(?:x264|h[. ]?264|avc)/i.test(tail) ? 'h264' : /av1/i.test(tail) ? 'av1' : '',
      source: compact(source), group: match[4].toLowerCase()};
  }
  function classify(wanted, found) {
    if (!found || wanted.seriesKey !== found.seriesKey) return null;
    if ((wanted.type === 'movie') !== (found.type === 'movie') || (wanted.type === 'movie' && wanted.year !== found.year)) return null;
    if (wanted.type === 'season' && found.type === 'episode' && wanted.season === found.season) return {kind: 'episode', differs: []};
    if (wanted.episode !== found.episode) return null;
    const fields = ['resolution', 'bit', 'channels', 'codec', 'source', 'group', 'languages', 'dualAudio'];
    const differs = fields.filter(key => wanted[key] && found[key] !== wanted[key]);
    if (wanted.edition !== found.edition) differs.push('edition');
    return {kind: differs.length ? 'alternative' : 'exact', differs};
  }
  function hostFor(value, base) {
    try {
      const url = new URL(value, base);
      if (url.hostname === 'protected.to' && ['http:', 'https:'].includes(url.protocol) && /^\/f-[a-f0-9]+\/?$/i.test(url.pathname) && !url.username && !url.password) {
        return {url: url.href, host: 'protected.to', transport: 'intermediary'};
      }
      if (url.protocol === 'magnet:') {
        if (!url.searchParams.getAll('xt').some(xt => /^urn:btih:(?:[a-f0-9]{40}|[a-z2-7]{32})$/i.test(xt))) return null;
        return {url: url.href, host: 'Magnet', transport: 'torrent', torrentKind: 'magnet'};
      }
      if (url.protocol !== 'https:' || url.username || url.password || /\/undef(?:\/|$)/i.test(url.pathname)) return null;
      if (url.hostname === 'www.limetorrents.info' && /^\/search\/all\//i.test(url.pathname)) return {url: url.href, host: 'limetorrents.info', transport: 'torrent', torrentKind: 'search'};
      if (/\.torrent$/i.test(url.pathname)) return {url: url.href, host: url.hostname, transport: 'torrent', torrentKind: 'file'};
      const host = hosts.find(domain => url.hostname === domain || url.hostname.endsWith('.' + domain));
      return host ? {url: url.href, host, transport: 'file'} : null;
    } catch { return null; }
  }
  function filename(url) {
    try {
      const address = new URL(url);
      return parse(address.protocol === 'magnet:' ? address.searchParams.get('dn') : decodeURIComponent(address.pathname.split('/').pop()));
    } catch { return null; }
  }
  function parsePage(html, baseUrl, wanted, doc = document) {
    const template = doc.createElement('template');
    template.innerHTML = html;
    const results = [], seen = new Set();
    for (const anchor of template.content.querySelectorAll('a[href]')) {
      const address = hostFor(anchor.getAttribute('href'), baseUrl);
      if (!address || seen.has(address.url)) continue;
      let release = filename(address.url);
      // Code-only links are associated only with a unique release in their own small block.
      if (!release) {
        const block = anchor.closest('p, li, tr');
        if (block && block.textContent.length < 2500) {
          const names = [...block.querySelectorAll('strong, b, h3, h4')].map(element => parse(element.textContent)).filter(Boolean);
          const unique = [...new Map(names.map(item => [compact(item.name), item])).values()];
          if (unique.length === 1) release = unique[0];
        }
      }
      if (address.transport === 'intermediary') {
        const label = anchor.textContent.trim();
        const allowedLabels = /^(?:UPLOADY|NITROFLARE|RAPIDGATOR|MEGAUP|GOFILE|KATFILE)(?:\s+Backup)?$/i;
        if (!allowedLabels.test(label)) continue;
        address.destinationLabel = label;
      }
      const match = classify(wanted, release);
      if (!match) continue;
      seen.add(address.url);
      const block = anchor.closest('p, li, tr');
      const size = block?.textContent.match(/(?:^|[^\d])(\d+(?:[.,]\d+)?\s*(?:MiB|GiB|MB|GB))/i)?.[1] || '';
      const labelledPart = anchor.textContent.match(/\bpart[. _-]*(\d+)/i);
      results.push({...address, name: release.name, ...match, size, sourceUrl: baseUrl,
        part: release.part || Number(labelledPart?.[1]) || null, partTotal: release.partTotal,
        archiveKey: release.archiveKey});
    }
    const posts = [];
    for (const anchor of template.content.querySelectorAll('h1 a[href], h2 a[href], .entry-title a[href], .post-title a[href]')) {
      try {
        const url = new URL(anchor.getAttribute('href'), baseUrl);
        if (url.protocol !== 'https:' || !['post.rlsbb.to', 'rlsbb.to'].includes(url.hostname) || url.pathname === '/') continue;
        const label = compact(anchor.textContent);
        if (label.includes(wanted.seriesKey) && label.includes(compact(wanted.type === 'movie' ? wanted.year : wanted.episode))) posts.push(url.href);
      } catch {}
    }
    return {results, posts: [...new Set(posts)].slice(0, 3)};
  }
  function partSummary(items, expectedCount = 0) {
    const numbers = [...new Set(items.map(item => item.part).filter(number => Number.isInteger(number) && number > 0))].sort((a, b) => a - b);
    const total = Math.max(0, expectedCount, ...items.map(item => item.partTotal || 0));
    const upper = Math.min(200, Math.max(total, ...numbers, 0));
    const missing = numbers.length ? Array.from({length: upper}, (_, i) => i + 1).filter(number => !numbers.includes(number)) : [];
    return {numbers, missing, total};
  }
  const searchTerm = wanted => `${wanted.series} ${wanted.type === 'movie' ? wanted.year : wanted.episode}`;
  const supportedPath = path => /^\/(?:tv-show|movie|movies)\//.test(path);
  globalThis.PsaFinderCore = {parse, classify, hostFor, parsePage, partSummary, searchTerm, supportedPath, hosts};
})();

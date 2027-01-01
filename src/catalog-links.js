(() => {
  'use strict';
  if (globalThis.__izrotaCatalogLinks) return;
  globalThis.__izrotaCatalogLinks = true;
  const allowed = /^\/(?:movie|movies|tv-show)\/[^/]+\/?$/i;
  const tmdbCache = new Map();
  const queue = [];
  let active = 0;
  const style = document.createElement('style');
  style.textContent = '.izrota-catalog-links{display:inline-flex;gap:5px;vertical-align:middle;margin-inline-start:8px;flex-wrap:wrap}.izrota-catalog-links a{font:600 11px/1.5 system-ui,sans-serif!important;text-decoration:none!important;background:#202b40;color:white!important;border:1px solid #52637d;border-radius:5px;padding:1px 6px;white-space:nowrap}.izrota-catalog-links a:hover{background:#354d70!important;color:#fff!important}';
  style.textContent += '.izrota-catalog-links button{font:600 11px system-ui,sans-serif;background:#202b40;color:#fff;border:1px solid #52637d;border-radius:5px;padding:2px 6px;cursor:pointer}.izrota-catalog-links{position:relative}.izrota-choices{position:absolute;z-index:2147483640;top:100%;left:0;width:260px;max-height:340px;overflow:auto;padding:9px;border-radius:9px;background:#172237;color:white;box-shadow:0 6px 24px #0008;text-align:left}.izrota-choices-header{display:flex;justify-content:space-between;align-items:center;margin-bottom:6px}.izrota-choices .izrota-choice{display:flex;align-items:center;gap:8px;width:100%;padding:5px;background:transparent;border:0;text-align:left;color:white}.izrota-choice:hover{background:#365072}.izrota-choice img{width:36px;height:52px;object-fit:cover}';
  style.textContent += '.izrota-catalog-links a[data-izrota-service="imdb"],.izrota-catalog-links button[data-izrota-service="imdb"]{background:#f5c518!important;border-color:#d7a900!important;color:#111!important;font-weight:800!important}.izrota-catalog-links a[data-izrota-service="imdb"]:hover,.izrota-catalog-links button[data-izrota-service="imdb"]:hover{background:#e2b20d!important;color:#111!important}';
  style.textContent += '.izrota-catalog-links{position:relative!important;z-index:2147483000!important;pointer-events:auto!important}.izrota-catalog-links button{pointer-events:auto!important;position:relative!important;z-index:2147483001!important}.izrota-choices{position:fixed!important;z-index:2147483646!important;max-width:calc(100vw - 16px);max-height:min(340px,calc(100vh - 16px));box-sizing:border-box;pointer-events:auto!important}.izrota-choices *{pointer-events:auto!important}';
  style.textContent += 'dialog.izrota-choices::backdrop{background:rgba(0,0,0,.55)!important}';
  style.textContent += '.izrota-choices .izrota-choice{align-items:flex-start;white-space:normal!important}.izrota-choices .izrota-choice span{display:block;white-space:normal!important;min-width:0;flex:1}.izrota-choices .izrota-choice strong{display:block;font-size:12px}';
  style.textContent += '.izrota-catalog-detail-toolbar{position:fixed!important;pointer-events:auto!important;isolation:isolate;z-index:2147483645!important}.izrota-catalog-detail-toolbar button{pointer-events:auto!important;cursor:pointer!important}';
  (document.head || document.documentElement).appendChild(style);

  // Opt-in, local-only diagnostic for catalogue picker interactions.
  // No URL, title, cookies, HTML, or query values are recorded.
  const catalogDiag = {
    pointer: 0, click: 0, handler: 0, opened: 0,
    closed: 0, last: 'henüz tıklama yok', lastSnapshot: 'henüz ölçülmedi'
  };
  function catalogPickerReport() {
    const buttons = [...document.querySelectorAll('.izrota-catalog-links button[data-izrota-service]')]
      .filter(el => el.textContent?.trim().endsWith('?'));
    const detail = [];
    for (const button of buttons.slice(0, 4)) {
      const rect = button.getBoundingClientRect();
      const middleX = Math.round(rect.left + rect.width / 2);
      const middleY = Math.round(rect.top + rect.height / 2);
      const hit = document.elementFromPoint(middleX, middleY);
      const style = getComputedStyle(button);
      detail.push([
        button.dataset.izrotaService === 'imdb' ? 'IMDb' : 'TMDb',
        'görünür=' + !!button.getClientRects().length,
        'pasif=' + !!button.disabled,
        'pointer=' + style.pointerEvents,
        'üstteki=' + (hit?.tagName || 'yok'),
        'üstteİzrota=' + !!(hit === button || button.contains(hit))
      ].join(' '));
    }
    const panel = document.querySelector('.izrota-choices');
    return [
      `İzrota ${globalThis.IzrotaConfig?.getVersion?.() || '2.3.8'} — IMDb/TMDb etkileşim tanısı`,
      'Alan: ' + (location.hostname === 'psarips.is' ? 'psarips.is' : 'diğer'),
      'Düğme: ' + buttons.length,
      'Pointer olayı: ' + catalogDiag.pointer,
      'Click olayı: ' + catalogDiag.click,
      'Picker işleyicisi: ' + catalogDiag.handler,
      'Picker açılışı: ' + catalogDiag.opened,
      'Picker kapanışı: ' + catalogDiag.closed,
      'Son tıklamada: ' + catalogDiag.lastSnapshot,
      'Son olay: ' + catalogDiag.last,
      'Picker DOM: ' + !!panel,
      'Picker modal açık: ' + !!panel?.open,
      'Picker görünür: ' + !!(panel && panel.getClientRects().length),
      ...detail,
      'Not: Tam sayfa adresi, bağlantı parametreleri ve özel veriler raporlanmaz.'
    ].join('\n');
  }
  let diagnosticsMode = false;
  function catalogPickerDiagnostics() {
    if (!diagnosticsMode) {
      document.getElementById('izrota-picker-diagnostic')?.remove();
      document.getElementById('izrota-picker-report')?.remove();
      return;
    }
    if (location.hostname !== 'psarips.is') return;
    if (!/^\/(?:movie|movies|tv-show)\//i.test(location.pathname)) return;
    if (document.getElementById('izrota-picker-diagnostic')) return;
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.id = 'izrota-picker-diagnostic';
    toggle.textContent = 'IMDb/TMDb tanıla';
    toggle.style.cssText = 'position:fixed!important;bottom:12px!important;right:12px!important;z-index:2147483647!important;background:#182b47!important;color:#fff!important;padding:9px 12px!important;border:2px solid #67c5ef!important;border-radius:8px!important;cursor:pointer!important;font:600 12px system-ui!important;pointer-events:auto!important';
    toggle.addEventListener('pointerdown', event => { event.stopPropagation(); });
    toggle.addEventListener('click', event => {
      event.stopPropagation();
      let diagnostics = document.getElementById('izrota-picker-report');
      if (diagnostics) {diagnostics.remove();return;}
      diagnostics = document.createElement('div');
      diagnostics.id = 'izrota-picker-report';
      diagnostics.style.cssText = 'position:fixed!important;bottom:54px!important;right:12px!important;z-index:2147483647!important;background:#102036!important;color:#fff!important;border:1px solid #67c5ef!important;border-radius:9px!important;padding:10px!important;width:min(390px,calc(100vw - 24px))!important;max-height:60vh!important;overflow:auto!important;box-shadow:0 12px 30px #0008!important;pointer-events:auto!important';
      const content = document.createElement('pre');
      content.style.cssText='white-space:pre-wrap!important;word-break:break-word!important;font:12px/1.5 ui-monospace,monospace!important;color:#fff!important;margin:0!important';
      content.textContent = catalogPickerReport();
      const copy = document.createElement('button');
      copy.type='button';
      copy.textContent='Raporu kopyala';
      copy.style.cssText='margin-top:8px!important;padding:7px!important;background:#246cca!important;color:white!important;cursor:pointer!important;border-radius:6px!important';
      copy.addEventListener('pointerdown', event => { event.stopPropagation(); });
      copy.addEventListener('click', async event => {
        event.stopPropagation();
        const report = catalogPickerReport();
        content.textContent=report;
        try {await navigator.clipboard.writeText(report);copy.textContent='Kopyalandı';}
        catch {copy.textContent='Kopyalama engellendi; rapor metnini seçebilirsin';}
      });
      const refresh = document.createElement('button');
      refresh.type='button';
      refresh.textContent='Yenile';
      refresh.style.cssText=copy.style.cssText;
      refresh.addEventListener('pointerdown', event => { event.stopPropagation(); });
      refresh.addEventListener('click', event=>{event.stopPropagation();content.textContent=catalogPickerReport();});
      diagnostics.append(content,copy,refresh);
      document.body.append(diagnostics);
    });
    document.body.append(toggle);
    document.addEventListener('pointerdown', event => {
      if (event.target.closest?.('.izrota-catalog-links [data-izrota-service]')) {
        catalogDiag.pointer++;
        catalogDiag.last='düğmede pointerdown';
      }
    }, true);
    document.addEventListener('click', event => {
      if (event.target.closest?.('.izrota-catalog-links [data-izrota-service]')) {
        catalogDiag.click++;
        catalogDiag.last='düğmede click';
      }
    }, true);
  }
  function limit(job) {
    return new Promise(resolve => {
      queue.push({job, resolve});
      pump();
    });
  }
  function pump() {
    while (active < 3 && queue.length) {
      const task = queue.shift();
      active++;
      Promise.resolve().then(task.job).catch(() => null).then(task.resolve).finally(() => {
        active--;
        pump();
      });
    }
  }
  function imdbId(doc) {
    const links = [...doc.querySelectorAll('a[href*="imdb.com/title/"], meta[content*="imdb.com/title/"]')]
      .map(el => el.getAttribute('href') || el.getAttribute('content') || '');
    for (const value of links) {
      const found = value.match(/(?:https?:\/\/)?(?:www\.)?imdb\.com\/title\/(tt\d+)/i);
      if (found) return found[1];
    }
    const content = doc.body?.textContent || '';
    return content.match(/\bIMDB\s*:\s*(?:https?:\/\/)?(?:www\.)?imdb\.com\/title\/(tt\d+)/i)?.[1] || null;
  }
  function currentPageDetails() {
    const imdb = imdbId(document);
    const direct = [...document.querySelectorAll('a[href*="themoviedb.org/"],meta[content*="themoviedb.org/"]')]
      .map(el => el.getAttribute('href') || el.getAttribute('content') || '')
      .map(value => value.match(/themoviedb\.org\/(movie|tv)\/(\d+)/i)).find(Boolean);
    return {imdb,tmdb:direct ? {type:direct[1].toLowerCase(),id:direct[2]} : null};
  }
  function tmdbFromImdb(id, type) {
    const key = type + ':' + id;
    if (!tmdbCache.has(key)) tmdbCache.set(key, limit(async () => {
      // Wikidata relates IMDb P345 to TMDb movie P4947 or TV P4983 on the same entity.
      const property = type === 'tv' ? 'P4983' : 'P4947';
      const query = 'SELECT DISTINCT ?id WHERE { ?item wdt:P345 "' + id + '" ; wdt:' + property + ' ?id. } LIMIT 2';
      const endpoint = 'https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(query);
      const response = await fetch(endpoint, {headers:{Accept:'application/sparql-results+json'}});
      if (!response.ok) return null;
      const data = await response.json();
      const values = [...new Set((data.results?.bindings || []).map(row => row.id?.value).filter(v => /^\d+$/.test(v)))];
      return values.length === 1 ? {type, id:values[0]} : null;
    }));
    return tmdbCache.get(key);
  }


  function catalogName(title) {
    const noSeason = title.replace(/\s+(?:season|series)\s+\d+(?:\s*[-:]\s*.*)?$/i, '')
      .replace(/\s+\bS\d{1,2}\b$/i, '').replace(/\s*\(S\d+\)\s*$/i, '').trim();
    const match = noSeason.match(/^(.*?)\s*\(((?:19|20)\d{2})\)\s*$/);
    const name = (match ? match[1] : noSeason).trim();
    const aliases = {
      'law & order svu': 'Law & Order: Special Victims Unit',
      'law and order svu': 'Law & Order: Special Victims Unit',
      'law & order: svu': 'Law & Order: Special Victims Unit',
      'greys anatomy': "Grey's Anatomy",
      'law and order': 'Law & Order'
    };
    const normalized = name.toLowerCase().replace(/[’‘]/g, "'").replace(/['"]/g, '');
    return {name: aliases[normalized] || name, year: match ? Number(match[2]) : null};
  }

  function titleFallback(title, type) {
    // PSA usually omits the release year for television programmes.
    const {name: cleanTitle, year} = catalogName(title);
    if (!cleanTitle || cleanTitle.length > 140) return Promise.resolve(null);
    const key = 'title:' + type + ':' + cleanTitle.toLowerCase() + ':' + (year || '');
    if (!tmdbCache.has(key)) tmdbCache.set(key, limit(async () => {
      const property = type === 'tv' ? 'P4983' : 'P4947';
      const value = cleanTitle.replace(/\\/g,'\\\\').replace(/"/g,'\\"').replace(/\n/g,' ');
      // Require both IMDb and TMDb identifiers on the same item. Never guess from
      // the first search result; ambiguity deliberately produces no shortcut.
      const query = 'SELECT DISTINCT ?imdb ?id ?date WHERE { ?item rdfs:label "' + value +
        '"@en; wdt:P345 ?imdb; wdt:' + property +
        ' ?id. OPTIONAL { ?item wdt:P577 ?date. } } LIMIT 30';
      const response = await fetch('https://query.wikidata.org/sparql?format=json&query=' +
        encodeURIComponent(query), {headers:{Accept:'application/sparql-results+json'}});
      if (!response.ok) return null;
      const data = await response.json();
      let rows = (data.results?.bindings || []).map(row => ({
        imdb: row.imdb?.value, id: row.id?.value, date: row.date?.value
      })).filter(row => /^tt\d+$/.test(row.imdb) && /^\d+$/.test(row.id));
      if (year) {
        // When an item's release date is absent, prefer no shortcut to a wrong title.
        rows = rows.filter(row => row.date && Number(row.date.slice(0,4)) === year);
      }
      const unique = [...new Map(rows.map(row => [row.imdb + ':' + row.id,row])).values()];
      return unique.length === 1
        ? {imdb: unique[0].imdb, tmdb:{type,id:unique[0].id}} : null;
    }));
    return tmdbCache.get(key);
  }

  function tvmazeFallback(title, synopsis = '', episodeHint = null) {
    const {name, year} = catalogName(title);
    const season = Number(episodeHint?.season) || 0;
    const episode = Number(episodeHint?.episode) || 0;
    const posted = /^\d{4}-\d{2}-\d{2}$/.test(episodeHint?.date || '') ? episodeHint.date : '';
    const key = 'tvmaze:' + name.toLowerCase() + ':' + (year || '') + ':' +
      synopsis.slice(0,180) + ':' + season + ':' + episode + ':' + posted;
    if (!tmdbCache.has(key)) tmdbCache.set(key, limit(async () => {
      if (!name || name.length > 140) return null;
      const response = await fetch('https://api.tvmaze.com/search/shows?q=' + encodeURIComponent(name));
      if (!response.ok) return null;
      const entries = await response.json();
      const norm = str => (str || '').normalize('NFKD').replace(/[\u0300-\u036f]/g,'')
        .replace(/&/g,' and ').replace(/[^a-z0-9]/gi,'').toLowerCase();
      const tokens = str => new Set((str || '').toLowerCase()
        .replace(/<[^>]*>/g, ' ').replace(/[^a-z0-9 ]/g, ' ')
        .split(/\s+/).filter(word => word.length > 3 &&
          !['that','with','from','this','then','their','these','about','which',
            'where','after','while','being','through','into','only','over','have'].includes(word)));
      const candidates = entries.map(entry => entry.show).filter(show =>
        norm(show.name) === norm(name) &&
        (!year || Number((show.premiered || '').slice(0,4)) === year) &&
        /^tt\d+$/.test(show.externals?.imdb || '')
      );
      if (!candidates.length) return null;
      const reference = tokens(synopsis);
      const scored = candidates.map(show => {
        const words = tokens(show.summary || '');
        const matched = [...reference].filter(word => words.has(word)).length;
        return {show,matched,score:reference.size ? matched / reference.size : 0};
      }).sort((a,b) => b.matched-a.matched || b.score-a.score);
      const best = scored[0], next = scored[1];
      if (reference.size >= 5 && best?.matched >= 3 && best.score >= 0.3 &&
          (!next || best.matched - next.matched >= 2)) {
        return {imdb:best.show.externals.imdb,tmdb:null};
      }
      if (year && candidates.length === 1) {
        return {imdb:candidates[0].externals.imdb,tmdb:null};
      }
      // The article card often provides an SxxExx token and posting date,
      // while its excerpt describes an episode, not the series synopsis.
      // Cross-check the actual episode airdate against the card date.
      if (!(season >= 1 && episode >= 1 && posted && candidates.length <= 8)) return null;
      const postedMs = Date.parse(posted + 'T00:00:00Z');
      if (!Number.isFinite(postedMs)) return null;
      const viable = await Promise.all(candidates.map(async show => {
        if (!Number.isSafeInteger(show.id) || show.id <= 0) return null;
        try {
          const reply = await fetch('https://api.tvmaze.com/shows/' + show.id + '/episodes');
          if (!reply.ok) return null;
          const episodes = await reply.json();
          const matched = Array.isArray(episodes) && episodes.find(item =>
            item.season === season && item.number === episode &&
            /^\d{4}-\d{2}-\d{2}$/.test(item.airdate || ''));
          if (!matched) return null;
          const deltaDays = (postedMs - Date.parse(matched.airdate + 'T00:00:00Z')) / 86400000;
          // Article posting may lag broadcast, but a 1990s series must never
          // become an exact match for a current-season upload.
          return deltaDays >= -14 && deltaDays <= 90 ? show : null;
        } catch { return null; }
      }));
      const verified = viable.filter(Boolean);
      return verified.length === 1 ? {imdb:verified[0].externals.imdb,tmdb:null} : null;
    }));
    return tmdbCache.get(key);
  }

  async function chooseCandidate(wrap, title, type, service) {
    catalogDiag.handler++;
    catalogDiag.last='seçim işleyicisi çalıştı';
    let panel = document.querySelector('.izrota-choices');
    if (panel) {
      const same = panel.dataset.service === service && panel.dataset.title === title;
      panel.remove();
      if (same) return;
    }
    panel = document.createElement('dialog');
    panel.dataset.service = service;
    panel.dataset.title = title;
    panel.className = 'izrota-choices';
    panel.style.cssText = 'display:block!important;visibility:visible!important;opacity:1!important;position:fixed!important;inset:auto!important;left:50%!important;top:50%!important;transform:translate(-50%,-50%)!important;z-index:2147483647!important;width:min(360px,calc(100vw - 24px))!important;min-height:90px!important;max-height:70vh!important;overflow:auto!important;padding:16px!important;border:2px solid #67c5ef!important;border-radius:12px!important;box-sizing:border-box!important;background:#172237!important;color:white!important;box-shadow:0 12px 50px #000a!important;pointer-events:auto!important;font:14px/1.5 system-ui!important';
    panel.setAttribute('aria-label',title + ' için olası eşleşmeler');
    panel.textContent = 'Olası yapımlar aranıyor…';
    catalogDiag.lastSnapshot='Picker: oluşturuluyor';
    // Keep the picker outside PSA headings/cards: their overflow, transforms
    // and click handlers can clip or swallow an embedded dialog.
    document.body.append(panel);
    // A native modal dialog enters the browser top layer, above site overlays
    // regardless of their z-index or stacking contexts.
    try { panel.showModal(); }
    catch (error) {
      panel.setAttribute('open', '');
      catalogDiag.last='modal açılamadı: ' + error.name;
    }
    catalogDiag.opened++;
    catalogDiag.last='seçim penceresi DOM içine eklendi';
    catalogDiag.lastSnapshot='Picker DOM=' + panel.isConnected + ', görünür=' +
      !!panel.getClientRects().length;
    const anchor = wrap.querySelector('[data-izrota-service="' + service.toLowerCase() + '"]');
    const place = () => {
      if (!anchor?.isConnected || !panel.isConnected) return;
      // Center the chooser so a title, scroll position, or page overlay cannot
      // cause the chooser to appear out of the viewport.
      panel.style.left = '50%';
      panel.style.top = '50%';
      panel.style.transform = 'translate(-50%,-50%)';
      panel.style.margin = '0';
    };
    place();
    const close = () => {
      catalogDiag.closed++;
      if (panel.open && typeof panel.close === 'function') panel.close();
      panel.remove();
    };
    panel.addEventListener('cancel', event => {
      event.preventDefault();
      close();
    });
    // Capture outside clicks even when PSA uses click handlers on its cards.
    // Defer listener installation so the opening click cannot close the panel.
    if (!globalThis.__izrotaOutsidePickerInstalled) {
      globalThis.__izrotaOutsidePickerInstalled = true;
      document.addEventListener('pointerdown', event => {
        document.querySelectorAll('.izrota-choices').forEach(openPanel => {
          if (!openPanel.contains(event.target) &&
              !event.target.closest?.('[data-izrota-service]') &&
              !event.target.closest?.('#izrota-picker-diagnostic, #izrota-picker-report')) {
            catalogDiag.closed++;
            catalogDiag.last='seçim dışına basılarak kapatıldı';
            openPanel.remove();
          }
        });
      }, true);
      document.addEventListener('keydown', event => {
        if (event.key === 'Escape') document.querySelectorAll('.izrota-choices').forEach(openPanel => openPanel.remove());
      }, true);
    }
    const header = document.createElement('div');
    header.className = 'izrota-choices-header';
    const label = document.createElement('strong');
    label.textContent = 'Doğru yapımı seç';
    const dismiss = document.createElement('button');
    dismiss.textContent = '×';
    dismiss.type = 'button';
    dismiss.setAttribute('aria-label','Kapat');
    dismiss.onclick = close;
    header.append(label,dismiss);
    const {name, year} = catalogName(title);
    const findAll = document.createElement('a');
    findAll.href = service === 'IMDb'
      ? 'https://www.imdb.com/find/?q=' + encodeURIComponent(name) + '&s=tt'
      : 'https://www.themoviedb.org/search?query=' + encodeURIComponent(name);
    findAll.target = '_blank';
    findAll.rel = 'noopener noreferrer';
    findAll.textContent = service === 'IMDb'
      ? 'IMDb’de tüm sonuçları ara' : 'TMDb’de tüm sonuçları ara';
    findAll.style.cssText = 'display:block;margin:8px 0;padding:8px;background:#28466a;color:white;text-align:center;border-radius:6px;font:600 12px system-ui;text-decoration:none';
    const status = document.createElement('p');
    status.style.cssText = 'font-size:12px;color:#c8d8eb;margin:6px 0';
    const results = document.createElement('div');
    panel.replaceChildren(header,findAll,status,results);
    const candidates = new Map();
    const pending = new Set();
    const failures = new Set();
    function updateResults() {
      if (!panel.isConnected) return;
      const matches = [...candidates.values()].slice(0,16);
      results.replaceChildren();
      if (matches.length) {
        status.textContent = pending.size
          ? matches.length + ' aday bulundu. Diğer kaynak kontrol ediliyor…'
          : matches.length + ' aday bulundu.';
      } else {
        status.textContent = pending.size
          ? 'Kaynaklar taranıyor… IMDb/TMDb araması hemen kullanılabilir.'
          : 'Aday bulunamadı. Yukarıdaki arama bağlantısını kullanabilirsin.';
      }
      if (!matches.length) return;
      for(const show of matches) {
        const option=document.createElement('button');
        option.type='button';
        option.className='izrota-choice';
        const poster=document.createElement('img');
        if(show.image?.medium) {poster.src=show.image.medium;poster.alt='';poster.loading='lazy';}
        const details=document.createElement('span');
        const yearText = show.premiered?.slice(0,4) || 'Yıl bilinmiyor';
        const country = show.network?.country?.name || show.webChannel?.country?.name || '';
        const network = show.network?.name || show.webChannel?.name || '';
        const synopsis = (show.summary || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g,' ').trim();
        const titleLine = document.createElement('strong');
        titleLine.textContent = show.name + ' (' + yearText + ')';
        details.append(titleLine);
        if (show.source) {
          const source = document.createElement('small');
          source.textContent = show.source;
          source.style.cssText = 'display:block;color:#9db6d5;font-size:10px';
          details.append(source);
        }
        if (type === 'tv') {
          const context = document.createElement('small');
          context.textContent = [network,country].filter(Boolean).join(' · ') +
            (synopsis ? ' — ' + synopsis.slice(0,220) : '');
          context.style.cssText = 'display:block;font-size:11px;line-height:1.4;white-space:normal;max-width:245px;margin-top:3px;color:#d5dfec';
          details.append(context);
        }
        option.append(poster,details);
        option.onclick=async()=>{
          const imdb=show.externals.imdb;
          if(service==='IMDb') {
            window.open('https://www.imdb.com/title/'+imdb+'/', '_blank','noopener');
            close();
            return;
          }
          if (show.tmdbId) {
            window.open('https://www.themoviedb.org/'+type+'/'+show.tmdbId,'_blank','noopener');
            close();
            return;
          }
          const tab=window.open('about:blank','_blank');
          details.textContent='TMDb bağlantısı doğrulanıyor…';
          const found=await tmdbFromImdb(imdb,'tv').catch(()=>null);
          if(found) {
            if(tab) tab.location.replace('https://www.themoviedb.org/tv/'+found.id);
            close();
          } else {
            if(tab) tab.close();
            details.textContent='Bu adayın TMDb kimliği bulunamadı.';
          }
        };
        results.append(option);
      }
    }
    function put(source, shows) {
      if (!panel.isConnected) return;
      for (const show of shows) {
        const id = show?.externals?.imdb;
        if (!/^tt\d+$/.test(id || '')) continue;
        const old = candidates.get(id);
        if (!old) candidates.set(id, show);
        else {
          candidates.set(id, {
            ...old, ...show,
            summary:show.summary || old.summary || '',
            tmdbId:show.tmdbId || old.tmdbId,
            image:show.image?.medium ? show.image : old.image,
            source:'TVMaze + Wikidata'
          });
        }
      }
      updateResults();
    }
    async function bounded(url, timeoutMs, options = {}) {
      const controller = new AbortController();
      let timer;
      try {
        return await Promise.race([
          fetch(url,{...options,signal:controller.signal}),
          new Promise((_,reject) => {
            timer = setTimeout(() => {
              controller.abort();
              reject(new Error('Zaman aşımı'));
            },timeoutMs);
          })
        ]);
      } finally {
        clearTimeout(timer);
      }
    }
    async function runSource(id, job) {
      pending.add(id);
      updateResults();
      try { put(id, await job()); }
      catch { failures.add(id); }
      finally {
        pending.delete(id);
        if (panel.isConnected) {
          updateResults();
          if (!pending.size && failures.size) {
            status.textContent += ' Bazı kaynaklar yanıt vermedi.';
          }
        }
      }
    }
    if (type === 'tv') {
      const norm = str => (str || '').normalize('NFKD')
        .replace(/[\u0300-\u036f]/g,'').replace(/&/g,'and')
        .replace(/[^a-z0-9]/gi,'').toLowerCase();
      const literal = name.replace(/\\/g,'\\\\').replace(/"/g,'\\"').replace(/\n/g,' ');
      const query = 'SELECT DISTINCT ?imdb ?date ?id ?image ?description WHERE { ' +
        '?item wdt:P345 ?imdb; (rdfs:label|skos:altLabel) ?label. ' +
        'FILTER(LANG(?label)="en" && LCASE(STR(?label)) = LCASE("' + literal.toLowerCase() + '")) ' +
        'OPTIONAL { ?item wdt:P577 ?date. } ' +
        'OPTIONAL { ?item wdt:P4983 ?id. } ' +
        'OPTIONAL { ?item wdt:P18 ?image. } ' +
        'OPTIONAL { ?item schema:description ?description. FILTER(LANG(?description)="en") } } LIMIT 40';
      // Start both simultaneously, never wait for the slowest service to display
      // already available options. Each request has its own hard deadline.
      void runSource('TVMaze', async () => {
        const response = await bounded(
          'https://api.tvmaze.com/search/shows?q=' + encodeURIComponent(name), 3500);
        if (!response.ok) throw Error('TVMaze');
        const rows = await response.json();
        return rows.map(entry => entry.show).filter(show =>
          norm(show.name) === norm(name) &&
          (!year || Number((show.premiered || '').slice(0,4)) === year) &&
          /^tt\d+$/.test(show.externals?.imdb || ''));
      });
      void runSource('Wikidata', async () => {
        const response = await bounded(
          'https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(query),
          6000, {headers:{Accept:'application/sparql-results+json'}});
        if (!response.ok) throw Error('Wikidata');
        const data = await response.json();
        return (data.results?.bindings || []).map(row => ({
          name,premiered:row.date?.value || '',externals:{imdb:row.imdb?.value},
          tmdbId:row.id?.value,image:{medium:row.image?.value || ''},
          summary:row.description?.value || '',source:'Wikidata'
        })).filter(show =>
          /^tt\d+$/.test(show.externals.imdb || '') &&
          (!show.tmdbId || /^\d+$/.test(show.tmdbId)) &&
          (!year || Number((show.premiered || '').slice(0,4)) === year));
      });
    } else {
      void runSource('Wikidata', async () => {
        const literal = name.replace(/\\/g,'\\\\').replace(/"/g,'\\"').replace(/\n/g,' ');
        const query = 'SELECT DISTINCT ?imdb ?id ?date ?image WHERE { ?item rdfs:label "' +
          literal + '"@en; wdt:P345 ?imdb; wdt:P4947 ?id. ' +
          'OPTIONAL { ?item wdt:P577 ?date. } OPTIONAL { ?item wdt:P18 ?image. } } LIMIT 30';
        const response = await bounded(
          'https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(query),
          6000,{headers:{Accept:'application/sparql-results+json'}});
        if (!response.ok) throw Error('Wikidata');
        const data = await response.json();
        return (data.results?.bindings || []).map(row => ({
          name,premiered:row.date?.value || '',externals:{imdb:row.imdb?.value},
          tmdbId:row.id?.value,image:{medium:row.image?.value || ''},source:'Wikidata'
        })).filter(show =>
          /^tt\d+$/.test(show.externals.imdb || '') &&
          /^\d+$/.test(show.tmdbId || '') &&
          (!year || Number((show.premiered || '').slice(0,4)) === year));
      });
    }
  }
  function addPicker(wrap,name,title,type) {
    const button=document.createElement('button');
    button.type='button';button.textContent=name+' ?';
    button.dataset.izrotaService=name.toLowerCase();
    button.title=title+' — olası yapımları göster';
    button.addEventListener('pointerdown', event => { event.stopPropagation(); });
    button.addEventListener('click', event => {
      catalogDiag.last='IMDb/TMDb click işleyicisine ulaştı';
      catalogDiag.lastSnapshot='Düğme tıklandı, görünür=' + !!button.getClientRects().length +
        ', etkin=' + !button.disabled;
      event.preventDefault();
      event.stopImmediatePropagation();
      chooseCandidate(wrap,title,type,name);
    });
    wrap.append(button);
  }

  function addButton(wrap, name, url, title) {
    const a = document.createElement('a');
    a.href = url;
    a.textContent = name;
    a.dataset.izrotaService=name.toLowerCase();
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.title = title;
    a.setAttribute('aria-label', title);
    wrap.append(a);
  }

  function loadingControls(wrap) {
    for (const service of ['IMDb','TMDb']) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.izrotaService = service.toLowerCase();
      btn.disabled = true;
      btn.textContent = service + ' ···';
      btn.title = service + ' eşleşmesi aranıyor';
      btn.setAttribute('aria-label', btn.title);
      wrap.append(btn);
    }
  }
  function completeControl(wrap, service, url, title, type) {
    if (!wrap.isConnected) return;
    const old = wrap.querySelector('[data-izrota-service="' + service.toLowerCase() + '"]');
    const temp = document.createElement('span');
    if (url) addButton(temp, service, url, title + ' — ' + service + ' sayfası');
    else addPicker(temp, service, title, type);
    old?.replaceWith(temp.firstElementChild);
  }
  function detailPageLinks() {
    if (!allowed.test(location.pathname)) return;
    const heading = document.querySelector('main h1, article h1, .entry-title, .post-title, h1');
    if (!heading || heading.querySelector('.izrota-catalog-links') || heading.dataset.izrotaDetailPending) return;
    const title = heading.textContent.trim();
    if (!title) return;
    heading.dataset.izrotaDetailPending = '1';
    const wrap = document.createElement('span');
    wrap.className = 'izrota-catalog-links izrota-catalog-detail-toolbar';
    wrap.style.cssText = 'font-size:initial;position:fixed!important;z-index:2147483645!important;pointer-events:auto!important';
    // Do not nest interactive buttons inside PSA's heading/link/overlay.
    // Place them in document.body and pin visually beside the title instead.
    document.body.append(wrap);
    const positionToolbar = () => {
      if (!heading.isConnected || !wrap.isConnected) return;
      const r = heading.getBoundingClientRect();
      const isInView = r.bottom >= 0 && r.top <= innerHeight;
      wrap.style.display = isInView ? 'inline-flex' : 'none';
      if (!isInView) return;
      // The heading may span the full row even when its title is centered.
      // Position beside the actual title text rather than the row boundary.
      let textBox = r;
      const firstText = [...heading.childNodes].find(n => n.nodeType === Node.TEXT_NODE && n.textContent.trim());
      if (firstText) {
        const range = document.createRange();
        range.selectNodeContents(firstText);
        const rects = [...range.getClientRects()];
        if (rects.length) textBox = rects[rects.length - 1];
      }
      const rowLeft = Math.max(8, Math.min(innerWidth - 160, textBox.right + 10));
      const rowTop = Math.max(8, Math.min(innerHeight - 34, textBox.top + Math.max(0, (textBox.height - 25) / 2)));
      wrap.style.left = rowLeft + 'px';
      wrap.style.top = rowTop + 'px';
      wrap.style.margin = '0';
    };
    positionToolbar();
    window.addEventListener('scroll', positionToolbar, {passive:true});
    window.addEventListener('resize', positionToolbar, {passive:true});
    loadingControls(wrap);
    const type = /^\/tv-show\//i.test(location.pathname) ? 'tv' : 'movie';
    (async () => {
      // Page-wide IDs can belong to related titles/sidebars. For TV, require
      // a match corroborated by the page synopsis (or explicit release year).
      const data = type === 'tv' ? null : currentPageDetails();
      let fallback = null;
      if (type === 'tv') {
        const synopsis = document.querySelector('.entry-content p,article p,.post-content p')?.textContent?.trim() || '';
        fallback = await tvmazeFallback(title, synopsis).catch(() => null);
      } else if (!data?.imdb) {
        fallback = await titleFallback(title, type).catch(() => null);
      }
      if (!wrap.isConnected) return;
      const imdb = data?.imdb || fallback?.imdb;
      completeControl(wrap,'IMDb',imdb ? 'https://www.imdb.com/title/'+imdb+'/' : null,title,type);
      const tmdb = data?.tmdb?.type === type ? data.tmdb :
        fallback?.tmdb || (imdb ? await tmdbFromImdb(imdb,type).catch(() => null) : null);
      if (!wrap.isConnected) return;
      completeControl(wrap,'TMDb',tmdb ? 'https://www.themoviedb.org/'+type+'/'+tmdb.id : null,title,type);
    })().catch(() => {
      if (wrap.isConnected) {
        for (const service of ['IMDb','TMDb']) {
          if (wrap.querySelector('[data-izrota-service="' + service.toLowerCase() + '"]')?.disabled) completeControl(wrap,service,null,title,type);
        }
      }
    });
  }

  function addLinks() {
    detailPageLinks();
    document.querySelectorAll('h1 a[href],h2 a[href],h3 a[href],h4 a[href],h5 a[href],h6 a[href],.entry-title a[href],.post-title a[href]').forEach(link => {
      let url;
      try { url = new URL(link.href,location.href); } catch { return; }
      if (url.origin !== location.origin || !allowed.test(url.pathname)) return;
      const heading = link.closest('h1,h2,h3,h4,h5,h6,.entry-title,.post-title');
      if (!heading || heading.querySelector('.izrota-catalog-links')) return;
      const title = link.textContent.trim();
      if (!title) return;
      const wrap = document.createElement('span');
      wrap.className = 'izrota-catalog-links';
      link.insertAdjacentElement('afterend',wrap);
      loadingControls(wrap);
      const type = /^\/tv-show\//i.test(url.pathname) ? 'tv' : 'movie';
      Promise.resolve().then(async () => {
        const data = null;
        let fallback = null;
        if (type === 'tv') {
          const card = heading.closest('article,.post,.entry,.post-item,.blog-item') || heading.parentElement?.parentElement;
          const synopsis = card?.querySelector('.entry-content,.post-excerpt,.excerpt,.description,p')?.textContent?.trim() || '';
          const cardText = card?.textContent || '';
          const ep = cardText.match(/\bS(\d{1,2})\s*E(\d{1,2})\b/i);
          const posted = cardText.match(/\b20\d{2}-\d{2}-\d{2}\b/);
          const hint = ep ? {season:Number(ep[1]),episode:Number(ep[2]),date:posted?.[0] || ''} : null;
          fallback = await tvmazeFallback(title,synopsis,hint);
        } else {
          fallback = await titleFallback(title,type);
        }
        const imdb = data?.imdb || fallback?.imdb;
        if (!wrap.isConnected) return;
        completeControl(wrap,'IMDb',imdb ? 'https://www.imdb.com/title/' + imdb + '/' : null,title,type);
        const tmdb = data?.tmdb?.type === type ? data.tmdb :
          fallback?.tmdb || (imdb ? await tmdbFromImdb(imdb,type) : null);
        completeControl(wrap,'TMDb',tmdb ? 'https://www.themoviedb.org/' + tmdb.type + '/' + tmdb.id : null,title,type);
      }).catch(() => {
        if (wrap.isConnected) for (const service of ['IMDb','TMDb']) {
          if (wrap.querySelector('[data-izrota-service="' + service.toLowerCase() + '"]')?.disabled) completeControl(wrap,service,null,title,type);
        }
      });
    });
  }
  let queued = false;
  const observer = new MutationObserver(() => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {queued = false; addLinks();});
  });
  addLinks();
  chrome.storage.local.get({diagnosticsMode: false}).then(s => {
    diagnosticsMode = s.diagnosticsMode === true;
    catalogPickerDiagnostics();
  }).catch(() => {});
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.diagnosticsMode) {
      diagnosticsMode = changes.diagnosticsMode.newValue === true;
      catalogPickerDiagnostics();
    }
  });
  observer.observe(document.documentElement,{subtree:true,childList:true});
})();

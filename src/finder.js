(() => {
  if (globalThis.__psaFinderV1 || !PsaFinderCore.supportedPath(location.pathname)) return;
  globalThis.__psaFinderV1 = true;
  const core = PsaFinderCore, cards = new Map(), byLink = new WeakMap();
  let enabled = true, autoScan = true, preferredHosts = [], themeMode = 'system', scanTimer, counter = 0;
  function parseSizeBytes(item) {
    if (Number(item?.bytes) > 0) return Number(item.bytes);
    const m = String(item?.size || '').match(/(\d+(?:[.,]\d+)?)\s*(GiB|GB|MiB|MB|KiB|KB)/i);
    if (!m) return 0;
    const n = parseFloat(m[1].replace(',', '.'));
    const unit = m[2].toUpperCase();
    const mult = unit.startsWith('G') ? 1073741824 : unit.startsWith('M') ? 1048576 : 1024;
    return Number.isFinite(n) ? n * mult : 0;
  }
  function isPreferred(item) {
    if (!item || item.transport !== 'file' || !preferredHosts.length) return false;
    return preferredHosts.includes(String(item.host || '').toLowerCase());
  }
  function sortItems(items, mode) {
    const copy = [...items];
    copy.sort((a, b) => {
      if (mode === 'preferred') {
        const pa = isPreferred(a) ? 0 : 1, pb = isPreferred(b) ? 0 : 1;
        if (pa !== pb) return pa - pb;
      }
      if (mode === 'seeders') {
        const sa = Number(a.seeders) || 0, sb = Number(b.seeders) || 0;
        if (sa !== sb) return sb - sa;
      }
      if (mode === 'size-desc') {
        const da = parseSizeBytes(a), db = parseSizeBytes(b);
        if (da !== db) return db - da;
      }
      if (mode === 'size-asc') {
        const da = parseSizeBytes(a) || Number.MAX_SAFE_INTEGER;
        const db = parseSizeBytes(b) || Number.MAX_SAFE_INTEGER;
        if (da !== db) return da - db;
      }
      const pa = isPreferred(a) ? 0 : 1, pb = isPreferred(b) ? 0 : 1;
      if (mode === 'default' && pa !== pb) return pa - pb;
      return (a.kind === 'exact' ? 0 : 1) - (b.kind === 'exact' ? 0 : 1);
    });
    return copy;
  }
  function visible(element) {
    const style = getComputedStyle(element);
    return !!element.getClientRects().length && style.visibility !== 'hidden' && style.display !== 'none';
  }
  function namesIn(scope) {
    const found = [], seen = new Set();
    const walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      if (!/S\d{1,2}(?:E\d)?|(?:19|20)\d{2}/i.test(node.textContent)) continue;
      let element = node.parentElement;
      if (!element || element.closest('script, style, nav, .psa-finder-mount')) continue;
      for (let depth = 0; element && element !== scope && depth < 4; depth++, element = element.parentElement) {
        const text = element.textContent.trim();
        if (text.length > 260) break;
        const release = core.parse(text);
        if (release?.group !== 'psa') continue;
        if (!seen.has(element)) { found.push({element, release}); seen.add(element); }
        break;
      }
    }
    return found.sort((a, b) => a.element.compareDocumentPosition(b.element) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1);
  }
  function makeLink(label, url) {
    const anchor = document.createElement('a');
    anchor.textContent = label;
    anchor.href = url;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    return anchor;
  }
  function mount(link, release) {
    const id = ++counter;
    const host = document.createElement('div');
    host.className = 'psa-finder-mount';
    host.dataset.finderId = String(id);
    IzrotaConfig.applyTheme(host, themeMode);
    const root = host.attachShadow({mode: 'open'});
    root.innerHTML = `<style>${IzrotaUI.css}</style><section class="shell" data-state="ready" data-filter="all">
<header class="brandbar"><div class="brandmark">${IzrotaUI.logo}</div><div class="brand"><strong>İzrota</strong><div class="eyebrow">Bölümden bağlantıya.</div></div><button type="button" class="search-button" id="search">Bağlantıları ara</button><button type="button" class="collapse-button" id="collapse" aria-expanded="true" aria-controls="content-${id}">Gizle</button></header><div class="card-content" id="content-${id}">
<div class="releasebox"><div class="release-label">${release.type === 'movie' ? 'Seçilen film' : release.type === 'season' ? 'Sezon paketi' : 'Seçilen bölüm'}</div><p id="release" class="name"></p></div>
<div class="statusline"><span class="statusdot" aria-hidden="true"></span><p id="status" role="status" aria-live="polite">Bölüm ve sürüm adı okundu.</p></div>
<div class="toolbar-row" id="toolbar" hidden><nav class="filters" id="filters" aria-label="Bağlantı türü"><button type="button" data-view="all" aria-pressed="true">Tümü <span></span></button><button type="button" data-view="file" aria-pressed="false">Dosya <span></span></button><button type="button" data-view="torrent" aria-pressed="false">Torrent <span></span></button><button type="button" data-view="intermediary" aria-pressed="false">Aracı <span></span></button></nav><select class="sort-select" id="sort" aria-label="Sıralama"><option value="default">Varsayılan</option><option value="preferred">Tercih edilen</option><option value="seeders">Paylaşan ↓</option><option value="size-desc">Boyut ↓</option><option value="size-asc">Boyut ↑</option></select></div>
<div class="loading-lines" aria-hidden="true"><i></i><i></i></div><div id="results"></div><small class="source-note">Kaynaklar: ReleaseBB ve Knaben · Eşleşmeler dosya adına göredir. Dosya içeriği ve bağlantıların çalışması kontrol edilmedi.</small><div class="more" id="more"></div></div></section>`;
    root.querySelector('#release').textContent = release.name;
    const query = new URL('https://search.rlsbb.to/');
    query.searchParams.set('s', core.searchTerm(release));
    root.querySelector('#more').append(makeLink('Kaynakta aç', query.href), makeLink('Web’de ara', 'https://www.google.com/search?q=' + encodeURIComponent(`"${release.series}" "${release.year || release.episode}" "PSA"`)));
    // Keep accordion title/content adjacency intact by placing the card beside Download.
    link.insertAdjacentElement('afterend', host);
    const card = {release, host, root, shell: root.querySelector('.shell'), links: new Set([link]), running: false, done: false, lastResults: [], sortMode: 'default', status: root.querySelector('#status'), button: root.querySelector('#search')};
    const content=root.querySelector('.card-content'), collapse=root.querySelector('#collapse');
    card.expand=()=>{content.hidden=false;collapse.textContent='Gizle';collapse.setAttribute('aria-expanded','true');};
    collapse.addEventListener('click',()=>{content.hidden=!content.hidden;collapse.textContent=content.hidden?'Göster':'Gizle';collapse.setAttribute('aria-expanded',String(!content.hidden));});
    if(!autoScan)card.status.textContent='Otomatik tarama kapalı. Aramak için Bağlantıları ara düğmesine bas.';
    card.button.addEventListener('click', () => search(card));
    root.querySelector('#sort').addEventListener('change', event => {
      card.sortMode = event.target.value;
      render(card, sortItems(card.lastResults, card.sortMode));
      updateFilters(card, card.lastResults);
    });
    for (const button of root.querySelectorAll('[data-view]')) button.addEventListener('click', () => {
      card.shell.dataset.filter = button.dataset.view;
      for (const sibling of root.querySelectorAll('[data-view]')) sibling.setAttribute('aria-pressed', String(sibling === button));
    });
    cards.set(id, card);
    byLink.set(link, card);
    return card;
  }
  async function request(message) {
    const response = await chrome.runtime.sendMessage(message);
    if (!response?.ok) throw new Error(response?.error || 'Arama tamamlanamadı.');
    return response;
  }
  function torrentSite(item) {
    if (item.tracker?.trim()) return item.tracker.trim();
    if (item.host && item.host !== 'Magnet') return item.host.replace(/^www\./i, '');
    try {
      const host = new URL(item.sourceUrl).hostname.replace(/^www\./i, '');
      if (/(^|\.)rlsbb\.to$/i.test(host)) return 'ReleaseBB';
      if (host) return host;
    } catch {}
    return item.provider || 'Kaynağı belirtilmeyen torrentler';
  }
  const DIFF_LABELS = {
    resolution: 'çözünürlük',
    bit: 'bit derinliği',
    channels: 'ses kanalı',
    codec: 'codec',
    source: 'kaynak',
    group: 'grup',
    languages: 'dil',
    dualAudio: 'çift ses',
    edition: 'sürüm'
  };
  function render(card, results) {
    const output = card.root.querySelector('#results');
    output.replaceChildren();
    function group(label, items, container) {
      if (!items.length) return;
      const title = document.createElement('h4'); title.textContent = `${label} (${items.length})`;
      const list = document.createElement('ul');
      for (const item of items) {
        const row = document.createElement('li');
        const label = item.transport === 'intermediary' ? `Aracı bağlantı — ${item.destinationLabel}` : item.torrentKind === 'magnet' ? 'Magnet aç' : item.torrentKind === 'file' ? '.torrent dosyası' : item.torrentKind === 'search' ? 'Torrent araması — ' + item.host : item.part ? `${item.host} — Part ${item.part}` : item.host;
        row.append(makeLink(label, item.url));
        if (isPreferred(item)) {
          const badge = document.createElement('span');
          badge.className = 'pref-badge';
          badge.textContent = '★ Tercih edilen';
          row.append(badge);
        }
        if (item.provider) { const provider=document.createElement('small');provider.textContent=`${item.provider}${item.tracker?' · '+item.tracker:''} · Paylaşan: ${item.seeders}`; row.append(provider); }
        if (item.transport === 'intermediary') {
          const note = document.createElement('small'); note.textContent = 'Kaynakta bu sunucu için listelenmiş aracı sayfa. Ek doğrulama veya reklam içerebilir; son adres çözülmedi.'; row.append(note);
        }
        if (item.torrentKind === 'search') {
          const note = document.createElement('small'); note.textContent = 'Bu bir arama bağlantısıdır; torrent bulunduğu veya çalıştığı doğrulanmadı.'; row.append(note);
        }
        if (Array.isArray(item.differs) && item.differs.length) {
          const diffs = document.createElement('div');
          diffs.className = 'diff-badges';
          diffs.setAttribute('aria-label', 'Farklı özellikler');
          for (const field of item.differs) {
            const chip = document.createElement('span');
            chip.className = 'diff-chip';
            chip.textContent = `Farklı: ${DIFF_LABELS[field] || field}`;
            diffs.append(chip);
          }
          row.append(diffs);
        }
        if (item.size) { const size = document.createElement('small'); size.textContent = 'Kaynakta yazan boyut: ' + item.size; row.append(size); }
        const name = document.createElement('p'); name.className = 'name'; name.textContent = item.name; row.append(name);
        const source = makeLink('Kaynak sayfa', item.sourceUrl); source.style.fontSize = '12px'; row.append(source);
        list.append(row);
      }
      container.append(title, list);
    }
    const files = results.filter(item => item.transport === 'file');
    const exact = files.filter(item => item.kind === 'exact');
    if (card.release.type === 'season') {
      const note = document.createElement('p');
      note.textContent = 'Sezon paketi: parça adları eşleşse bile arşivlerin birbirini tamamladığı doğrulanmış sayılmaz. Farklı yüklemelerin parçalarını karıştırma.';
      output.append(note);
      const bundles = new Map();
      for (const row of exact) {
        const key = row.host + '|' + row.archiveKey + '|' + row.sourceUrl;
        if (!bundles.has(key)) bundles.set(key, []);
        bundles.get(key).push(row);
      }
      const expected = Math.max(0, ...[...card.links].filter(link => link.isConnected).map(link => Number(link.textContent.match(/part\s*(\d+)/i)?.[1]) || 0));
      for (const rows of bundles.values()) {
        rows.sort((a, b) => (a.part || 0) - (b.part || 0));
        group('Sezon sürümü eşleşiyor — ' + rows[0].host, rows, output);
        if (rows.length > 1) {
          const actions = document.createElement('div');
          actions.className = 'bundle-actions';
          const copyBtn = document.createElement('button');
          copyBtn.type = 'button';
          copyBtn.className = 'copy-parts-btn';
          copyBtn.textContent = `Tüm parça linklerini kopyala (${rows.length})`;
          copyBtn.addEventListener('click', async () => {
            const text = rows.map(r => r.url).join('\n');
            try {
              await navigator.clipboard.writeText(text);
              copyBtn.textContent = `Kopyalandı (${rows.length}) ✓`;
              setTimeout(() => { copyBtn.textContent = `Tüm parça linklerini kopyala (${rows.length})`; }, 2200);
            } catch {
              copyBtn.textContent = 'Kopyalanamadı';
              setTimeout(() => { copyBtn.textContent = `Tüm parça linklerini kopyala (${rows.length})`; }, 2200);
            }
          });
          actions.append(copyBtn);
          output.append(actions);
        }
        const summary = core.partSummary(rows, expected), text = document.createElement('small');
        if (summary.numbers.length) {
          const maxNum = Math.min(40, Math.max(...summary.numbers, ...summary.missing, 0));
          if (maxNum > 0) {
            const map = document.createElement('div');
            map.className = 'part-map';
            map.setAttribute('aria-label', 'Parça durumu');
            for (let n = 1; n <= maxNum; n++) {
              const found = summary.numbers.includes(n);
              const chip = document.createElement('span');
              chip.className = 'part-chip ' + (found ? 'found' : 'missing');
              chip.textContent = `${n} ${found ? '✓' : '✗'}`;
              map.append(chip);
            }
            output.append(map);
          }
        }
        text.textContent = summary.numbers.length ?
          `Bulunan parçalar: ${summary.numbers.join(', ')}. ${summary.missing.length ? 'Bu grupta bulunamayan parçalar: ' + summary.missing.join(', ') + '.' : 'Görülen parça sıralamasında boşluk yok; paket bütünlüğü kontrol edilmedi.'}` :
          'Parça numarası yok: tek dosyalık sezon paketi adayı. Sezonun tümünü içerdiği kontrol edilmedi.';
        output.append(text);
      }
    } else group('Dosya adı / sürüm eşleşiyor', exact, output);
    const alternatives = files.filter(item => item.kind === 'alternative');
    if (alternatives.length) {
      const details = document.createElement('details'), summary = document.createElement('summary');
      summary.textContent = `Aynı ${card.release.type === 'movie' ? 'filmin' : card.release.type === 'season' ? 'sezonun' : 'bölümün'} farklı veya eksik bilgili sürümleri (${alternatives.length})`;
      details.append(summary); group('Kalite ve sürümü kontrol et', alternatives, details); output.append(details);
      if (!exact.length) details.open = true;
    }
    const episodes = files.filter(item => item.kind === 'episode');
    if (episodes.length) {
      const details = document.createElement('details'), summary = document.createElement('summary');
      summary.textContent = `Sezon paketi yerine tek tek bölüm adayları (${episodes.length})`;
      details.append(summary);
      group('Bunlar sezon arşivinin parçaları değildir; kalite ve bölüm sayısını kontrol et', episodes, details);
      output.append(details);
    }
    const torrents = results.filter(item => item.transport === 'torrent');
    const intermediaries = results.filter(item => item.transport === 'intermediary');
    if (intermediaries.length) {
      const section = document.createElement('div'); section.id = 'intermediaries';
      const close = intermediaries.filter(item => item.kind === 'exact' || (item.kind === 'alternative' && item.differs.every(field => field === 'languages')));
      const other = intermediaries.filter(item => !close.includes(item));
      group('Seçilen kaliteye yakın aracı bağlantılar — dil bilgisini kontrol et', close, section);
      if (other.length) {
        const details = document.createElement('details'), summary = document.createElement('summary');
        summary.textContent = `Diğer kalite / sürümlerin aracı bağlantıları (${other.length})`;
        details.append(summary); group('Sürümü kontrol et', other, details); section.append(details);
        if (!close.length) details.open = true;
      }
      const missing = document.createElement('small');
      missing.textContent = 'Kaynak dil veya çift ses bilgisini farklı / eksik yazmış olabilir. Bunlar tam sürüm doğrulaması değildir.';
      section.append(missing); output.append(section);
    }
    if (torrents.length) {
      const section = document.createElement('div');
      section.id = 'torrents';
      const sites = new Map();
      for (const item of torrents) {
        const label = torrentSite(item), key = label.toLocaleLowerCase('en-US');
        if (!sites.has(key)) sites.set(key, {label, items: []});
        sites.get(key).items.push(item);
      }
      for (const {label, items} of sites.values()) {
        const site = document.createElement('details'), heading = document.createElement('summary');
        site.className = 'torrent-site';
        heading.textContent = `${label} (${items.length})`;
        site.append(heading);
        group('Seçilen sürümle isim eşleşmesi', items.filter(item => item.kind === 'exact'), site);
        group('Diğer sürümler / tek tek bölümler — içeriği kontrol et', items.filter(item => item.kind !== 'exact'), site);
        section.append(site);
      }
      const note = document.createElement('small');
      note.textContent = 'Magnet ve .torrent yalnızca kaynakta varsa gösterilir. Sezon torrentinde dosya listesini kontrol et; arşiv part sayısı torrentin parça sayısı değildir.';
      section.append(note); output.append(section);
    }
  }
  function updateFilters(card, results) {
    const output=card.root.querySelector('#results');
    for (const element of output.children) element.dataset.category=element.id==='torrents'?'torrent':element.id==='intermediaries'?'intermediary':'file';
    const counts={all:results.length,file:results.filter(item=>item.transport==='file').length,torrent:results.filter(item=>item.transport==='torrent').length,intermediary:results.filter(item=>item.transport==='intermediary').length};
    const toolbar = card.root.querySelector('#toolbar');
    if (toolbar) toolbar.hidden = !results.length;
    card.shell.dataset.filter='all';
    for(const button of card.root.querySelectorAll('[data-view]')) {
      button.querySelector('span').textContent=counts[button.dataset.view];button.disabled=!counts[button.dataset.view];button.setAttribute('aria-pressed',String(button.dataset.view==='all'));
    }
  }
  async function search(card, automatic = false) {
    if (card.running) return;
    if (!enabled) { card.status.textContent = 'Asistan duraklatılmış. Eklenti menüsünden etkinleştir.'; return; }
    if(automatic&&!autoScan)return;
    if(!automatic)card.expand();
    card.running = true; card.button.disabled = true; card.shell.dataset.state='loading'; card.status.setAttribute('aria-busy','true'); card.root.querySelector('#toolbar').hidden=true;
    card.status.textContent = `${card.release.type === 'movie' ? 'Film' : card.release.type === 'season' ? 'Sezon' : 'Bölüm'} adıyla kaynak taranıyor…`;
    card.root.querySelector('#results').replaceChildren();
    try {
      const sources = await Promise.allSettled([request({type:'FINDER_SEARCH',release:card.release.name}),request({type:'FINDER_TORRENTS',release:card.release.name})]);
      if (!enabled || !card.host.isConnected || (automatic&&!autoScan)) return;
      const failures=sources.filter(item=>item.status==='rejected').map(item=>item.reason.message);
      const searchPage=sources[0].status==='fulfilled'?sources[0].value:null;
      const initial=searchPage?core.parsePage(searchPage.html,searchPage.url,card.release):{results:[],posts:[]};
      const rows=[...initial.results,...(sources[1].status==='fulfilled'?sources[1].value.results:[])];
      if (card.release.type === 'season' || !rows.some(item => item.kind === 'exact' && item.transport !== 'torrent')) {
        for (const url of initial.posts) {
          if (!enabled || (automatic&&!autoScan)) return;
          try {
            card.status.textContent = 'Bölüm sayfasındaki indirme bağlantıları okunuyor…';
            const page = await request({type: 'FINDER_POST', release: card.release.name, url});
            rows.push(...core.parsePage(page.html, page.url, card.release).results);
          } catch (error) { failures.push(error.message); }
        }
      }
      if (!enabled || (automatic&&!autoScan)) return;
      const results = sortItems([...new Map(rows.map(row => [row.transport === 'torrent' ? torrentSite(row).toLowerCase() + '|' + row.url : row.url, row])).values()], card.sortMode);
      card.lastResults = results;
      render(card, results); updateFilters(card, results);
      const files = results.filter(item => item.transport === 'file');
      const exact = files.filter(item => item.kind === 'exact').length;
      const torrents = results.filter(item => item.transport === 'torrent').length;
      const intermediaries = results.filter(item => item.transport === 'intermediary').length;
      card.status.textContent = results.length ? `${exact} sürüm eşleşmesi, ${files.length - exact} alternatif bağlantı bulundu.${intermediaries ? ' Aracı bağlantılar: ' + intermediaries + '.' : ''}${torrents ? ' Torrent seçenekleri: ' + torrents + '.' : ''}` :
        failures.length ? failures[0] : 'Bu kaynakta eşleşen doğrudan bağlantı bulunamadı. Kaynağı veya web aramasını açabilirsin.';
      if (failures.length && results.length) card.status.textContent += ' Bazı kaynak sayfaları okunamadı.';
      card.shell.dataset.state=failures.length&&!results.length?'error':'done'; card.done = true;
    } catch (error) { card.shell.dataset.state='error'; card.status.textContent = error.message; card.done = true; }
    finally { card.status.setAttribute('aria-busy','false'); if(!enabled)card.shell.dataset.state='paused';else if(automatic&&!autoScan){card.shell.dataset.state='ready';card.status.textContent='Otomatik tarama kapalı. Aramak için Bağlantıları ara düğmesine bas.';} card.running = false; card.button.disabled = false; card.button.textContent = card.done?'Tekrar ara':'Bağlantıları ara'; }
  }
  function scan() {
    if (!document.body) return;
    const scope = document.querySelector('.entry-content, article, main') || document.body;
    const names = namesIn(scope);
    for (const link of scope.querySelectorAll('a[href]')) {
      if (link.closest('.psa-finder-mount') || !/^(?:download(?:\s+part\s*\d+)?|torrent)$/i.test(link.textContent.trim()) || !visible(link)) continue;
      const disclosure = link.closest('.su-spoiler, details');
      const disclosureTitle = disclosure?.querySelector(':scope > .su-spoiler-title, :scope > summary')?.textContent.trim();
      if (/^(?:info|sample)$/i.test(disclosureTitle || '') || /^sample\s+download$/i.test(link.closest('p, tr, li')?.textContent.trim() || '')) continue;
      const preceding = names.filter(item => item.element.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING);
      const item = preceding[preceding.length - 1];
      if (!item) continue;
      let card = byLink.get(link);
      if (card && card.release.name !== item.release.name) {
        card.host.remove();
        for (const associated of card.links) byLink.delete(associated);
        cards.delete(Number(card.host.dataset.finderId));
        card = null;
      }
      if (!card) {
        card = [...cards.values()].find(existing => existing.release.name === item.release.name && existing.host.isConnected);
        if (card) { card.links.add(link); byLink.set(link, card); }
        else card = mount(link, item.release);
      }
      if (!card.done && !card.running && enabled && autoScan) search(card,true);
    }
  }
  chrome.runtime.onMessage.addListener((message, sender, reply) => {
    if (message.type === 'STATUS') reply({state: 'Film veya dizinin istediğin sürümünü aç; indirme bağlantılarının yanında alternatifler aranır.', enabled});
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || (!changes.enabled&&!changes.autoScan&&!changes.theme&&!changes.preferredHosts)) return;
    if(changes.enabled)enabled = changes.enabled.newValue !== false;
    if(changes.autoScan){autoScan=changes.autoScan.newValue!==false;if(!autoScan)for(const card of cards.values())if(!card.done&&!card.running)card.status.textContent='Otomatik tarama kapalı. Aramak için Bağlantıları ara düğmesine bas.';}
    if(changes.theme){themeMode=IzrotaConfig.normalizeTheme(changes.theme.newValue);for(const card of cards.values())IzrotaConfig.applyTheme(card.host,themeMode);}
    if(changes.preferredHosts){preferredHosts=IzrotaConfig.normalizePreferredHosts(changes.preferredHosts.newValue);for(const card of cards.values())if(card.done&&card.lastResults.length){render(card,sortItems(card.lastResults,card.sortMode));updateFilters(card,card.lastResults);}}
    if (!enabled) for (const card of cards.values()) {card.shell.dataset.state='paused';card.status.textContent='İzrota duraklatıldı.';}
    scan();
  });
  chrome.storage.local.get({enabled: true, autoScan: true, theme: 'system', preferredHosts: []}).then(settings => {
    enabled = settings.enabled;
    autoScan = settings.autoScan;
    themeMode = IzrotaConfig.normalizeTheme(settings.theme);
    preferredHosts = IzrotaConfig.normalizePreferredHosts(settings.preferredHosts);
    scan();
    new MutationObserver(() => {
      clearTimeout(scanTimer); scanTimer = setTimeout(scan, 350);
    }).observe(document.body, {childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style', 'open', 'aria-expanded']});
  });
})();
